import { h, trusted } from "../../../js/ui.js";
import { loadTypeScript } from "../../harness/js/session.js";
import { runTests } from "./runner.js";

const SAVE_DELAY_MS = 300;
const MAX_VALUE_LENGTH = 160;
const STATUS = { pass: "Passed", fail: "Failed", error: "Error", timeout: "Stopped", skipped: "Not run" };

export function showValue(value) {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

function callText(problem, test) {
  return test.label ?? `${problem.name}(${test.args.map(showValue).join(", ")})`;
}

function resultRow(problem, { test, status, actual, message, logs, elapsedMs }) {
  return h(
    "li",
    { class: `test-row test-${status}` },
    h("p", { class: "test-head" }, h("span", { class: "test-status" }, STATUS[status]), h("code", {}, callText(problem, test)), elapsedMs !== undefined && h("span", { class: "test-time" }, `${elapsedMs.toFixed(elapsedMs < 10 ? 1 : 0)} ms`)),
    status === "fail" && h("p", { class: "test-detail" }, "Expected ", h("code", {}, showValue(test.expected)), ", got ", h("code", {}, showValue(actual))),
    message && h("p", { class: "test-detail" }, message),
    logs.length > 0 && h("pre", { class: "test-logs", "aria-label": "console.log output" }, logs.join("\n")),
  );
}

export function renderPractice({ lesson, problems, store, ctx }) {
  const markdown = (text) => trusted(ctx.markdown.parse(text, { async: false }));
  let problem = problems.find((candidate) => !store.isSolved(candidate)) ?? problems[0];
  let run = null;
  let timer = null;

  const id = `practice-${lesson.id}`;
  const picker = h("select", { class: "lesson-jump", "aria-label": "Choose a problem" });
  const statement = h("div", { class: "prose practice-statement" });
  const editor = h("textarea", { id: `${id}-code`, class: "code-editor", spellcheck: "false", autocapitalize: "off", autocomplete: "off", "aria-label": "Your solution in TypeScript" });
  const runButton = h("button", { type: "button", class: "btn btn-primary" }, "Run tests");
  const reset = h("button", { type: "button", class: "btn btn-quiet" }, "Reset code");
  const summary = h("p", { class: "practice-summary", role: "status" });
  const results = h("ol", { class: "test-list" });
  const help = h("div", { class: "prose practice-help" });
  const body = h("div", { class: "panel-body practice-body" });

  const syncPicker = () =>
    picker.replaceChildren(
      ...problems.map((candidate, index) => h("option", { value: candidate.id, selected: candidate === problem }, `${index + 1}. ${candidate.title} (${candidate.difficulty})${store.isSolved(candidate) ? " ✓" : ""}`)),
    );
  const fit = () => (editor.rows = Math.min(Math.max(editor.value.split("\n").length + 1, 10), 30));
  const syncReset = () => (reset.disabled = editor.value === problem.starter);
  const save = () => {
    clearTimeout(timer);
    store.setCode(problem, editor.value);
  };
  const stop = () => {
    run?.abort();
    run = null;
    runButton.disabled = false;
  };
  const clearResults = () => {
    summary.textContent = "";
    summary.className = "practice-summary";
    results.replaceChildren();
  };

  const show = () => {
    stop();
    clearResults();
    syncPicker();
    statement.replaceChildren(
      markdown(problem.statement),
      problem.link ? h("p", {}, h("a", { href: problem.link.url, target: "_blank", rel: "noopener noreferrer" }, `LeetCode ${problem.link.number}`)) : "",
    );
    editor.value = store.code(problem);
    help.replaceChildren(
      h("details", {}, h("summary", {}, "Show the hint"), markdown(problem.hint)),
      h("details", {}, h("summary", {}, "Show the solution"), h("pre", {}, h("code", {}, problem.solution)), markdown(problem.explanation)),
    );
    fit();
    syncReset();
    body.scrollTop = 0;
  };

  const runNow = async () => {
    stop();
    save();
    clearResults();
    const mine = new AbortController();
    const tried = problem;
    run = mine;
    runButton.disabled = true;
    summary.textContent = "Running…";
    try {
      const ts = await loadTypeScript();
      const outcome = await runTests({ source: editor.value, problem: tried, ts, signal: mine.signal });
      if (!outcome || run !== mine) return;
      const passed = outcome.filter(({ status }) => status === "pass").length;
      const solved = passed === outcome.length;
      if (solved) {
        store.markSolved(tried);
        syncPicker();
      }
      summary.textContent = solved ? `All ${passed} tests passed.` : `${passed} of ${outcome.length} tests passed.`;
      summary.classList.add(solved ? "is-good" : "is-bad");
      results.replaceChildren(...outcome.map((result) => resultRow(tried, result)));
    } catch (error) {
      if (run !== mine) return;
      summary.textContent = String(error?.message ?? error);
      summary.classList.add("is-bad");
    } finally {
      if (run === mine) stop();
    }
  };

  picker.addEventListener("change", () => {
    save();
    problem = problems.find((candidate) => candidate.id === picker.value);
    show();
  });
  editor.addEventListener("input", () => {
    fit();
    syncReset();
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DELAY_MS);
  });
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      runNow();
    } else if (event.key === "Tab" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      editor.setRangeText("  ", editor.selectionStart, editor.selectionEnd, "end");
      editor.dispatchEvent(new Event("input"));
    }
  });
  runButton.addEventListener("click", runNow);
  reset.addEventListener("click", () => {
    editor.value = problem.starter;
    save();
    fit();
    syncReset();
    clearResults();
  });
  ctx.onDispose(() => {
    save();
    stop();
  });

  body.append(
    statement,
    editor,
    h("div", { class: "practice-actions" }, runButton, reset, h("span", { class: "panel-sub" }, "⌘ or Ctrl + Enter runs the tests. Types aren't checked.")),
    summary,
    results,
    help,
  );
  show();
  return h(
    "aside",
    { class: "work-pane practice-pane", id: "practice", "aria-label": "Practice" },
    h("section", { class: "panel" }, h("div", { class: "panel-head" }, h("h2", {}, "Practice"), picker), body),
  );
}
