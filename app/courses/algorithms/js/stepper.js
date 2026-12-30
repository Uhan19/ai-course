import { h } from "../../../js/ui.js";

function rowView({ label, cells, pointers, good, faded }) {
  const names = (index) => Object.keys(pointers).filter((name) => pointers[name] === index);
  return h(
    "div",
    { class: "stepper-row" },
    h("p", { class: "stepper-label" }, label),
    h(
      "div",
      { class: "stepper-cells" },
      cells.length === 0 && h("span", { class: "stepper-empty" }, "empty"),
      cells.map((value, index) =>
        h(
          "div",
          { class: "stepper-slot" },
          h("span", { class: "stepper-index" }, String(index)),
          h("span", { class: `stepper-cell${good.includes(index) ? " is-good" : ""}${faded.includes(index) ? " is-faded" : ""}${names(index).length ? " is-current" : ""}` }, String(value)),
          names(index).map((name) => h("span", { class: "stepper-pointer" }, `↑ ${name}`)),
        ),
      ),
    ),
  );
}

export function renderStepper({ title, frames }) {
  let at = 0;
  const stage = h("div", { class: "stepper-stage" });
  const count = h("span", { class: "stepper-count" });
  const note = h("p", { class: "stepper-note", "aria-live": "polite" });
  const button = (text, to) => {
    const el = h("button", { type: "button", class: "btn btn-small" }, text);
    el.addEventListener("click", () => {
      at = Math.min(Math.max(to(), 0), frames.length - 1);
      show();
    });
    return el;
  };
  const restart = button("Start over", () => 0);
  const previous = button("Previous", () => at - 1);
  const next = button("Next", () => at + 1);
  next.classList.add("btn-primary");
  const show = () => {
    stage.replaceChildren(...frames[at].rows.map(rowView));
    note.textContent = frames[at].note;
    count.textContent = `Step ${at + 1} of ${frames.length}`;
    restart.disabled = previous.disabled = at === 0;
    next.disabled = at === frames.length - 1;
  };
  show();
  return h(
    "figure",
    { class: "stepper", "aria-label": `Step-through: ${title}` },
    h("figcaption", { class: "stepper-head" }, h("span", { class: "stepper-title" }, title), count),
    stage,
    note,
    h("div", { class: "stepper-controls" }, previous, next, restart),
  );
}

// Lesson text names a step-through in a `steps` code block; each one becomes the widget.
export function mountSteppers(root, steps) {
  for (const code of root.querySelectorAll("pre > code.language-steps")) {
    const step = steps[code.textContent.trim()];
    if (step) code.parentElement.replaceWith(renderStepper(step));
  }
}
