import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const DOC_PATH = /^[A-Za-z0-9_-]{1,64}(?:\/[A-Za-z0-9_-]{1,64}){1,7}$/;
const MAX_DOC_BYTES = 1024 * 1024;

const failure = (code, detail) => Object.assign(new Error(`${code}: ${detail}`), { code });

export function progressFile(home, platform = process.platform) {
  const folder = platform === "darwin" ? join(home, "Library", "Application Support", "Primer") : join(home, ".local", "share", "primer");
  return join(folder, "progress.json");
}

function docPath(path) {
  if (typeof path !== "string" || !DOC_PATH.test(path)) throw failure("EINVAL", "not a saved-progress path");
  return path;
}

// The page's saved documents, kept in one JSON file and replaced whole on every write.
export function createDocStore(file) {
  let docs = null;
  let queue = Promise.resolve();

  async function load() {
    if (docs) return docs;
    let text;
    try {
      text = await readFile(file, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw failure("EIO", `${file} can't be read (${error.message})`);
      docs = new Map();
      return docs;
    }
    let saved;
    try {
      saved = JSON.parse(text);
    } catch {
      saved = null;
    }
    if (!saved || typeof saved.docs !== "object" || saved.docs === null) throw failure("EIO", `${file} isn't saved progress, so it is left as it is`);
    docs = new Map(Object.entries(saved.docs));
    return docs;
  }

  async function save(next) {
    await mkdir(dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify({ version: 1, docs: Object.fromEntries(next) }, null, 2)}\n`, "utf8");
    await rename(temporary, file);
  }

  return {
    file,
    async get(path) {
      const all = await load();
      const key = docPath(path);
      return all.has(key) ? { exists: true, data: all.get(key) } : { exists: false };
    },
    set(path, data) {
      const key = docPath(path);
      if (!data || typeof data !== "object") throw failure("EINVAL", "only an object can be saved");
      if (JSON.stringify(data).length > MAX_DOC_BYTES) throw failure("EFBIG", "that is too much to save");
      const write = queue.then(async () => {
        const next = new Map(await load());
        next.set(key, data);
        await save(next);
        docs = next;
      });
      queue = write.catch(() => {});
      return write;
    },
  };
}
