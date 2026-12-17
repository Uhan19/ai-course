import { h, trusted } from "./ui.js";

export function renderReadingLesson(lesson, ctx) {
  const article = h("article", { class: "prose lesson-text" }, h("p", { class: "loading" }, "Loading the lesson…"));
  fetch(lesson.markdown)
    .then((response) => {
      if (!response.ok) throw new Error(`Couldn't load the lesson (${response.status}).`);
      return response.text();
    })
    .then((markdown) => {
      article.replaceChildren(trusted(ctx.markdown.parse(markdown, { async: false })));
      article.querySelector("h1")?.setAttribute("tabindex", "-1");
    })
    .catch((error) => article.replaceChildren(h("p", { class: "load-error" }, `${error.message} Reload the page to try again.`)));

  return h(
    "div",
    { class: "reading-only" },
    h("section", { class: "lesson-pane" }, h("div", { class: "lesson-scroll" }, article, ctx.flashcards(lesson), ctx.pager(lesson))),
  );
}
