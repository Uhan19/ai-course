import { renderReadingLesson } from "../../js/reading-lesson.js";
import { LESSONS } from "./lessons.js";

export default {
  id: "factory",
  title: "Build a software factory",
  summary:
    "A software factory is the system around many agent runs: requests go in, and checked, reviewed code changes come out. Agents do most of the steps, and people make the calls that need judgment. This first course teaches the basics, from turning a request into a task to running evals and reviewing the result, using what OpenAI and Anthropic have published about their own.",
  lessons: LESSONS.map((lesson) => ({ ...lesson, markdown: new URL(lesson.file, import.meta.url).href })),
  renderLesson: renderReadingLesson,
};
