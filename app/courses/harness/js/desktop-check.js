const PROBE_TIMEOUT_MS = 5000;

const errorText = (error) => String(error?.message ?? error);

export function settle(call, { timeoutMs = PROBE_TIMEOUT_MS, timers = globalThis } = {}) {
  let pending;
  try {
    pending = Promise.resolve(call());
  } catch (error) {
    pending = Promise.reject(error);
  }
  const settled = pending.then(
    (value) => ({ value }),
    (error) => ({ error: errorText(error) }),
  );
  if (!timeoutMs) return settled;
  return new Promise((resolve) => {
    const timer = timers.setTimeout(() => resolve({ error: `no answer after ${timeoutMs / 1000} s` }), timeoutMs);
    settled.then((result) => {
      timers.clearTimeout(timer);
      resolve(result);
    });
  });
}

export function clock(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, "0")).join(":");
}

export function checkLine({ at, label, repeated }) {
  return `Checked at ${clock(at)}: ${repeated ? "still " : ""}${label}.`;
}
