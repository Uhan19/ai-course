import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Worker } from "node:worker_threads";
import { Marked } from "marked";
import ts from "typescript";
import { createLessonMarkdown } from "../app/js/core/markdown.js";
import { LESSONS } from "../app/courses/algorithms/lessons.js";
import { PROBLEMS } from "../app/courses/algorithms/problems.js";
import { STEPS } from "../app/courses/algorithms/steps.js";
import { createPracticeStore } from "../app/courses/algorithms/js/practice-store.js";
import { runTests, sameValue } from "../app/courses/algorithms/js/runner.js";

const root = new URL("../app/courses/algorithms/", import.meta.url);
const texts = await Promise.all(LESSONS.map((lesson) => readFile(new URL(lesson.file, root), "utf8")));
const markdown = createLessonMarkdown(Marked);
const problem = (id) => PROBLEMS.find((candidate) => candidate.id === id);

// The browser's Worker, on Node: the same source, with the page's message calls.
function spawn(source) {
  const worker = new Worker(
    `const { parentPort } = require("node:worker_threads");
     const self = {};
     const postMessage = (message) => parentPort.postMessage(message);
     parentPort.on("message", (data) => self.onmessage({ data }));
     ${source.replace('"use strict";', "")}`,
    { eval: true },
  );
  const adapter = { postMessage: (message) => worker.postMessage(message), terminate: () => worker.terminate() };
  worker.on("message", (data) => adapter.onmessage({ data }));
  worker.on("error", (error) => adapter.onerror({ message: error.message }));
  return adapter;
}

const run = (id, source, options = {}) => runTests({ source, problem: problem(id), ts, spawn, ...options });
const statuses = (results) => results.map(({ status }) => status);

test("algorithm lessons are numbered from 0, start with their title and have key concept cards", () => {
  LESSONS.forEach((lesson, index) => {
    assert.equal(lesson.id, index);
    assert.equal(texts[index].split("\n")[0], `# ${lesson.title}`);
    assert.ok(lesson.flashcards.some((card) => card.keyConcept));
    for (const card of lesson.flashcards) assert.ok(card.front.trim() && card.back.trim(), lesson.title);
  });
});

test("every lesson names step-throughs that exist, and every step-through is used", () => {
  const named = [];
  for (const text of texts)
    markdown.walkTokens(markdown.lexer(text), (token) => {
      if (token.type === "code" && token.lang === "steps") named.push(token.text.trim());
    });
  assert.deepEqual(named.toSorted(), Object.keys(STEPS).toSorted());
});

test("every step-through points inside its rows and ends on the right answer", () => {
  for (const [name, { frames }] of Object.entries(STEPS)) {
    assert.ok(frames.length > 1, name);
    for (const { rows, note } of frames) {
      assert.ok(note, name);
      for (const row of rows) for (const at of Object.values(row.pointers)) assert.ok(at >= 0 && at < row.cells.length, name);
    }
  }
  const last = (name) => STEPS[name].frames.at(-1).rows[0];
  const good = (name) => last(name).good.map((at) => last(name).cells[at]);
  assert.deepEqual(good("has-duplicate"), [8, 8]);
  assert.deepEqual(good("two-sum"), [2, 7]);
  assert.deepEqual(good("remove-duplicates"), [1, 2, 3]);
  assert.deepEqual(last("move-zeroes").cells, [3, 1, 12, 0, 0]);
  assert.deepEqual(good("cycle"), ["D"]);
  assert.deepEqual(good("find-missing"), [104]);
  assert.equal(last("container").label, "best so far 15");
});

test("every lesson has practice problems, with unique ids", () => {
  for (const lesson of LESSONS) assert.ok(PROBLEMS.some((candidate) => candidate.lesson === lesson.id), lesson.title);
  assert.equal(new Set(PROBLEMS.map(({ id }) => id)).size, PROBLEMS.length);
});

for (const { id, solution, starter } of PROBLEMS) {
  test(`${id}: the solution passes every test, and the starter doesn't`, async () => {
    for (const result of await run(id, solution)) assert.equal(result.status, "pass", JSON.stringify({ ...result, test: result.test.label ?? result.test }));
    assert.ok(statuses(await run(id, starter)).includes("fail"));
  });
}

test("a LeetCode class and an exported function both run", async () => {
  const method = problem("two-sum-sorted").solution.replace("function ", "");
  assert.ok(statuses(await run("two-sum-sorted", `class Solution {\n${method}}`)).every((status) => status === "pass"));
  assert.ok(statuses(await run("two-sum-sorted", `export ${problem("two-sum-sorted").solution}`)).every((status) => status === "pass"));
});

test("an endless loop is stopped and the later tests are skipped", async () => {
  const results = await run("move-zeroes", "function moveZeroes(nums) { while (true) {} }", { timeoutMs: 300 });
  assert.deepEqual(statuses(results), ["timeout", "skipped", "skipped", "skipped"]);
});

test("a brute force is too slow for the large Big-O test", async () => {
  const brute = "function containsDuplicate(nums) { for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] === nums[j]) return true; return false; }";
  assert.deepEqual(statuses(await run("contains-duplicate", brute)), ["pass", "pass", "pass", "pass", "timeout"]);
});

test("errors, logs and code that can't run are reported", async () => {
  const [first] = await run("has-cycle", 'function hasCycle(head) { console.log("at", { val: head.val }); return head.nope.val; }');
  assert.equal(first.status, "error");
  assert.match(first.message, /^TypeError/);
  assert.deepEqual(first.logs, ['at {"val":1}']);
  await assert.rejects(run("has-cycle", "function other() {}"), /Keep a function named hasCycle/);
  await assert.rejects(run("has-cycle", "function hasCycle( {"), /solution\.ts line 1/);
  await assert.rejects(run("has-cycle", "while (true) {}", { timeoutMs: 300 }), /didn't finish loading/);
});

test("aborting a run resolves to null", async () => {
  const controller = new AbortController();
  const running = run("move-zeroes", "function moveZeroes(nums) { while (true) {} }", { signal: controller.signal });
  setTimeout(() => controller.abort(), 100);
  assert.equal(await running, null);
});

test("values compare by content", () => {
  assert.ok(sameValue([1, [2, 3]], [1, [2, 3]]));
  assert.ok(sameValue(-0, 0));
  assert.ok(!sameValue([1, 2], [1]));
  assert.ok(!sameValue(undefined, []));
  assert.ok(!sameValue("1", 1));
});

test("the practice store keeps drafts and solved marks, and survives broken storage", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const [first] = PROBLEMS;
  const store = createPracticeStore(storage);
  store.setCode(first, "mine");
  store.markSolved(first);
  const reopened = createPracticeStore(storage);
  assert.equal(reopened.code(first), "mine");
  assert.ok(reopened.isSolved(first));
  reopened.setCode(first, first.starter);
  assert.ok(!createPracticeStore(storage).isEdited(first));
  assert.equal(createPracticeStore({ getItem: () => "not json", setItem: () => { throw new Error("full"); } }).code(first), first.starter);
  createPracticeStore(null).setCode(first, "x");
});
