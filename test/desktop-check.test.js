import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkLine, clock } from "../app/courses/harness/js/desktop-check.js";

describe("the desktop check helpers", () => {
  it("writes the check time on a 24-hour clock", () => {
    const at = new Date(2026, 0, 2, 9, 5, 7);
    assert.equal(clock(at), "09:05:07");
    assert.equal(checkLine({ at, label: "unavailable", repeated: false }), "Checked at 09:05:07: unavailable.");
    assert.equal(checkLine({ at, label: "unavailable", repeated: true }), "Checked at 09:05:07: still unavailable.");
  });
});
