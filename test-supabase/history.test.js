import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { accountProgressDoc, createRoundLog } from "../app/js/account-data.js";
import { markVisited, recordQuiz } from "../app/js/core/progress.js";

const SUPABASE_CLI = fileURLToPath(new URL("../node_modules/.bin/supabase", import.meta.url));

function localStack() {
  const status = JSON.parse(execFileSync(SUPABASE_CLI, ["status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  return { url: status.API_URL, key: status.PUBLISHABLE_KEY };
}

const stack = localStack();
const newClient = () => createClient(stack.url, stack.key, { auth: { persistSession: false, autoRefreshToken: false } });

async function learner(name) {
  const client = newClient();
  const credentials = { email: `${name}-${crypto.randomUUID()}@primer.test`, password: crypto.randomUUID() };
  const { data, error } = await client.auth.signUp(credentials);
  if (error) throw error;
  return { client, id: data.user.id, credentials };
}

async function anotherDevice(who) {
  const client = newClient();
  const { error } = await client.auth.signInWithPassword(who.credentials);
  if (error) throw error;
  return client;
}

function memoryStorage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: (key) => items.delete(key) };
}

const roundLog = (who) => createRoundLog({ client: who.client, userId: who.id, storage: memoryStorage(), events: null });

function snapshots(doc) {
  const seen = [];
  doc.onSnapshot((snap) => seen.push(snap.data()));
  return seen;
}

const until = async (check) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 20));
};

describe("learning history in the local Supabase stack", () => {
  let ada;
  let bea;

  before(async () => {
    [ada, bea] = await Promise.all([learner("ada"), learner("bea")]);
  });

  it("keeps rounds, and reads each lesson's completion from its first round", async () => {
    const log = roundLog(ada);
    await log.record({ courseId: "harness", lessonId: 2, score: 4, total: 6, finishedAt: Date.UTC(2026, 11, 17, 9) });
    await log.record({ courseId: "harness", lessonId: 2, score: 6, total: 6, finishedAt: Date.UTC(2026, 11, 17, 10) });
    await log.record({ courseId: "factory", lessonId: 0, score: 5, total: 8, finishedAt: Date.UTC(2026, 11, 17, 11) });
    const history = await log.load();
    assert.deepEqual(
      history.rounds.map((round) => [round.course_id, round.lesson_id, round.score, round.finished_at]),
      [
        ["factory", "0", 5, "2026-12-17T11:00:00+00:00"],
        ["harness", "2", 6, "2026-12-17T10:00:00+00:00"],
        ["harness", "2", 4, "2026-12-17T09:00:00+00:00"],
      ],
    );
    assert.deepEqual(
      history.completions.map((completion) => [completion.course_id, completion.lesson_id, completion.score, completion.completed_at]).sort(),
      [
        ["factory", "0", 5, "2026-12-17T11:00:00+00:00"],
        ["harness", "2", 4, "2026-12-17T09:00:00+00:00"],
      ],
    );
    assert.equal(history.unsent, 0);
  });

  it("saves a resent round once", async () => {
    const row = { id: crypto.randomUUID(), user_id: bea.id, course_id: "harness", lesson_id: "5", score: 1, total: 3, finished_at: new Date().toISOString() };
    for (let i = 0; i < 2; i++) {
      const { error } = await bea.client.from("flashcard_rounds").upsert([row], { onConflict: "id", ignoreDuplicates: true });
      assert.equal(error, null);
    }
    const { data } = await bea.client.from("flashcard_rounds").select("id").eq("id", row.id);
    assert.equal(data.length, 1);
  });

  it("shows each learner only their own rows", async () => {
    await accountProgressDoc(ada.client, ada.id).set(markVisited({ version: 1, lessons: {} }, "harness-1", 1));
    for (const table of ["progress", "flashcard_rounds", "lesson_completions"]) {
      const { data, error } = await bea.client.from(table).select("user_id");
      assert.equal(error, null);
      assert.ok(data.every((row) => row.user_id === bea.id), table);
      const anonymous = await newClient().from(table).select("user_id");
      assert.ok(anonymous.error || anonymous.data.length === 0, `${table} without sign-in`);
    }
  });

  it("refuses rows written in another learner's name", async () => {
    const round = { id: crypto.randomUUID(), user_id: ada.id, course_id: "harness", lesson_id: "1", score: 1, total: 1, finished_at: new Date().toISOString() };
    const forged = await bea.client.from("flashcard_rounds").insert(round);
    assert.equal(forged.error?.code, "42501");
    const stolen = await bea.client.from("progress").update({ data: { version: 1, lessons: {} }, revision: 99 }).eq("user_id", ada.id).select("user_id");
    assert.deepEqual(stolen.data, []);
    const anonymous = await newClient().from("flashcard_rounds").insert({ ...round, id: crypto.randomUUID() });
    assert.ok(anonymous.error);
    const own = await ada.client.from("progress").select("data").eq("user_id", ada.id).single();
    assert.deepEqual(Object.keys(own.data.data.lessons), ["harness-1"]);
  });

  it("refuses scores that can't be right", async () => {
    const { error } = await ada.client.from("flashcard_rounds").insert({ id: crypto.randomUUID(), user_id: ada.id, course_id: "harness", lesson_id: "1", score: 5, total: 4, finished_at: new Date().toISOString() });
    assert.equal(error?.code, "23514");
  });

  it("merges two devices that save at the same time instead of losing one", async () => {
    const cleo = await learner("cleo");
    const laptop = accountProgressDoc(cleo.client, cleo.id);
    const phone = accountProgressDoc(await anotherDevice(cleo), cleo.id);
    const laptopSeen = snapshots(laptop);
    const phoneSeen = snapshots(phone);
    await until(() => laptopSeen.length && phoneSeen.length);
    assert.equal(laptopSeen[0], null);

    const empty = { version: 1, lessons: {} };
    await Promise.all([
      laptop.set(recordQuiz(empty, "harness-0", { score: 3, total: 4, answers: [true, true, true, false] }, 100)),
      phone.set(markVisited(empty, "factory-2", 200)),
    ]);
    await phone.set(markVisited(phoneSeen.at(-1), "factory-3", 300));
    const { data } = await cleo.client.from("progress").select("data, revision").eq("user_id", cleo.id).single();
    assert.deepEqual(Object.keys(data.data.lessons).sort(), ["factory-2", "factory-3", "harness-0"]);
    assert.equal(data.data.lessons["harness-0"].completedAt, 100);
    assert.equal(data.revision, 3);
  });
});
