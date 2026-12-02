import { createHostDesktop, readHostConfig } from "/host/http-desktop.js";

const config = readHostConfig();
const mode = config.fake || "fallback";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const installed = ["local", "local-ask", "local-nodocker", "local-unavailable"].includes(mode);
const noDocker = mode === "local-nodocker";

const allText = (input) => (typeof input === "string" ? input : input.map((t) => t.content).join("\n"));
const lastUser = (input) => (typeof input === "string" ? input : [...input].reverse().find((t) => t.role === "user")?.content ?? "");

function scripted(input, json) {
  const text = allText(input);
  if (json && /"list_files"/.test(text)) {
    const asked = typeof input === "string" ? input : input.find((t, i) => i > 0 && t.role === "user" && !/^Result of the tool/.test(t.content))?.content ?? "";
    if (/Result of the tool/.test(lastUser(input))) return { content: "(Scripted fallback reply) Done. The tool result is in the x-ray.", tool_calls: [] };
    if (/create|write/i.test(asked)) return { content: "", tool_calls: [{ name: "write_file", arguments: { path: "shopping.txt", content: "apples\nbread\nmilk\n" } }] };
    if (/\brun\b/i.test(asked)) return { content: "", tool_calls: [{ name: "run_command", arguments: { command: "python3 hello.py" } }] };
    return { content: "", tool_calls: [{ name: "list_files", arguments: {} }] };
  }
  if (json) {
    if (!/Result of the tool/.test(text)) {
      return {
        content: "",
        tool_calls: [
          { name: "get_current_time", arguments: { timezone: "Asia/Tokyo" } },
          { name: "calculator", arguments: { expression: "(80 * 15) / 100" } },
        ],
      };
    }
    return { content: "(Scripted fallback reply) It's evening in Tokyo, and 15% of 80 is 12.", tool_calls: [] };
  }
  if (/what is my name/i.test(lastUser(input)) && /Sam/.test(text)) return "(Scripted fallback reply) Your name is Sam.";
  return `(Scripted fallback reply) You said: “${lastUser(input).slice(0, 80)}”.`;
}

async function sample(input, options = {}) {
  if (mode === "declined") throw { code: "not_granted", message: "The viewer declined." };
  await wait(200);
  if (options.signal?.aborted) throw { code: "cancelled", message: "cancelled" };
  const text = scripted(input, false);
  options.onText?.({ text, delta: text });
  return { text, truncated: false, modelTierApplied: options.modelTier || "default" };
}
sample.json = async (input, options = {}) => {
  if (mode === "declined") throw { code: "not_granted", message: "The viewer declined." };
  await wait(200);
  return scripted(input, true);
};
sample.limits = async () => ({ maxPromptBytes: 262144 });

const docs = new Map();
const listeners = new Map();
const snap = (path) => ({ exists: docs.has(path), data: () => docs.get(path), metadata: { fromCache: false, hasPendingWrites: false } });
const db = {
  doc(path) {
    return {
      path,
      async get() {
        return snap(path);
      },
      async set(data) {
        docs.set(path, structuredClone(data));
        (listeners.get(path) || []).forEach((fn) => fn(snap(path)));
      },
      onSnapshot(next) {
        listeners.set(path, [...(listeners.get(path) || []), next]);
        setTimeout(() => next(snap(path)), 100);
        return () => {};
      },
    };
  },
};

let fullAccess = { "local-ask": "prompt", "local-unavailable": "unavailable" }[mode] ?? "granted";
const permissionMap = () => ({ notifications: "unavailable", shortcuts: "unavailable", overlay: "unavailable", "menu-bar": "unavailable", "full-access": fullAccess });
const host = createHostDesktop(config);
const noDockerFound = { stdout: "", stderr: "", code: 1, signal: null, truncated: false };
const desktop = installed
  ? {
      ...host,
      install: { state: async () => "installed", request: async () => "installed" },
      permissions: {
        state: async (name) => (name === undefined ? permissionMap() : name === "full-access" ? fullAccess : "unavailable"),
        request: async () => {
          if (fullAccess === "prompt") fullAccess = "granted";
          return permissionMap();
        },
        manage: async () => {},
      },
      app: { dock: { setIcon: async () => ({ written: false }) } },
      window: { getOptions: async () => ({ options: {}, applied: {} }) },
      os: {
        ...host.os,
        arch: async () => "arm64",
        info: async () => {
          if (fullAccess !== "granted") throw new Error("EPERM: the preview's scripted refusal");
          return { platform: config.platform, homedir: config.home };
        },
      },
      shell: { ...host.shell, showItemInFolder: async () => {} },
      childProcess: {
        ...host.childProcess,
        exec: async (command, options) => (noDocker && /command -v docker/.test(command) ? noDockerFound : host.childProcess.exec(command, options)),
      },
    }
  : { install: { state: async () => (mode === "none" ? "unavailable" : "available"), request: async () => "installed" } };

const caps = {
  sample: mode === "none" ? null : sample,
  db,
  user: { id: async () => "u_local_preview", isOwner: async () => true, canEdit: async () => true, can: async () => true },
  desktop,
};
window.claude = {
  use: async (name) => {
    await wait(40);
    return caps[name] ?? null;
  },
};
