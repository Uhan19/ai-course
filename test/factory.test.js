import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Marked } from "marked";
import { createLessonMarkdown } from "../app/js/core/markdown.js";
import { LESSONS } from "../app/courses/factory/lessons.js";
import { LESSONS as HARNESS_LESSONS } from "../app/courses/harness/lessons.js";

const root = new URL("../app/courses/factory/", import.meta.url);
const texts = await Promise.all(LESSONS.map((lesson) => readFile(new URL(lesson.file, root), "utf8")));
const markdown = createLessonMarkdown(Marked);

function routeKeys(courseId, lessons) {
  return [`${courseId}-cards`, ...lessons.map((lesson) => `${courseId}-${lesson.id}`)];
}

function inAppLinks(text) {
  const hrefs = [];
  markdown.walkTokens(markdown.lexer(text), (token) => {
    if (token.type === "link" && token.href.startsWith("#")) hrefs.push(token.href);
  });
  return hrefs;
}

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

test("in-app links in factory lessons and cards point at routes that exist", () => {
  const routes = new Set([...routeKeys("factory", LESSONS), ...routeKeys("harness", HARNESS_LESSONS)]);
  const cardTexts = LESSONS.flatMap((lesson) => lesson.flashcards.flatMap((card) => [card.front, card.back]));
  const hrefs = [...texts, ...cardTexts].flatMap(inAppLinks);
  assert.ok(hrefs.length > 0);
  for (const href of hrefs) assert.ok(routes.has(href.slice(1)), href);
});

test("in-app link check finds links in every markdown form the app renders", () => {
  const sample = [
    '[titled](#harness-4 "Sandbox")',
    "| a |\n| --- |\n| [in a table](#factory-cards) |",
    "- [in a list](#factory-2)",
    "> [in a quote](#harness-5)",
    "[by reference][ref]\n\n[ref]: #factory-12",
  ].join("\n\n");
  assert.deepEqual(inAppLinks(sample), ["#harness-4", "#factory-cards", "#factory-2", "#harness-5", "#factory-12"]);
});
