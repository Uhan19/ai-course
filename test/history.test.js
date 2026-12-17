import { test } from "node:test";
import assert from "node:assert/strict";
import { finishedByCourse, lessonRef } from "../app/js/core/history.js";

const courses = [
  { id: "harness", title: "Build an agent harness", lessons: [0, 1, 2, 10].map((id) => ({ id, title: `H${id}` })) },
  { id: "factory", title: "Build a software factory", lessons: [0, 1].map((id) => ({ id, title: `F${id}` })) },
];

const completion = (course_id, lesson_id, score = 1, total = 2) => ({ course_id, lesson_id, completed_at: "2026-12-17T12:00:00Z", score, total });
const round = (course_id, lesson_id) => ({ course_id, lesson_id, score: 1, total: 2, finished_at: "2026-12-17T12:00:00Z" });

test("finished lessons follow the course and lesson order, with their round counts", () => {
  const groups = finishedByCourse(
    courses,
    [completion("factory", "1"), completion("harness", "10", 7, 8), completion("harness", "2")],
    [round("harness", "10"), round("harness", "10"), round("harness", "2"), round("factory", "1")],
  );
  assert.deepEqual(
    groups.map((group) => [group.courseId, group.lessonCount, group.lessons.map((lesson) => [lesson.lessonTitle, lesson.rounds, lesson.href])]),
    [
      ["harness", 4, [["Lesson 2: H2", 1, "#harness-2"], ["Lesson 10: H10", 2, "#harness-10"]]],
      ["factory", 2, [["Lesson 1: F1", 1, "#factory-1"]]],
    ],
  );
  assert.equal(groups[0].lessons[1].score, 7);
});

test("history from a course or lesson that no longer exists still shows, last and unlinked", () => {
  const groups = finishedByCourse(courses, [completion("retired", "4"), completion("harness", "99"), completion("harness", "0")], []);
  assert.deepEqual(
    groups.map((group) => [group.title, group.lessonCount, group.lessons.map((lesson) => [lesson.lessonTitle, lesson.href])]),
    [
      ["Build an agent harness", 4, [["Lesson 0: H0", "#harness-0"], ["Lesson 99", null]]],
      ["retired", null, [["Lesson 4", null]]],
    ],
  );
  assert.deepEqual(lessonRef(courses, "factory", "0"), { courseTitle: "Build a software factory", lessonTitle: "Lesson 0: F0", href: "#factory-0", order: 0 });
});
