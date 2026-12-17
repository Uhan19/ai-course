const STORAGE_PREFIX = "primer.saved.v1:";
const BROWSER_LEARNER = "browser";

const snapshot = (data) => ({ exists: data !== null, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } });

// Saved documents in this browser's storage. Another tab's changes arrive through the storage event.
function createBrowserDb(storage) {
  const watchers = new Set();
  const read = (path) => {
    const text = storage.getItem(STORAGE_PREFIX + path);
    return text === null ? null : JSON.parse(text);
  };
  globalThis.addEventListener("storage", (event) => {
    if (!event.key?.startsWith(STORAGE_PREFIX)) return;
    const path = event.key.slice(STORAGE_PREFIX.length);
    for (const watcher of watchers) if (watcher.path === path) watcher.next(snapshot(read(path)));
  });
  return {
    location: "browser",
    doc(path) {
      return {
        path,
        get: async () => snapshot(read(path)),
        async set(data) {
          storage.setItem(STORAGE_PREFIX + path, JSON.stringify(data));
          const saved = snapshot(structuredClone(data));
          for (const watcher of watchers) if (watcher.path === path) watcher.next(saved);
        },
        onSnapshot(next, error) {
          const watcher = { path, next, error };
          watchers.add(watcher);
          queueMicrotask(() => {
            if (!watchers.has(watcher)) return;
            try {
              next(snapshot(read(path)));
            } catch (failure) {
              error?.(failure);
            }
          });
          return () => watchers.delete(watcher);
        },
      };
    },
  };
}

function browserStorage() {
  try {
    const storage = globalThis.localStorage;
    storage.setItem(`${STORAGE_PREFIX}check`, "1");
    storage.removeItem(`${STORAGE_PREFIX}check`);
    return storage;
  } catch {
    return null;
  }
}

const storage = browserStorage();
const capabilities = storage ? { db: createBrowserDb(storage), user: { id: async () => BROWSER_LEARNER } } : {};

window.claude = { use: async (name) => capabilities[name] ?? null };
