import { createPracticeStore } from "./js/practice-store.js";
import { renderAlgorithmLesson } from "./js/lesson-view.js";
import { LESSONS } from "./lessons.js";
import { PROBLEMS } from "./problems.js";

let store = null;

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export default {
  id: "algorithms",
  title: "Algorithms and data structures",
  summary:
    "Interview preparation, one technique at a time. Each lesson shows the variations of a technique, when and why to pick each one, where real software uses it, and the trick to remember in an interview. Step through the pictures, then write the TypeScript yourself and run it against tests.",
  lessons: LESSONS.map((lesson) => ({ ...lesson, markdown: new URL(lesson.file, import.meta.url).href })),
  renderLesson(lesson, ctx) {
    store ??= createPracticeStore(browserStorage());
    return renderAlgorithmLesson({ lesson, problems: PROBLEMS.filter((problem) => problem.lesson === lesson.id), store, ctx });
  },
};
