export function clock(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, "0")).join(":");
}

export function checkLine({ at, label, repeated }) {
  return `Checked at ${clock(at)}: ${repeated ? "still " : ""}${label}.`;
}
