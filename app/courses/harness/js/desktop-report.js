export const PROBE_TIMEOUT_MS = 5000;

const DESKTOP_MODULES = ["install", "permissions", "window", "Menu", "app", "fs", "childProcess", "pty", "os", "shell", "screen", "globalShortcut", "notification", "tray"];
const ASKS_OR_ALLOWED = new Set(["prompt", "granted"]);

export function errorText(error) {
  return String(error?.message ?? error);
}

export function settle(call, { timeoutMs = PROBE_TIMEOUT_MS, timers = globalThis } = {}) {
  let pending;
  try {
    pending = Promise.resolve(call());
  } catch (error) {
    pending = Promise.reject(error);
  }
  const settled = pending.then(
    (value) => ({ value }),
    (error) => ({ error: errorText(error) }),
  );
  if (!timeoutMs) return settled;
  return new Promise((resolve) => {
    const timer = timers.setTimeout(() => resolve({ error: `no answer after ${timeoutMs / 1000} s` }), timeoutMs);
    settled.then((result) => {
      timers.clearTimeout(timer);
      resolve(result);
    });
  });
}

export function shown(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function permissionMap(value) {
  if (!value || typeof value !== "object") return shown(value);
  const entries = Object.entries(value);
  return entries.length ? entries.map(([name, state]) => `${name} ${shown(state)}`).join(", ") : "{}";
}

const outcome = (result, describe = shown) => ("error" in result ? `failed: ${result.error}` : describe(result.value));

export function clock(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, "0")).join(":");
}

export function checkLine({ at, label, repeated }) {
  return `Checked at ${clock(at)}: ${repeated ? "still " : ""}${label}.`;
}

function modules(desktop) {
  const present = DESKTOP_MODULES.filter((name) => desktop[name] != null);
  const missing = DESKTOP_MODULES.filter((name) => desktop[name] == null);
  return missing.length ? `${present.join(", ") || "none"}; missing ${missing.join(", ")}` : present.join(", ");
}

export async function readDesktopReport(desktop, { fullAccess, installState, lastAsk, userAgent, timers }) {
  const probe = (call) => settle(call, { timers });
  const testAccess = !ASKS_OR_ALLOWED.has(fullAccess.value);
  const [all, testCall, windowOptions, platform] = await Promise.all([
    probe(() => desktop.permissions.state()),
    testAccess ? probe(() => desktop.os.info()) : null,
    probe(() => desktop.window.getOptions()),
    probe(() => desktop.os.platform()),
  ]);
  return [
    ['permissions.state("full-access")', outcome(fullAccess)],
    ["permissions.state()", outcome(all, permissionMap)],
    ["os.info() test call", testCall ? outcome(testCall, () => "allowed") : "skipped, because it would ask for access"],
    ["window.getOptions()", outcome(windowOptions, () => "answered")],
    ['permissions.request(["full-access"])', lastAsk ? `${clock(lastAsk.at)}, ${outcome(lastAsk.result, permissionMap)}` : "not asked since this window opened"],
    ["Desktop modules", modules(desktop)],
    ["install.state()", shown(installState)],
    ["os.platform()", outcome(platform)],
    ["User agent", userAgent || "unknown"],
  ];
}
