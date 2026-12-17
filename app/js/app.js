import { createRuntime } from "./runtime.js";
import { COURSES } from "../courses/index.js";
import { createAccount, readAccountConfig } from "./account.js";
import { historyPage } from "./history.js";
import { h, trusted } from "./ui.js";
import { lessonFlashcards, progressKey, reviewPage } from "./flashcards.js";
import { scoreCards } from "./core/cards.js";
import { createLessonMarkdown, createReplyMarkdown, escapeHtml } from "./core/markdown.js";
import { lessonStatus, markVisited, nextLessonId, progressSummary } from "./core/progress.js";
import { drawAppIcon } from "./icon.js";

const APP_NAME = document.title;
const SAVE_COPY = {
  connecting: "Loading your progress…",
  saving: "Saving…",
  unsaved: "Progress isn't saved in this view",
  readonly: "Progress can't be saved in this view",
  unreachable: "Saved progress can't be reached yet",
  error: "Progress couldn't be saved",
};
const SAVED_COPY = { account: "Progress saved to your account", computer: "Progress saved on this computer", browser: "Progress saved in this browser" };
const KEPT_COPY = { account: "Your progress is saved privately to your account.", computer: "Your progress is saved on this computer.", browser: "Your progress is saved in this browser." };
const INTRO = "Short, hands-on courses you take at your own pace. Read a little, try it for real, and check yourself with flashcards.";
const SIGN_IN_INVITE = "Sign in with Google to keep a history of the lessons you finish and your flashcard rounds.";
const GOOGLE_MARK =
  '<svg class="google-mark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

const saveCopy = (progress) => (progress.mode === "saved" ? SAVED_COPY[progress.location] : SAVE_COPY[progress.mode] ?? "");

class PlainMarked {
  parse(text) {
    return `<pre class="plain-text">${escapeHtml(text)}</pre>`;
  }
  parseInline(text) {
    return escapeHtml(text);
  }
}

const Marked = globalThis.marked?.Marked ?? PlainMarked;
const markdown = createLessonMarkdown(Marked);
const replyMarkdown = createReplyMarkdown(Marked);
const accountConfig = readAccountConfig();
const runtime = createRuntime(window.claude, { account: accountConfig ? createAccount(accountConfig) : null });
const view = document.getElementById("view");
let current = null;
let iconSet = false;

const keysFor = (course) => course.lessons.map((lesson) => progressKey(course, lesson));

function makeCtx(course) {
  const disposers = [];
  return {
    runtime,
    markdown,
    replyMarkdown,
    watch(fn) {
      fn(runtime);
      disposers.push(runtime.subscribe(fn));
    },
    onDispose(fn) {
      disposers.push(fn);
    },
    dispose() {
      for (const fn of disposers.splice(0)) fn();
    },
    flashcards(lesson) {
      return lessonFlashcards({ course, lesson, ctx: this, markdown });
    },
    pager(lesson) {
      return pager(course, lesson);
    },
  };
}

function signInButton(account) {
  const button = h("button", { type: "button", class: "btn btn-small google-btn" }, trusted(GOOGLE_MARK), "Sign in with Google");
  button.addEventListener("click", () => {
    button.disabled = true;
    account.signIn().finally(() => (button.disabled = false));
  });
  return button;
}

function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash === "history") return { page: "history" };
  for (const course of COURSES) {
    if (hash === `${course.id}-cards`) return { course, page: "cards" };
    if (hash.startsWith(`${course.id}-`)) {
      const lesson = course.lessons.find((l) => `${course.id}-${l.id}` === hash);
      if (lesson) return { course, lesson, page: "lesson" };
    }
  }
  return { page: "home" };
}

function render() {
  current?.dispose();
  const target = route();
  current = makeCtx(target.course);
  document.body.dataset.page = target.page;
  if (target.page === "lesson") {
    view.replaceChildren(lessonView(target.course, target.lesson, current));
    runtime.progress.update((p) => markVisited(p, progressKey(target.course, target.lesson)));
  } else if (target.page === "cards") {
    view.replaceChildren(reviewPage({ course: target.course, ctx: current, markdown }));
  } else if (target.page === "history") {
    view.replaceChildren(historyPage({ ctx: current, courses: COURSES, signInButton }));
  } else {
    view.replaceChildren(homeView(current));
  }
  window.scrollTo(0, 0);
  requestAnimationFrame(() => view.querySelector("h1")?.focus({ preventScroll: true }));
}

function statusChip(progress, key) {
  const status = lessonStatus(progress, key);
  const quiz = progress.lessons[key]?.quiz;
  const scored = quiz && scoreCards(quiz.answers, quiz.total).complete;
  const text = status === "done" ? (scored ? `Done · ${quiz.score}/${quiz.total} cards` : "Done") : status === "started" ? "Started" : "Not started";
  return h("span", { class: `chip chip-${status}` }, text);
}

function courseSection(course, ctx) {
  const list = h("ol", { class: "lesson-list" });
  const progressText = h("p", { class: "course-progress-text" });
  const bar = h("span", { class: "bar-fill" });
  const resume = h("a", { class: "btn btn-primary" });
  ctx.watch((rt) => {
    const p = rt.progress.value;
    const keys = keysFor(course);
    const summary = progressSummary(p, keys);
    progressText.textContent = `${summary.done} of ${summary.total} lessons done`;
    bar.style.width = `${summary.percent}%`;
    const nextKey = nextLessonId(p, keys);
    const next = course.lessons.find((lesson) => progressKey(course, lesson) === nextKey);
    resume.hidden = !next;
    if (next) {
      resume.href = `#${course.id}-${next.id}`;
      resume.textContent = lessonStatus(p, nextKey) === "new" && summary.done === 0 ? `Start with lesson ${next.id}` : `Continue with lesson ${next.id}`;
    }
    list.replaceChildren(
      ...course.lessons.map((lesson) => {
        const key = progressKey(course, lesson);
        return h(
          "li",
          { class: "lesson-row" },
          h(
            "a",
            { href: `#${course.id}-${lesson.id}`, class: "lesson-link" },
            h("span", { class: "lesson-num", "aria-hidden": "true" }, String(lesson.id)),
            h(
              "span",
              { class: "lesson-text" },
              h("span", { class: "lesson-name" }, h("span", { class: "visually-hidden" }, `Lesson ${lesson.id}: `), lesson.title),
              h("span", { class: "lesson-blurb" }, lesson.summary),
            ),
            statusChip(p, key),
          ),
        );
      }),
    );
  });
  return h(
    "section",
    { class: "course", "aria-labelledby": `course-${course.id}` },
    h(
      "header",
      { class: "course-head" },
      h("p", { class: "eyebrow" }, `Course · ${course.lessons.length} lessons${course.comingNext?.length ? " so far" : ""}`),
      h("h2", { id: `course-${course.id}`, class: "course-title" }, course.title),
      h("p", { class: "course-summary" }, course.summary),
      h("div", { class: "course-progress" }, h("div", { class: "bar", role: "presentation" }, bar), progressText, resume),
    ),
    list,
    h(
      "div",
      { class: "course-foot" },
      h("a", { href: `#${course.id}-cards`, class: "btn btn-quiet" }, "Review the flashcards"),
      course.comingNext?.length
        ? h(
            "div",
            { class: "coming" },
            h("h3", {}, "Coming next"),
            h("ol", { start: String(course.firstComingNumber ?? 1) }, course.comingNext.map((item) => h("li", {}, item))),
          )
        : null,
    ),
  );
}

function homeView(ctx) {
  const lede = h("p", { class: "lede" });
  ctx.watch((rt) => {
    const invite = rt.account?.status === "signed-out" ? ` ${SIGN_IN_INVITE}` : "";
    lede.textContent = `${INTRO} ${KEPT_COPY[rt.progress.location]}${invite}`;
  });
  return h(
    "div",
    { class: "home" },
    h(
      "section",
      { class: "intro" },
      h("h1", { tabindex: "-1" }, APP_NAME),
      lede,
    ),
    COURSES.map((course) => courseSection(course, ctx)),
  );
}

function pager(course, lesson) {
  const index = course.lessons.indexOf(lesson);
  const previous = course.lessons[index - 1];
  const next = course.lessons[index + 1];
  return h(
    "nav",
    { class: "pager", "aria-label": "Lesson navigation" },
    previous ? h("a", { href: `#${course.id}-${previous.id}` }, `← ${previous.id}. ${previous.title}`) : h("span", {}),
    next ? h("a", { href: `#${course.id}-${next.id}` }, `${next.id}. ${next.title} →`) : h("a", { href: "#" }, "Back to all courses →"),
  );
}

function lessonView(course, lesson, ctx) {
  return h(
    "div",
    { class: "lesson-page" },
    h(
      "nav",
      { class: "crumbs", "aria-label": "Breadcrumb" },
      h("a", { href: "#" }, APP_NAME),
      h("span", { "aria-hidden": "true" }, "›"),
      h("span", {}, course.title),
      h("span", { "aria-hidden": "true" }, "›"),
      h(
        "select",
        {
          class: "lesson-jump",
          "aria-label": "Go to lesson",
          onchange: (event) => (location.hash = `${course.id}-${event.target.value}`),
        },
        course.lessons.map((l) => h("option", { value: String(l.id), selected: l === lesson }, `Lesson ${l.id}: ${l.title}`)),
      ),
    ),
    course.renderLesson(lesson, ctx),
  );
}

function accountControls(account) {
  if (account.status === "signed-out") return [signInButton(account)];
  if (account.status !== "signed-in") return [];
  const signOut = h("button", { type: "button", class: "btn btn-small btn-quiet" }, "Sign out");
  signOut.addEventListener("click", () => {
    signOut.disabled = true;
    account.signOut();
  });
  return [
    h("a", { href: "#history", class: "account-link" }, "History"),
    h("span", { class: "account-name", title: account.user.email }, account.user.name || account.user.email),
    signOut,
  ];
}

function wireAccount() {
  const account = runtime.account;
  if (!account) return;
  const controls = document.getElementById("account");
  const note = document.getElementById("account-note");
  const noteText = note.querySelector("span");
  note.querySelector("button").addEventListener("click", () => account.dismissError());
  let shown = "";
  let owner;
  account.subscribe(() => {
    const state = `${account.status}:${account.user?.id ?? ""}:${account.user?.name ?? ""}`;
    if (state !== shown) {
      shown = state;
      controls.replaceChildren(...accountControls(account));
      controls.hidden = controls.childElementCount === 0;
    }
    noteText.textContent = account.error;
    note.hidden = !account.error;
  });
  runtime.subscribe(() => {
    if (account.status === "loading") return;
    const signedInAs = account.status === "signed-in" ? account.user.id : null;
    const switched = owner !== undefined && signedInAs !== owner;
    owner = signedInAs;
    if (switched) render();
  });
}

function wireTopBar() {
  document.getElementById("brand-name").textContent = APP_NAME;
  document.getElementById("brand-mark").textContent = APP_NAME.charAt(0).toUpperCase();
  const saveState = document.getElementById("save-state");
  const install = document.getElementById("install");
  install.addEventListener("click", async () => {
    install.disabled = true;
    const outcome = await runtime.install();
    install.disabled = false;
    if (outcome === "installed") install.hidden = true;
  });
  const update = (rt) => {
    saveState.textContent = saveCopy(rt.progress);
    saveState.dataset.mode = rt.progress.mode;
    install.hidden = rt.installState !== "available";
    if (!iconSet && rt.desktop?.app?.dock) {
      iconSet = true;
      rt.desktop.app.dock.setIcon(drawAppIcon(APP_NAME)).catch(() => {});
    }
  };
  update(runtime);
  runtime.subscribe(update);
}

window.addEventListener("hashchange", render);
wireTopBar();
wireAccount();
render();
runtime.boot();
