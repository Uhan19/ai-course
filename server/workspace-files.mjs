import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { lstat, mkdir, open, realpath } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { WORKSPACE_LABEL } from "../app/courses/harness/js/sandbox.js";

const MAX_FILE_BYTES = 16 * 1024 * 1024;
const NO_LINKS = constants.O_NOFOLLOW | constants.O_NONBLOCK;
const READ_FLAGS = constants.O_RDONLY | NO_LINKS;
const WRITE_FLAGS = constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | NO_LINKS;
const SHELL_TIMEOUT_MS = 30_000;

const failure = (code, detail) => Object.assign(new Error(`${code}: ${detail}`), { code });

function run(file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout: SHELL_TIMEOUT_MS }, (error, stdout, stderr) => (error ? reject(new Error(String(stderr || error.message).trim())) : resolve()));
  });
}

export async function moveToTrash(path) {
  try {
    await (process.platform === "darwin" ? run("/usr/bin/trash", ["-s", path]) : run("gio", ["trash", path]));
  } catch (error) {
    throw failure("EIO", `${WORKSPACE_LABEL} couldn't be moved to the Trash (${error.message}).`);
  }
}

export function openFolder(path) {
  return run(process.platform === "darwin" ? "open" : "xdg-open", [path]);
}

const within = (path, root) => path === root || path.startsWith(root + sep);

// Every path the page sends must be the course workspace or inside it, and never reached through a link.
export function createWorkspaceFiles({ home, workspace, trash = moveToTrash, reveal = openFolder }) {
  const expand = (path) => path.replace(/^~(?=\/|$)/, home);

  async function inside(path) {
    if (typeof path !== "string" || path.includes("\0")) throw failure("EINVAL", "not a path");
    const full = resolve(expand(path));
    if (full === workspace) return full;
    if (!within(full, workspace)) throw failure("EPERM", `only ${WORKSPACE_LABEL} can be used`);
    const root = await lstat(workspace);
    if (root.isSymbolicLink() || !root.isDirectory()) throw failure("EPERM", `${WORKSPACE_LABEL} isn't a folder`);
    const [realRoot, realFolder] = await Promise.all([realpath(workspace), realpath(dirname(full))]);
    if (!within(realFolder, realRoot)) throw failure("EPERM", `that path leads out of ${WORKSPACE_LABEL}`);
    return full;
  }

  async function onlyTheWorkspace(path) {
    if (typeof path !== "string" || resolve(expand(path)) !== workspace) throw failure("EPERM", `only ${WORKSPACE_LABEL} itself can be used`);
    return workspace;
  }

  async function regularFile(path, flags) {
    const handle = await open(await inside(path), flags, 0o644);
    try {
      const stats = await handle.stat();
      if (!stats.isFile()) throw failure("EINVAL", "not a regular file");
      if (stats.size > MAX_FILE_BYTES) throw failure("EFBIG", "the file is too big");
      return handle;
    } catch (error) {
      await handle.close();
      throw error;
    }
  }

  const fs = {
    async exists(path) {
      const full = await inside(path).catch((error) => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      return full !== null && lstat(full).then(() => true, () => false);
    },
    async lstat(path) {
      const stats = await lstat(await inside(path));
      return { size: stats.size, isFile: stats.isFile(), isDirectory: stats.isDirectory(), isSymbolicLink: stats.isSymbolicLink() };
    },
    async mkdir(path, options) {
      await mkdir(await inside(path), { recursive: options?.recursive === true });
    },
    async readFile(path) {
      const handle = await regularFile(path, READ_FLAGS);
      try {
        return await handle.readFile("utf8");
      } finally {
        await handle.close();
      }
    },
    async writeFile(path, data) {
      if (typeof data !== "string") throw failure("EINVAL", "only text can be written");
      const handle = await regularFile(path, WRITE_FLAGS);
      try {
        await handle.writeFile(data, "utf8");
      } finally {
        await handle.close();
      }
    },
  };

  const shell = {
    async trashItem(path) {
      await trash(await onlyTheWorkspace(path));
    },
    async openPath(path) {
      await reveal(await onlyTheWorkspace(path));
    },
  };

  return {
    async fs({ op, path, data, options } = {}) {
      if (!Object.hasOwn(fs, op)) throw failure("EINVAL", `unknown file operation ${op}`);
      return fs[op](path, op === "mkdir" ? options : data);
    },
    async shell({ op, path } = {}) {
      if (!Object.hasOwn(shell, op)) throw failure("EINVAL", `unknown shell operation ${op}`);
      return shell[op](path);
    },
  };
}
