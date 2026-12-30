import { transpileFiles } from "../../harness/js/bundle.js";

export const TEST_TIMEOUT_MS = 3000;
const SOURCE_FILE = "solution.ts";
const MAX_LOG_LINES = 50;

// The worker holds the learner's function and answers one { args } message at a time.
// It accepts a plain function, an exported one, or LeetCode's `class Solution` with a method of that name.
export function buildTestSource(code, name) {
  return `"use strict";
let __logs = [];
const __show = (value) => {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
};
console.log = (...values) => { if (__logs.length < ${MAX_LOG_LINES}) __logs.push(values.map(__show).join(" ")); };
const __message = (error) => (error instanceof Error ? error.name + ": " + error.message : String(error));
let __solve;
try {
  const __module = { exports: {} };
  __solve = (function (exports, module) {
${code}
    if (typeof ${name} === "function") return ${name};
    if (typeof exports.${name} === "function") return exports.${name};
    const Class = typeof Solution === "function" ? Solution : exports.Solution;
    if (typeof Class === "function") {
      const solution = new Class();
      if (typeof solution.${name} === "function") return solution.${name}.bind(solution);
    }
  })(__module.exports, __module);
  if (!__solve) throw new Error("Keep a function named ${name}, so the tests can call it.");
  self.onmessage = (event) => {
    const { args } = event.data;
    __logs = [];
    try {
      const result = __solve(...args);
      postMessage({ type: "result", result, args, logs: __logs });
    } catch (error) {
      postMessage({ type: "error", message: __message(error), logs: __logs });
    }
  };
  postMessage({ type: "ready" });
} catch (error) {
  postMessage({ type: "load-error", message: __message(error) });
}
`;
}

function spawnWorker(source) {
  const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  try {
    return new Worker(url);
  } finally {
    // The browser keeps the script it is already fetching; the address isn't needed again.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

export function sameValue(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
  return a === b || Object.is(a, b);
}

// Runs a problem's tests in order. An endless loop stops the run at the time limit, and the tests after it are skipped.
// Resolves to one { test, status, actual, message, logs, elapsedMs } per test, or null when the signal aborts it.
export async function runTests({ source, problem, ts, spawn = spawnWorker, timeoutMs = TEST_TIMEOUT_MS, signal }) {
  const code = transpileFiles(ts, { [SOURCE_FILE]: source })[SOURCE_FILE];
  if (signal?.aborted) return null;
  const worker = spawn(buildTestSource(code, problem.name));
  let settle = () => {};
  worker.onmessage = (event) => settle(event.data);
  worker.onerror = (event) => {
    event.preventDefault?.();
    settle({ type: "load-error", message: event.message || "The code couldn't start." });
  };
  const abort = () => settle({ type: "aborted" });
  signal?.addEventListener("abort", abort);
  const reply = (message) =>
    new Promise((resolve) => {
      const timer = setTimeout(() => settle({ type: "timeout" }), timeoutMs);
      settle = (value) => {
        clearTimeout(timer);
        resolve(value);
      };
      if (message) worker.postMessage(message);
    });

  try {
    const started = await reply();
    if (started.type === "aborted") return null;
    if (started.type === "timeout") throw new Error("Your code didn't finish loading. Look for an endless loop outside the function.");
    if (started.type !== "ready") throw new Error(started.message);

    const results = [];
    let stopped = false;
    for (const test of problem.tests) {
      if (stopped) {
        results.push({ test, status: "skipped", logs: [] });
        continue;
      }
      const args = structuredClone(typeof test.args === "function" ? test.args() : test.args);
      const from = performance.now();
      const answer = await reply({ args });
      const elapsedMs = performance.now() - from;
      if (answer.type === "aborted") return null;
      if (answer.type === "timeout") {
        stopped = true;
        results.push({ test, status: "timeout", message: `Stopped after ${timeoutMs / 1000} seconds: an endless loop, or too slow for this input.`, logs: [], elapsedMs });
      } else if (answer.type !== "result") {
        results.push({ test, status: "error", message: answer.message, logs: answer.logs ?? [], elapsedMs });
      } else {
        const actual = problem.output ? problem.output(answer.result, answer.args) : answer.result;
        results.push({ test, status: sameValue(actual, test.expected) ? "pass" : "fail", actual, logs: answer.logs, elapsedMs });
      }
    }
    return results;
  } finally {
    signal?.removeEventListener("abort", abort);
    worker.terminate();
  }
}
