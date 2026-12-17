import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LESSONS } from "../app/courses/factory/lessons.js";
import { LESSONS as HARNESS_LESSONS } from "../app/courses/harness/lessons.js";

const root = new URL("../app/courses/factory/", import.meta.url);
const texts = await Promise.all(LESSONS.map((lesson) => readFile(new URL(lesson.file, root), "utf8")));

test("factory lessons are numbered in order from 0", () => {
  assert.deepEqual(
    LESSONS.map((lesson) => lesson.id),
    LESSONS.map((_, index) => index),
  );
});

test("every factory lesson has cards with a question, an answer and at least one key concept", () => {
  for (const { id, flashcards } of LESSONS) {
    assert.ok(flashcards.length > 0, `lesson ${id}`);
    assert.ok(flashcards.some((card) => card.keyConcept), `lesson ${id}`);
    for (const card of flashcards) {
      assert.notEqual(card.front.trim(), "", `lesson ${id}`);
      assert.notEqual(card.back.trim(), "", `lesson ${id}`);
    }
  }
});

test("every factory lesson file starts with its lesson's title", () => {
  LESSONS.forEach((lesson, index) => assert.equal(texts[index].split("\n")[0], `# ${lesson.title}`));
});

test("links to harness lessons point at lessons that exist", () => {
  const harnessIds = new Set(HARNESS_LESSONS.map((lesson) => lesson.id));
  for (const text of texts) {
    for (const [, id] of text.matchAll(/\(#harness-(\d+)\)/g)) assert.ok(harnessIds.has(Number(id)), `#harness-${id}`);
  }
});
