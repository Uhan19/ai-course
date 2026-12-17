import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccount, pageAddress, readAccountConfig } from "../app/js/account.js";
import { accountProgressDoc, createRoundLog } from "../app/js/account-data.js";
import { markVisited } from "../app/js/core/progress.js";
import { createProgressStore, createRuntime } from "../app/js/runtime.js";

const flush = () => new Promise((r) => setTimeout(r, 0));
const timers = { setTimeout: (fn) => setTimeout(fn, 0), clearTimeout: () => {} };
const now = { setTimeout: () => 0, clearTimeout: () => {} };

function fakeDoc(initial = null) {
  const doc = { writes: [], listener: null, closed: false, data: initial };
  doc.onSnapshot = (next) => {
    doc.listener = next;
    queueMicrotask(() => next({ exists: doc.data !== null, data: () => doc.data, metadata: {} }));
    return () => (doc.closed = true);
  };
  doc.set = async (data) => {
    doc.writes.push(structuredClone(data));
    doc.data = structuredClone(data);
  };
  return doc;
}

function fakeAccount(status = "loading", user = null) {
  const listeners = new Set();
  return {
    status,
    user,
    error: "",
    client: { name: "client" },
    started: false,
    start() {
      this.started = true;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    become(nextStatus, nextUser = null) {
      this.status = nextStatus;
      this.user = nextUser;
      listeners.forEach((fn) => fn(this));
    },
  };
}

function hostWith(db) {
  return { use: async (name) => ({ db, user: { id: async () => "browser" } })[name] ?? null };
}

function setup({ account = fakeAccount(), local = fakeDoc() } = {}) {
  const accountDocs = [];
  const logs = [];
  const db = { location: "browser", paths: [], doc: (path) => (db.paths.push(path), local) };
  const rt = createRuntime(hostWith(db), {
    account,
    timers: now,
    progressDoc: (client, userId) => {
      const doc = fakeDoc({ version: 1, lessons: { "harness-1": { visitedAt: 7 } } });
      accountDocs.push({ client, userId, doc });
      return doc;
    },
    roundLog: ({ client, userId }) => {
      const log = { client, userId, recorded: [], disposed: false, record: async (round) => log.recorded.push(round), dispose: () => (log.disposed = true) };
      logs.push(log);
      return log;
    },
  });
  return { rt, account, db, local, accountDocs, logs };
}

test("signed out, progress is saved where the host keeps it, at the learner's private path", async () => {
  const { rt, account, db } = setup({ account: fakeAccount("signed-out") });
  rt.boot();
  await flush();
  await flush();
  assert.equal(account.started, true);
  assert.deepEqual(db.paths, ["data/users/browser/progress"]);
  assert.equal(rt.progress.location, "browser");
  assert.equal(rt.progress.mode, "saved");
  assert.equal(rt.rounds, null);
});

test("progress waits while the sign-in is still being checked", async () => {
  const { rt, local } = setup();
  rt.boot();
  await flush();
  await flush();
  assert.equal(local.listener, null);
  assert.equal(rt.progress.mode, "connecting");
});

test("signed in, progress and rounds go to the account, and signing out drops the account's progress", async () => {
  const { rt, account, local, accountDocs, logs } = setup();
  rt.boot();
  await flush();
  account.become("signed-in", { id: "user-a", email: "a@example.test", name: "A" });
  await flush();
  assert.equal(accountDocs.length, 1);
  assert.equal(accountDocs[0].userId, "user-a");
  assert.equal(accountDocs[0].client, account.client);
  assert.equal(rt.progress.location, "account");
  assert.deepEqual(Object.keys(rt.progress.value.lessons), ["harness-1"]);

  rt.recordRound({ courseId: "harness", lessonId: 1, score: 3, total: 4, finishedAt: 5 });
  assert.deepEqual(logs[0].recorded, [{ courseId: "harness", lessonId: 1, score: 3, total: 4, finishedAt: 5 }]);

  account.become("signed-out");
  await flush();
  assert.equal(logs[0].disposed, true);
  assert.equal(rt.rounds, null);
  assert.equal(rt.progress.location, "browser");
  assert.deepEqual(rt.progress.value.lessons, {});
  assert.equal(accountDocs[0].doc.closed, true);
  rt.recordRound({ courseId: "harness", lessonId: 2, score: 1, total: 1, finishedAt: 6 });
  assert.equal(logs.length, 1);
  assert.equal(local.writes.length, 0);
});

test("a token refresh for the same learner keeps the same progress connection", async () => {
  const { rt, account, accountDocs } = setup();
  rt.boot();
  await flush();
  const user = { id: "user-a", email: "a@example.test", name: "A" };
  account.become("signed-in", user);
  account.become("signed-in", { ...user });
  await flush();
  assert.equal(accountDocs.length, 1);
});

test("a restarted progress store ignores the old place's late answers and writes", async () => {
  const store = createProgressStore({ timers: now });
  const old = fakeDoc();
  let release;
  old.set = () => new Promise((resolve) => (release = resolve));
  store.start(old, "browser");
  await flush();
  store.update((p) => markVisited(p, "harness-0", 1));
  await flush();
  assert.equal(store.mode, "saving");

  const next = fakeDoc({ version: 1, lessons: { "harness-3": { visitedAt: 2 } } });
  store.start(next, "account");
  assert.deepEqual(store.value.lessons, {});
  old.listener({ exists: true, data: () => ({ version: 1, lessons: { "harness-9": { visitedAt: 9 } } }), metadata: {} });
  await flush();
  release();
  await flush();
  assert.deepEqual(Object.keys(store.value.lessons), ["harness-3"]);
  assert.equal(store.mode, "saved");
  assert.equal(next.writes.length, 0);
});

function progressServer(row) {
  const server = { row, offline: false };
  const unreachable = { data: null, error: { message: "TypeError: Failed to fetch", code: "" } };
  server.from = () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => (server.offline ? unreachable : { data: structuredClone(server.row), error: null }) }) }),
    update: (values) => ({
      eq: () => ({
        eq: (_column, revision) => ({
          select: async () => {
            if (server.offline) return unreachable;
            if (server.row.revision !== revision) return { data: [], error: null };
            server.row = structuredClone(values);
            return { data: [{ revision: values.revision }], error: null };
          },
        }),
      }),
    }),
  });
  return server;
}

test("a progress load that fails is tried again when the browser is back online, and changes made meanwhile are saved", async () => {
  const server = progressServer({ data: { version: 1, lessons: { "harness-1": { visitedAt: 1 } } }, revision: 3 });
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const browser = new EventTarget();
  const store = createProgressStore({ timers: now });
  server.offline = true;
  store.start(accountProgressDoc(server, "user-a", { doc: page, events: browser }), "account");
  await flush();
  assert.equal(store.mode, "error");

  store.update((p) => markVisited(p, "harness-2", 2));
  await flush();
  assert.equal(server.row.revision, 3);

  server.offline = false;
  browser.dispatchEvent(new Event("online"));
  await flush();
  assert.equal(store.mode, "saved");
  assert.equal(server.row.revision, 4);
  assert.deepEqual(Object.keys(server.row.data.lessons).sort(), ["harness-1", "harness-2"]);
});

function fakeClient({ session = null, initError = null } = {}) {
  const calls = { oauth: [], signOut: [], listeners: [] };
  const client = {
    calls,
    auth: {
      initialize: async () => ({ error: initError }),
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: (fn) => calls.listeners.push(fn),
      signInWithOAuth: async (options) => (calls.oauth.push(options), { data: {}, error: null }),
      signOut: async (options) => (calls.signOut.push(options), { error: null }),
    },
  };
  return client;
}

function fakeLocation(href) {
  const location = {
    href,
    get origin() {
      return new URL(location.href).origin;
    },
    get pathname() {
      return new URL(location.href).pathname;
    },
    get hash() {
      return new URL(location.href).hash;
    },
  };
  const history = { state: null, replaced: [], replaceState: (state, title, url) => (history.replaced.push(url), (location.href = url)) };
  return { location, history };
}

const googleUser = { id: "user-a", email: "a@example.test", user_metadata: { full_name: "Ada Learner" } };

test("an account reads the session the client restored", async () => {
  const client = fakeClient({ session: { user: googleUser } });
  const { location, history } = fakeLocation("https://primer.example/#harness-2");
  const account = createAccount({ url: "https://p.supabase.co", publishableKey: "pk" }, { loadClient: async () => () => client, location, history, defer: (fn) => fn() });
  const seen = [];
  account.subscribe((a) => seen.push(a.status));
  assert.equal(account.status, "loading");
  await account.start();
  assert.equal(account.status, "signed-in");
  assert.deepEqual(account.user, { id: "user-a", email: "a@example.test", name: "Ada Learner" });
  assert.deepEqual(history.replaced, []);
  client.calls.listeners[0]("TOKEN_REFRESHED", { user: googleUser });
  assert.deepEqual(seen, ["signed-in"]);
});

test("signing in asks Google to come back to the same page and lesson", async () => {
  const client = fakeClient();
  const { location, history } = fakeLocation("https://primer.example/?stale=1#harness-4");
  const account = createAccount({ url: "https://p.supabase.co", publishableKey: "pk" }, { loadClient: async () => () => client, location, history });
  await account.start();
  assert.equal(account.status, "signed-out");
  await account.signIn();
  assert.deepEqual(client.calls.oauth, [{ provider: "google", options: { redirectTo: "https://primer.example/#harness-4", queryParams: { prompt: "select_account" } } }]);
  assert.equal(pageAddress(new URL("http://127.0.0.1:8766/#harness-0")), "http://127.0.0.1:8766/#harness-0");
});

test("a failed return from Google says so and leaves a clean address", async () => {
  const client = fakeClient({ initError: { message: "Access denied" } });
  const { location, history } = fakeLocation("https://primer.example/?error=access_denied&error_description=Access+denied#error=access_denied&error_description=Access+denied");
  const account = createAccount({ url: "https://p.supabase.co", publishableKey: "pk" }, { loadClient: async () => () => client, location, history });
  await account.start();
  assert.equal(account.status, "signed-out");
  assert.equal(account.error, "Sign-in didn't finish: Access denied");
  assert.deepEqual(history.replaced, ["https://primer.example/"]);
  account.dismissError();
  assert.equal(account.error, "");
});

test("signing out ends only this browser's session", async () => {
  const client = fakeClient({ session: { user: googleUser } });
  const { location, history } = fakeLocation("https://primer.example/");
  const account = createAccount({ url: "https://p.supabase.co", publishableKey: "pk" }, { loadClient: async () => () => client, location, history });
  await account.start();
  await account.signOut();
  assert.deepEqual(client.calls.signOut, [{ scope: "local" }]);
  assert.equal(account.status, "signed-out");
  assert.equal(account.user, null);
});

test("when the sign-in library can't load, the account says so", async () => {
  const { location, history } = fakeLocation("https://primer.example/");
  const account = createAccount({ url: "https://p.supabase.co", publishableKey: "pk" }, { loadClient: async () => Promise.reject(new Error("blocked")), location, history });
  await account.start();
  assert.equal(account.status, "unavailable");
  assert.match(account.error, /couldn't load/);
});

test("the page reads only well-formed public sign-in settings", () => {
  const page = (text) => ({ getElementById: (id) => (id === "primer-host" ? { textContent: text } : null) });
  assert.deepEqual(readAccountConfig(page('{"supabase":{"url":"https://p.supabase.co","publishableKey":"pk"}}')), { url: "https://p.supabase.co", publishableKey: "pk" });
  assert.equal(readAccountConfig(page('{"supabase":null}')), null);
  assert.equal(readAccountConfig(page("not json")), null);
  assert.equal(readAccountConfig({ getElementById: () => null }), null);
});

function memoryStorage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: (key) => items.delete(key), items };
}

function roundsClient() {
  const sent = [];
  let failing = false;
  return {
    sent,
    fail(value) {
      failing = value;
    },
    from(table) {
      return {
        upsert: async (rows, options) => {
          if (failing) return { error: { message: "TypeError: Failed to fetch", code: "" } };
          sent.push({ table, rows: structuredClone(rows), options });
          return { error: null };
        },
      };
    },
  };
}

test("a round that can't be sent waits in the browser and is sent once with its own id", async () => {
  const client = roundsClient();
  const storage = memoryStorage();
  let ids = 0;
  const log = createRoundLog({ client, userId: "user-a", storage, newId: () => `id-${++ids}`, events: null });
  await flush();
  client.fail(true);
  await assert.rejects(log.record({ courseId: "factory", lessonId: 3, score: 5, total: 7, finishedAt: Date.UTC(2026, 11, 17, 12) }), { code: "unavailable" });
  assert.equal(log.unsent, 1);
  assert.deepEqual(JSON.parse(storage.getItem("primer.unsentRounds.v1.user-a"))[0], {
    id: "id-1",
    user_id: "user-a",
    course_id: "factory",
    lesson_id: "3",
    score: 5,
    total: 7,
    finished_at: "2026-12-17T12:00:00.000Z",
  });

  client.fail(false);
  await log.record({ courseId: "factory", lessonId: 4, score: 1, total: 2, finishedAt: 0 });
  assert.equal(log.unsent, 0);
  assert.deepEqual(
    client.sent.map((call) => [call.table, call.rows.map((row) => row.id), call.options]),
    [["flashcard_rounds", ["id-1", "id-2"], { onConflict: "id", ignoreDuplicates: true }]],
  );
  assert.equal(storage.items.size, 0);
});

test("rounds left over from an earlier visit are sent when the log starts", async () => {
  const client = roundsClient();
  const storage = memoryStorage();
  storage.setItem("primer.unsentRounds.v1.user-a", JSON.stringify([{ id: "left-over" }]));
  createRoundLog({ client, userId: "user-a", storage, events: null });
  await flush();
  assert.deepEqual(client.sent[0].rows, [{ id: "left-over" }]);
  assert.equal(storage.items.size, 0);
});
