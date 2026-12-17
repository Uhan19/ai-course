import { accountProgressDoc, createRoundLog } from "./account-data.js";
import { emptyProgress, mergeProgress, normalizeProgress, sameProgress } from "./core/progress.js";

export const HIDE_CODES = new Set(["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"]);

export const ERROR_COPY = {
  not_granted: "Claude access wasn't allowed for this page, so Claude can't answer here.",
  sampling_disabled: "Claude isn't available for this account here.",
  not_declared: "This version of the page can't call Claude.",
  capability_disabled: "Claude can't be reached from this view.",
  capability_removed: "This Claude app is too old to call Claude from a page.",
  rate_limited: "Too many requests to Claude right now. Wait a minute, then try again.",
  usage_limit: "You've reached your Claude usage limit. Claude will answer again when it resets.",
  session_expired: "Your Claude sign-in expired. Sign in again, then reload this page.",
  refused: "Claude declined this request. Try asking for something different.",
  empty_completion: "Claude sent back an empty answer. Try a simpler message.",
  invalid_json: "Claude's answer wasn't in the format the page asked for. Try again.",
  prompt_too_large: "The conversation is too long to send to Claude. Start a new conversation.",
  invalid_request: "The page sent Claude a malformed request.",
  cancelled: "Stopped.",
  upstream_error: "Claude couldn't be reached just now. Try again in a moment.",
};

export function errorCopy(error) {
  if (error?.code === "rate_limited" && error.reason === "usage_limit") return ERROR_COPY.usage_limit;
  return ERROR_COPY[error?.code] ?? ERROR_COPY.upstream_error;
}

export const COOLDOWN_MS = 60_000;
export const LOAD_TIMEOUT_MS = 10_000;
const LOCAL_LOCATIONS = new Set(["computer", "browser"]);

function localProgress(db, userId) {
  const location = LOCAL_LOCATIONS.has(db?.location) ? db.location : "account";
  if (!db || !userId) return { doc: null, location };
  try {
    return { doc: db.doc(`data/users/${userId}/progress`), location };
  } catch {
    return { doc: null, location };
  }
}

export function createRuntime(claude, { account = null, timers = globalThis, progressDoc = accountProgressDoc, roundLog = createRoundLog } = {}) {
  const listeners = new Set();
  const state = {
    live: "checking",
    reason: "",
    sample: null,
    desktop: null,
    installState: "unavailable",
    desktopChecked: false,
  };
  const progress = createProgressStore({ onChange: notify, timers });
  let local = null;
  let progressOwner;
  let rounds = null;

  function notify() {
    for (const fn of [...listeners]) fn(api);
  }

  function setLive(live, reason = "") {
    if (state.live === live && state.reason === reason) return;
    state.live = live;
    state.reason = reason;
    notify();
  }

  // Signed in, progress and rounds go to the account; otherwise progress stays where the host keeps it, and rounds aren't kept.
  function connectProgress() {
    if (!local || account?.status === "loading") return;
    const userId = account?.status === "signed-in" ? account.user.id : null;
    if (userId === progressOwner) return;
    progressOwner = userId;
    rounds?.dispose();
    rounds = userId ? roundLog({ client: account.client, userId }) : null;
    if (userId) progress.start(progressDoc(account.client, userId), "account");
    else progress.start(local.doc, local.location);
  }

  async function boot() {
    if (account) {
      account.subscribe(() => {
        connectProgress();
        notify();
      });
      account.start();
    }
    if (typeof claude?.use !== "function") {
      state.desktopChecked = true;
      setLive("off", "no-runtime");
      local = localProgress(null, null);
      connectProgress();
      return;
    }
    const use = (name) => Promise.resolve(claude.use(name)).catch(() => null);
    use("sample").then((sample) => {
      state.sample = sample;
      setLive(sample ? "ready" : "off", sample ? "" : "no-runtime");
    });
    Promise.all([use("db"), use("user")]).then(async ([db, user]) => {
      const userId = user ? await user.id().catch(() => null) : null;
      local = localProgress(db, userId);
      connectProgress();
    });
    use("desktop").then(async (desktop) => {
      state.desktop = desktop;
      state.installState = desktop?.install ? await desktop.install.state().catch(() => "unavailable") : "unavailable";
      state.desktopChecked = true;
      notify();
    });
  }

  function react(error) {
    if (HIDE_CODES.has(error.code)) setLive("off", error.code);
    else if (error.code === "rate_limited") {
      setLive("cooling", error.reason === "usage_limit" ? "usage_limit" : "rate_limited");
      timers.setTimeout(() => {
        if (state.live === "cooling") setLive("ready");
      }, COOLDOWN_MS);
    }
  }

  async function askClaude(input, { json = false, signal, modelTier = "quick" } = {}) {
    if (state.live === "cooling") {
      throw { code: "rate_limited", reason: state.reason, message: "Claude is cooling down after a limit." };
    }
    if (state.live !== "ready" || !state.sample) {
      throw { code: "not_ready", message: "Claude isn't available on this page right now." };
    }
    const options = { modelTier, signal, cache: false };
    try {
      return json ? await state.sample.json(input, options) : await state.sample(input, options);
    } catch (raw) {
      const error = normalizeError(raw);
      react(error);
      throw error;
    }
  }

  async function install() {
    if (!state.desktop?.install) return "unavailable";
    const outcome = await state.desktop.install.request().catch(() => "failed");
    state.installState = outcome === "installed" ? "installed" : state.installState;
    notify();
    return outcome;
  }

  const api = {
    get live() {
      return state.live;
    },
    get reason() {
      return state.reason;
    },
    get installState() {
      return state.installState;
    },
    get desktop() {
      return state.desktop;
    },
    get desktopChecked() {
      return state.desktopChecked;
    },
    get account() {
      return account;
    },
    get rounds() {
      return rounds;
    },
    progress,
    boot,
    askClaude,
    install,
    recordRound(round) {
      rounds?.record(round).catch(() => {});
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return api;
}

export function normalizeError(raw) {
  if (raw && typeof raw === "object" && typeof raw.code === "string") return raw;
  return { code: "upstream_error", message: String(raw?.message ?? raw) };
}

export function createProgressStore({ onChange = () => {}, timers = globalThis } = {}) {
  const store = {
    value: emptyProgress(),
    mode: "connecting",
    location: "account",
    onChange,
  };
  let connection = null;
  let dirty = false;

  const changed = () => store.onChange();

  function close() {
    if (!connection) return;
    connection.closed = true;
    timers.clearTimeout(connection.loadTimer);
    connection.unsubscribe?.();
  }

  // Each start reads from a new place; after the first, the progress shown before belongs to the old place and is dropped.
  store.start = (doc, location = "account") => {
    if (connection) {
      store.value = emptyProgress();
      dirty = false;
    }
    close();
    const current = (connection = { doc, loaded: false, writing: false, closed: false, loadTimer: null, unsubscribe: null });
    store.location = location;
    if (!doc) {
      store.mode = "unsaved";
      changed();
      return;
    }
    store.mode = "connecting";
    changed();
    current.loadTimer = timers.setTimeout(() => {
      if (!current.loaded && !current.closed) {
        store.mode = "unreachable";
        changed();
      }
    }, LOAD_TIMEOUT_MS);
    current.unsubscribe = doc.onSnapshot(
      (snap) => {
        if (current.closed) return;
        const remote = normalizeProgress(snap.exists ? snap.data() : null);
        if (snap.metadata?.fromCache && !snap.exists) return;
        const firstLoad = !current.loaded;
        if (!snap.metadata?.fromCache) {
          current.loaded = true;
          timers.clearTimeout(current.loadTimer);
        }
        store.value = dirty || firstLoad ? mergeProgress(remote, store.value) : remote;
        if (store.mode === "connecting" || store.mode === "unreachable" || store.mode === "error") store.mode = "saved";
        changed();
        if (dirty && current.loaded && !sameProgress(store.value, remote)) flush(current);
        else if (sameProgress(store.value, remote)) dirty = false;
      },
      (error) => {
        if (current.closed) return;
        timers.clearTimeout(current.loadTimer);
        store.mode = error?.code === "revoked" ? "unsaved" : "error";
        changed();
      },
    );
  };

  store.update = (fn) => {
    const next = fn(store.value);
    if (sameProgress(next, store.value)) return;
    store.value = next;
    changed();
    if (store.mode === "unsaved" || store.mode === "readonly") return;
    dirty = true;
    if (connection?.loaded) flush(connection);
  };

  async function flush(current) {
    if (current.writing || current.closed) return;
    current.writing = true;
    store.mode = "saving";
    changed();
    let retried = false;
    while (dirty && !current.closed) {
      dirty = false;
      const snapshot = store.value;
      try {
        await current.doc.set(snapshot);
        if (!current.closed) store.mode = "saved";
      } catch (error) {
        if (current.closed) break;
        if (error?.code === "unavailable" && !retried) {
          retried = true;
          dirty = true;
          await new Promise((r) => timers.setTimeout(r, 500 + Math.random() * 1000));
          continue;
        }
        store.mode = error?.code === "invalid_argument" ? "readonly" : "error";
        if (store.mode === "error") dirty = true;
        break;
      }
    }
    current.writing = false;
    if (!current.closed) changed();
  }

  return store;
}
