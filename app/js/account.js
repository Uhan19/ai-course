import { loadScript } from "./ui.js";

const SUPABASE_JS = {
  url: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js",
  integrity: "sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7",
};
const CALLBACK_PARAMS = ["code", "error", "error_code", "error_description"];
const LOAD_FAILED = "Sign-in couldn't load. Check your connection, then reload the page.";

export function readAccountConfig(doc = globalThis.document) {
  try {
    const { url, publishableKey } = JSON.parse(doc?.getElementById("primer-host")?.textContent ?? "{}")?.supabase ?? {};
    return typeof url === "string" && typeof publishableKey === "string" ? { url, publishableKey } : null;
  } catch {
    return null;
  }
}

async function loadSupabase() {
  const supabase = await loadScript(SUPABASE_JS.url, "supabase", SUPABASE_JS.integrity);
  return supabase.createClient;
}

function describeUser(user) {
  const meta = user.user_metadata ?? {};
  return { id: user.id, email: user.email ?? "", name: meta.full_name ?? meta.name ?? user.email ?? "" };
}

export function pageAddress(location) {
  return `${location.origin}${location.pathname}${location.hash}`;
}

// A Google sign-in through Supabase. The return from Google lands back on this page with a one-time code that the client swaps for a session.
export function createAccount(config, { loadClient = loadSupabase, location = globalThis.location, history = globalThis.history, defer = (fn) => setTimeout(fn, 0) } = {}) {
  const listeners = new Set();
  const state = { status: "loading", user: null, client: null, error: "" };

  const notify = () => listeners.forEach((fn) => fn(api));

  function apply(session) {
    const user = session?.user ? describeUser(session.user) : null;
    const status = user ? "signed-in" : "signed-out";
    const changed = state.status !== status || state.user?.id !== user?.id;
    state.status = status;
    state.user = user;
    if (changed) notify();
  }

  function clearCallbackParams() {
    const url = new URL(location.href);
    const hadParams = CALLBACK_PARAMS.some((name) => url.searchParams.has(name));
    CALLBACK_PARAMS.forEach((name) => url.searchParams.delete(name));
    const hashIsError = /(^#|&)error(_description)?=/.test(url.hash);
    if (hashIsError) url.hash = "";
    if (hadParams || hashIsError) history.replaceState(history.state, "", url.toString());
  }

  async function start() {
    try {
      const createClient = await loadClient();
      state.client = createClient(config.url, config.publishableKey, {
        auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
      });
    } catch {
      state.status = "unavailable";
      state.error = LOAD_FAILED;
      notify();
      return;
    }
    const { error } = await state.client.auth.initialize();
    if (error) state.error = `Sign-in didn't finish: ${error.message}`;
    clearCallbackParams();
    const { data } = await state.client.auth.getSession();
    state.client.auth.onAuthStateChange((event, session) => defer(() => apply(session)));
    apply(data?.session ?? null);
  }

  const api = {
    get status() {
      return state.status;
    },
    get user() {
      return state.user;
    },
    get client() {
      return state.client;
    },
    get error() {
      return state.error;
    },
    start,
    async signIn() {
      state.error = "";
      const { error } = await state.client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: pageAddress(location), queryParams: { prompt: "select_account" } },
      });
      if (error) {
        state.error = `Sign-in couldn't start: ${error.message}`;
        notify();
      }
    },
    async signOut() {
      state.error = "";
      await state.client.auth.signOut({ scope: "local" }).catch(() => {});
      apply(null);
    },
    dismissError() {
      if (!state.error) return;
      state.error = "";
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return api;
}
