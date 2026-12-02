import { callHost, createHostDesktop, readHostConfig } from "./http-desktop.js";

const LOCAL_LEARNER = "local";

const snapshot = (reply) => ({ exists: Boolean(reply?.exists), data: () => reply?.data, metadata: { fromCache: false, hasPendingWrites: false } });

// Saved documents live in a file the local server keeps. Another tab's changes arrive when this tab is shown again.
function createLocalDb() {
  const watchers = new Set();
  const read = (path) => callHost("/api/db", { op: "get", path }).then(snapshot);
  const deliver = (watcher) =>
    read(watcher.path).then(
      (snap) => watchers.has(watcher) && watcher.next(snap),
      (error) => watchers.has(watcher) && watcher.error?.(error),
    );
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") watchers.forEach(deliver);
  });
  return {
    location: "computer",
    doc(path) {
      return {
        path,
        get: () => read(path),
        async set(data) {
          await callHost("/api/db", { op: "set", path, data });
          const saved = snapshot({ exists: true, data: structuredClone(data) });
          for (const watcher of watchers) if (watcher.path === path) watcher.next(saved);
        },
        onSnapshot(next, error) {
          const watcher = { path, next, error };
          watchers.add(watcher);
          deliver(watcher);
          return () => watchers.delete(watcher);
        },
      };
    },
  };
}

const capabilities = {
  desktop: createHostDesktop(readHostConfig()),
  db: createLocalDb(),
  user: { id: async () => LOCAL_LEARNER },
};

window.claude = { use: async (name) => capabilities[name] ?? null };
