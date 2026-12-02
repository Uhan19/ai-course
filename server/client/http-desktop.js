const FULL_ACCESS = "full-access";

export function readHostConfig(doc = globalThis.document) {
  try {
    return JSON.parse(doc?.getElementById("primer-host")?.textContent ?? "{}");
  } catch {
    return {};
  }
}

export async function callHost(path, body) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok || "error" in reply) throw new Error(reply.error ?? `EIO: the local server answered ${response.status}`);
  return reply.value;
}

// The server runs the process to the end, so its output arrives when it exits; overlong runs are stopped with docker kill.
function spawnThroughHost(file, args = []) {
  const handlers = { stdout: [], stderr: [], close: [], error: [] };
  const emit = (name, ...values) => handlers[name].forEach((fn) => fn(...values));
  let input = "";
  return {
    pid: Promise.resolve(null),
    stdout: { on: (event, fn) => event === "data" && handlers.stdout.push(fn) },
    stderr: { on: (event, fn) => event === "data" && handlers.stderr.push(fn) },
    stdin: {
      write: async (data) => {
        input += data;
      },
      end: async () => {
        callHost("/api/spawn", { file, args, input }).then(
          (result) => {
            if (result.stdout) emit("stdout", result.stdout);
            if (result.stderr) emit("stderr", result.stderr);
            emit("close", result.code, null);
          },
          (error) => emit("error", error),
        );
      },
    },
    on: (event, fn) => handlers[event]?.push(fn),
    kill: async () => {},
  };
}

export function createHostDesktop({ home, platform }) {
  const fsCall = (op, path, extra = {}) => callHost("/api/fs", { op, path, ...extra });
  return {
    permissions: {
      state: async (name) => (name === undefined ? { [FULL_ACCESS]: "granted" } : name === FULL_ACCESS ? "granted" : "unavailable"),
      request: async () => ({ [FULL_ACCESS]: "granted" }),
      manage: async () => {},
    },
    os: { platform: async () => platform, homedir: async () => home },
    fs: {
      exists: (path) => fsCall("exists", path),
      lstat: (path) => fsCall("lstat", path),
      mkdir: (path, options) => fsCall("mkdir", path, { options }),
      readFile: (path) => fsCall("readFile", path),
      writeFile: (path, data) => fsCall("writeFile", path, { data }),
    },
    shell: {
      trashItem: (path) => callHost("/api/shell", { op: "trashItem", path }),
      openPath: (path) => callHost("/api/shell", { op: "openPath", path }),
    },
    childProcess: {
      exec: (command, options = {}) => callHost("/api/exec", { command, input: options.input ?? "", timeout: options.timeout }),
      spawn: spawnThroughHost,
    },
  };
}
