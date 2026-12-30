import { h, trusted } from "../../../js/ui.js";
import { STEPS } from "../steps.js";
import { renderPractice } from "./practice.js";
import { mountSteppers } from "./stepper.js";

export function renderAlgorithmLesson({ lesson, problems, store, ctx }) {
  const article = h("article", { class: "prose lesson-text" }, h("p", { class: "loading" }, "Loading the lesson…"));
  fetch(lesson.markdown)
    .then((response) => {
      if (!response.ok) throw new Error(`Couldn't load the lesson (${response.status}).`);
      return response.text();
    })
    .then((text) => {
      article.replaceChildren(trusted(ctx.markdown.parse(text, { async: false })));
      mountSteppers(article, STEPS);
      article.querySelector("h1")?.setAttribute("tabindex", "-1");
    })
    .catch((error) => article.replaceChildren(h("p", { class: "load-error" }, `${error.message} Reload the page to try again.`)));

  const jump = h("button", { type: "button", class: "btn btn-small practice-jump" }, "Jump to practice ↓");
  const practice = renderPractice({ lesson, problems, store, ctx });
  jump.addEventListener("click", () => practice.scrollIntoView({ behavior: "smooth", block: "start" }));

  return h(
    "div",
    { class: "harness-layout" },
    h("section", { class: "lesson-pane" }, h("div", { class: "lesson-scroll" }, jump, article, ctx.flashcards(lesson), ctx.pager(lesson))),
    practice,
  );
}
