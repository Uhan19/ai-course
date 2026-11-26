import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkLine, clock, settle } from "../app/courses/harness/js/desktop-report.js";

const firesAtOnce = { setTimeout: (fn) => (fn(), 1), clearTimeout() {} };

describe("the desktop report helpers", () => {
  it("turns a call that never answers into a timeout message", async () => {
    assert.deepEqual(await settle(() => new Promise(() => {}), { timers: firesAtOnce }), { error: "no answer after 5 s" });
  });

  it("catches a call that throws before it returns a promise", async () => {
    assert.deepEqual(await settle(() => undefined.state(), { timeoutMs: 0 }), { error: "Cannot read properties of undefined (reading 'state')" });
  });

  it("writes the check time on a 24-hour clock", () => {
    const at = new Date(2026, 0, 2, 9, 5, 7);
    assert.equal(clock(at), "09:05:07");
    assert.equal(checkLine({ at, label: "unavailable", repeated: false }), "Checked at 09:05:07: unavailable.");
    assert.equal(checkLine({ at, label: "unavailable", repeated: true }), "Checked at 09:05:07: still unavailable.");
  });
});
