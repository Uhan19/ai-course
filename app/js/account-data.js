import { mergeProgress, normalizeProgress } from "./core/progress.js";

const PROGRESS_TABLE = "progress";
const ROUNDS_TABLE = "flashcard_rounds";
const COMPLETIONS_VIEW = "lesson_completions";
const MAX_SAVE_ATTEMPTS = 4;
const UNIQUE_VIOLATION = "23505";

const snapshotOf = (data) => ({ exists: data !== null, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } });

// A database error keeps its code; an unreachable server becomes "unavailable", which the progress store retries.
function failure(error) {
  return Object.assign(new Error(error?.message ?? String(error)), { code: error?.code || "unavailable" });
}

// The signed-in learner's progress, one row per learner. Each save names the revision it read, so two devices merge instead of overwriting.
export function accountProgressDoc(client, userId, { doc = globalThis.document, events = globalThis } = {}) {
  const watchers = new Set();
  let revision = null;
  let saves = 0;

  async function fetchRow() {
    const { data, error } = await client.from(PROGRESS_TABLE).select("data, revision").eq("user_id", userId).maybeSingle();
    if (error) throw failure(error);
    return { data: data?.data ?? null, revision: data?.revision ?? null };
  }

  function deliver(watcher) {
    const savesBefore = saves;
    fetchRow().then(
      (row) => {
        if (!watchers.has(watcher) || savesBefore !== saves) return;
        revision = row.revision;
        watcher.next(snapshotOf(row.data));
      },
      (error) => watchers.has(watcher) && watcher.error?.(error),
    );
  }

  async function write(value) {
    if (revision === null) {
      const { error } = await client.from(PROGRESS_TABLE).insert({ user_id: userId, data: value, revision: 1 });
      if (error?.code === UNIQUE_VIOLATION) return false;
      if (error) throw failure(error);
      revision = 1;
      return true;
    }
    const { data, error } = await client
      .from(PROGRESS_TABLE)
      .update({ data: value, revision: revision + 1 })
      .eq("user_id", userId)
      .eq("revision", revision)
      .select("revision");
    if (error) throw failure(error);
    if (data.length === 0) return false;
    revision = data[0].revision;
    return true;
  }

  return {
    async set(data) {
      let value = data;
      for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
        if (await write(value)) {
          saves += 1;
          const saved = snapshotOf(structuredClone(value));
          for (const watcher of watchers) watcher.next(saved);
          return;
        }
        const row = await fetchRow();
        revision = row.revision;
        value = mergeProgress(normalizeProgress(row.data), value);
      }
      throw Object.assign(new Error("Your progress kept changing on another device while it was being saved."), { code: "unavailable" });
    },
    onSnapshot(next, error) {
      const watcher = { next, error };
      watchers.add(watcher);
      deliver(watcher);
      const onVisible = () => doc.visibilityState === "visible" && deliver(watcher);
      const onOnline = () => deliver(watcher);
      doc?.addEventListener("visibilitychange", onVisible);
      events?.addEventListener?.("online", onOnline);
      return () => {
        watchers.delete(watcher);
        doc?.removeEventListener("visibilitychange", onVisible);
        events?.removeEventListener?.("online", onOnline);
      };
    },
  };
}

function pendingRows(storage, key) {
  let memory = [];
  return {
    all() {
      try {
        const rows = JSON.parse(storage.getItem(key) ?? "[]");
        return Array.isArray(rows) ? rows : [];
      } catch {
        return memory;
      }
    },
    replace(rows) {
      memory = rows;
      try {
        if (rows.length) storage.setItem(key, JSON.stringify(rows));
        else storage.removeItem(key);
      } catch {
        // Without storage, unsent rounds wait in memory until this page closes.
      }
    },
  };
}

// The signed-in learner's flashcard rounds. A round waits in this browser until the database has it, and each has its own id, so sending twice saves it once.
export function createRoundLog({ client, userId, storage = globalThis.localStorage, newId = () => crypto.randomUUID(), events = globalThis }) {
  const pending = pendingRows(storage, `primer.unsentRounds.v1.${userId}`);
  let queue = Promise.resolve();

  async function send() {
    const rows = pending.all();
    if (rows.length === 0) return;
    const { error } = await client.from(ROUNDS_TABLE).upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw failure(error);
    const sent = new Set(rows.map((row) => row.id));
    pending.replace(pending.all().filter((row) => !sent.has(row.id)));
  }

  function flush() {
    queue = queue.catch(() => {}).then(send);
    return queue;
  }

  const flushQuietly = () => flush().catch(() => {});
  events?.addEventListener?.("online", flushQuietly);
  flushQuietly();

  return {
    record({ courseId, lessonId, score, total, finishedAt }) {
      const row = {
        id: newId(),
        user_id: userId,
        course_id: String(courseId),
        lesson_id: String(lessonId),
        score,
        total,
        finished_at: new Date(finishedAt).toISOString(),
      };
      pending.replace([...pending.all(), row]);
      return flush();
    },
    get unsent() {
      return pending.all().length;
    },
    async load() {
      await flush().catch(() => {});
      const [rounds, completions] = await Promise.all([
        client.from(ROUNDS_TABLE).select("id, course_id, lesson_id, score, total, finished_at").order("finished_at", { ascending: false }),
        client.from(COMPLETIONS_VIEW).select("course_id, lesson_id, completed_at, score, total"),
      ]);
      if (rounds.error) throw failure(rounds.error);
      if (completions.error) throw failure(completions.error);
      return { rounds: rounds.data, completions: completions.data, unsent: pending.all().length };
    },
    dispose() {
      events?.removeEventListener?.("online", flushQuietly);
    },
  };
}
