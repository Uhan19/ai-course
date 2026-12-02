import { exec, execFile } from "node:child_process";
import { CURL_TIMEOUT_S, OLLAMA_CLI_COMMAND, PROBE_TIMEOUT_S, curlCommand } from "../app/courses/harness/js/model-source.js";
import { DOCKER_IMAGE_ARGS, DOCKER_INFO_ARGS, FIND_DOCKER_COMMAND, isSandboxKillArgs, isSandboxRunArgs } from "../app/courses/harness/js/sandbox.js";

const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;
const DEFAULT_EXEC_MS = 10_000;
const MAX_EXEC_MS = 15 * 60_000;
const SPAWN_LIMIT_MS = 60_000;

export const ALLOWED_COMMANDS = new Set([
  OLLAMA_CLI_COMMAND,
  FIND_DOCKER_COMMAND,
  ...[CURL_TIMEOUT_S, PROBE_TIMEOUT_S].flatMap((timeout) => [
    curlCommand({ path: "/api/chat", method: "POST" }, timeout),
    curlCommand({ path: "/api/tags", method: "GET" }, timeout),
    curlCommand({ path: "/api/version", method: "GET" }, timeout),
  ]),
]);

const exitCode = (error, otherwise) => (error ? (typeof error.code === "number" ? error.code : otherwise) : 0);

function execTimeout(value) {
  const ms = Number(value);
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, MAX_EXEC_MS) : DEFAULT_EXEC_MS;
}

function runShellCommand(command, input, timeout) {
  return new Promise((resolve) => {
    const child = exec(command, { timeout, maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout, stderr) => {
      resolve({ stdout, stderr, code: exitCode(error, 1), signal: error?.signal ?? null, truncated: false });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

function runFile(file, args, input) {
  return new Promise((resolve) => {
    const child = execFile(file, args, { timeout: SPAWN_LIMIT_MS, maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout, stderr) => {
      resolve({ stdout, stderr, code: exitCode(error, null) });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

const same = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);

// The page asks for commands by their exact text; anything that isn't one the course runs is refused, and null says so.
export function createCommandGate({ workspace }) {
  let dockerPath = null;

  async function findDocker() {
    dockerPath ??= (await runShellCommand(FIND_DOCKER_COMMAND, "", DEFAULT_EXEC_MS)).stdout.trim().split("\n")[0] || null;
    return dockerPath;
  }

  return {
    async exec({ command, input = "", timeout } = {}) {
      if (!ALLOWED_COMMANDS.has(command)) return null;
      return runShellCommand(command, String(input ?? ""), execTimeout(timeout));
    },
    async spawn({ file, args, input = "" } = {}) {
      if (!Array.isArray(args) || !args.every((arg) => typeof arg === "string")) return null;
      const docker = await findDocker();
      const allowed =
        file === docker && (same(args, DOCKER_INFO_ARGS) || same(args, DOCKER_IMAGE_ARGS) || isSandboxKillArgs(args) || isSandboxRunArgs(args, workspace));
      return allowed ? runFile(file, args, String(input ?? "")) : null;
    },
  };
}
