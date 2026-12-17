import { finishedByCourse, lessonRef } from "./core/history.js";
import { h, plural } from "./ui.js";

const WHEN = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const SIGNED_OUT = "Sign in with Google to keep a history of the lessons you finish and your flashcard rounds, on this website and in the local app.";

const when = (iso) => h("time", { datetime: iso }, WHEN.format(new Date(iso)));
const lessonCell = (ref) => (ref.href ? h("a", { href: ref.href }, ref.lessonTitle) : ref.lessonTitle);

function table(headings, rows) {
  return h(
    "div",
    { class: "table-wrap" },
    h(
      "table",
      { class: "history-table" },
      h("thead", {}, h("tr", {}, headings.map((heading) => h("th", { scope: "col" }, heading)))),
      h("tbody", {}, rows),
    ),
  );
}

function finishedSection(courses, { completions, rounds }) {
  const groups = finishedByCourse(courses, completions, rounds);
  return h(
    "section",
    { class: "history-section", "aria-labelledby": "history-finished" },
    h("h2", { id: "history-finished" }, "Lessons finished"),
    groups.length > 0 && h("p", { class: "history-count" }, "A lesson's score is its first flashcard round's score. Each later round appears under Flashcard rounds."),
    groups.length === 0
      ? h("p", { class: "history-empty" }, "No lessons finished yet. You finish a lesson when you have marked all of its flashcards.")
      : groups.map((group) =>
          h(
            "div",
            { class: "history-course" },
            h("h3", {}, group.title),
            h("p", { class: "history-count" }, group.lessonCount ? `${group.lessons.length} of ${group.lessonCount} lessons finished` : plural(group.lessons.length, "lesson") + " finished"),
            table(
              ["Lesson", "Finished", "Score", "Rounds"],
              group.lessons.map((lesson) =>
                h(
                  "tr",
                  {},
                  h("td", { class: "lesson-cell" }, lessonCell(lesson)),
                  h("td", { class: "when" }, when(lesson.completedAt)),
                  h("td", { class: "num" }, `${lesson.score}/${lesson.total} cards`),
                  h("td", { class: "num" }, String(lesson.rounds)),
                ),
              ),
            ),
          ),
        ),
  );
}

function roundsSection(courses, { rounds }) {
  return h(
    "section",
    { class: "history-section", "aria-labelledby": "history-rounds" },
    h("h2", { id: "history-rounds" }, "Flashcard rounds"),
    rounds.length === 0
      ? h("p", { class: "history-empty" }, "No flashcard rounds yet. Each time you mark all of a lesson's flashcards, that round is saved here.")
      : [
          h("p", { class: "history-count" }, `${plural(rounds.length, "round")}, newest first.`),
          table(
            ["When", "Lesson", "Result"],
            rounds.map((round) => {
              const ref = lessonRef(courses, round.course_id, round.lesson_id);
              return h(
                "tr",
                {},
                h("td", { class: "when" }, when(round.finished_at)),
                h("td", { class: "lesson-cell" }, h("span", { class: "history-course-name" }, ref.courseTitle), lessonCell(ref)),
                h("td", { class: "num" }, `${round.score}/${round.total} cards`),
              );
            }),
          ),
        ],
  );
}

function unsentNote(unsent) {
  if (!unsent) return null;
  const verb = unsent === 1 ? "hasn't" : "haven't";
  return h("p", { class: "history-note", role: "status" }, `${plural(unsent, "flashcard round")} ${verb} reached your account yet. This browser keeps them and sends them when it can.`);
}

export function historyPage({ ctx, courses, signInButton }) {
  const lede = h("p", { class: "lede" });
  const body = h("div", { class: "history-body" });
  let shownFor = null;
  let disposed = false;
  ctx.onDispose(() => (disposed = true));

  const show = (text, ...content) => {
    lede.textContent = text;
    lede.hidden = !text;
    body.replaceChildren(...content);
  };
  const stillShowing = (key) => !disposed && shownFor === key;

  async function load(rounds, key) {
    body.replaceChildren(h("p", { class: "loading" }, "Loading your history…"));
    try {
      const data = await rounds.load();
      if (stillShowing(key)) body.replaceChildren(...[unsentNote(data.unsent), finishedSection(courses, data), roundsSection(courses, data)].filter(Boolean));
    } catch (error) {
      if (!stillShowing(key)) return;
      const retry = h("button", { type: "button", class: "btn btn-small" }, "Try again");
      retry.addEventListener("click", () => load(rounds, key));
      body.replaceChildren(h("p", { class: "load-error" }, `Your history couldn't be loaded: ${error.message}`), retry);
    }
  }

  ctx.watch((rt) => {
    const account = rt.account;
    const key = `${account?.status}:${account?.user?.id ?? ""}:${rt.rounds ? "ready" : ""}`;
    if (key === shownFor) return;
    shownFor = key;
    if (!account) show("History needs Google sign-in, which isn't set up for this copy of Primer.");
    else if (account.status === "unavailable") show(account.error);
    else if (account.status === "signed-out") show(SIGNED_OUT, signInButton(account));
    else if (account.status === "signed-in" && rt.rounds) {
      show(`The lessons you finished and every flashcard round, saved to your account (${account.user.email}).`);
      load(rt.rounds, key);
    } else show("", h("p", { class: "loading" }, "Checking your sign-in…"));
  });

  return h(
    "div",
    { class: "history-page" },
    h("a", { href: "#", class: "crumb" }, "← All courses"),
    h("h1", { tabindex: "-1" }, "Your history"),
    lede,
    body,
  );
}
