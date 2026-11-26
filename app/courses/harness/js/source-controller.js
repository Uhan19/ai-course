import { readDesktopReport, settle } from "./desktop-report.js";
import { decideSource, localReady, probeLocal, setupSteps } from "./model-source.js";

const PREFERENCE_KEY = "primer.harness.source.v1";
const FULL_ACCESS = "full-access";

function readPreference() {
  try {
    return localStorage.getItem(PREFERENCE_KEY) === "claude" ? "claude" : "auto";
  } catch {
    return "auto";
  }
}

function writePreference(value) {
  try {
    localStorage.setItem(PREFERENCE_KEY, value);
  } catch {
    // A remembered choice is a convenience only.
  }
}

const RESULT_LABELS = {
  unavailable: "unavailable",
  denied: "turned off",
  "needs-permission": "waiting for your permission",
  unsupported: "unsupported on this system",
};

export function createSourceController({ runtime, getModel, now = () => new Date(), timers = globalThis }) {
  const listeners = new Set();
  const state = {
    local: "waiting",
    probe: null,
    platform: "darwin",
    preference: readPreference(),
    busy: false,
    asking: false,
    lastAsk: null,
    check: null,
    report: [],
  };
  let checkedDesktop = false;

  const notify = () => listeners.forEach((fn) => fn(api));

  function resultLabel() {
    if (state.local === "checked") return localReady(state.probe) ? "ready" : "needs setup";
    return RESULT_LABELS[state.local] ?? state.local;
  }

  function recordCheck() {
    const label = resultLabel();
    state.check = { at: now(), label, repeated: state.check?.label === label };
  }

  async function refresh({ ask = false } = {}) {
    const desktop = runtime.desktop;
    if (!runtime.desktopChecked) {
      state.local = "waiting";
      return notify();
    }
    if (!desktop?.childProcess) {
      state.local = runtime.installState === "available" ? "can-install" : "no-desktop";
      state.probe = null;
      state.report = [];
      return notify();
    }
    state.busy = true;
    notify();
    let report = null;
    try {
      const fullAccess = await settle(() => desktop.permissions.state(FULL_ACCESS), { timers });
      let permission = "value" in fullAccess ? fullAccess.value : "unavailable";
      if (permission === "prompt" && ask) {
        const answer = await settle(() => desktop.permissions.request([FULL_ACCESS]), { timeoutMs: 0 });
        state.lastAsk = { at: now(), result: answer };
        permission = answer.value?.[FULL_ACCESS] ?? "unavailable";
      }
      report = readDesktopReport(desktop, {
        fullAccess,
        installState: runtime.installState,
        lastAsk: state.lastAsk,
        userAgent: globalThis.navigator?.userAgent,
        timers,
      });
      if (permission !== "granted") {
        state.local = permission === "prompt" ? "needs-permission" : permission === "denied" ? "denied" : "unavailable";
        state.probe = null;
        return;
      }
      state.platform = await desktop.os.platform().catch(() => "darwin");
      if (state.platform === "win32") {
        state.local = "unsupported";
        state.probe = null;
        return;
      }
      if (state.local !== "checked") state.local = "probing";
      notify();
      state.probe = await probeLocal(desktop, getModel());
      state.local = "checked";
    } finally {
      if (report) state.report = await report;
      recordCheck();
      state.busy = false;
      notify();
    }
  }

  function requestAccess() {
    const desktop = runtime.desktop;
    if (!desktop?.permissions || state.asking) return Promise.resolve();
    const answer = settle(() => desktop.permissions.request([FULL_ACCESS]), { timeoutMs: 0 });
    state.asking = true;
    notify();
    return answer.then((result) => {
      state.lastAsk = { at: now(), result };
      state.asking = false;
      return refresh();
    });
  }

  runtime.subscribe(() => {
    if (runtime.desktopChecked && !checkedDesktop) {
      checkedDesktop = true;
      refresh();
    } else notify();
  });

  const api = {
    get local() {
      return state.local;
    },
    get probe() {
      return state.probe;
    },
    get platform() {
      return state.platform;
    },
    get busy() {
      return state.busy;
    },
    get asking() {
      return state.asking;
    },
    get check() {
      return state.check;
    },
    get report() {
      return state.report;
    },
    get preference() {
      return state.preference;
    },
    get localIsReady() {
      return state.local === "checked" && localReady(state.probe);
    },
    get claudeAvailable() {
      return runtime.live === "ready" || runtime.live === "cooling";
    },
    get source() {
      return decideSource({ preference: state.preference, localIsReady: api.localIsReady, claudeAvailable: api.claudeAvailable });
    },
    get steps() {
      return state.probe ? setupSteps(state.probe, state.platform) : [];
    },
    get desktop() {
      return runtime.desktop;
    },
    get model() {
      return getModel();
    },
    refresh,
    requestAccess,
    modelChanged() {
      if (state.local === "checked" && !localReady(state.probe) && state.probe.model.name !== getModel()) refresh();
      else notify();
    },
    prefer(value) {
      state.preference = value === "claude" ? "claude" : "auto";
      writePreference(state.preference);
      notify();
    },
    async manageDesktopPermissions() {
      await runtime.desktop?.permissions?.manage().catch(() => {});
      return refresh();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  if (runtime.desktopChecked) {
    checkedDesktop = true;
    refresh();
  }
  return api;
}
