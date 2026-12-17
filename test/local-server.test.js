import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dockerArgs } from "../app/courses/harness/js/sandbox.js";
import { createCommandGate } from "../server/commands.mjs";
import { createLocalServer } from "../server/local.mjs";
import { createDocStore, progressFile } from "../server/progress-file.mjs";

const PROGRESS_DOC = "data/users/local/progress";

let home;
let workspace;
let trashed;
let server;

async function start() {
  const next = createLocalServer({
    home,
    docs: createDocStore(progressFile(home)),
    trash: async (path) => {
      trashed.push(path);
      await rm(path, { recursive: true, force: true });
    },
    reveal: async () => {},
  });
  next.listen(0, "127.0.0.1");
  await once(next, "listening");
  return next;
}

function send(path, { method = "POST", body, origin = "own", host = "own" } = {}) {
  const port = server.address().port;
  const headers = { host: host === "own" ? `127.0.0.1:${port}` : host, "content-type": "application/json" };
  if (origin) headers.origin = origin === "own" ? `http://127.0.0.1:${port}` : origin;
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on("error", reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

async function call(path, body, options) {
  const reply = await send(path, { body, ...options });
  return { status: reply.status, ...JSON.parse(reply.text) };
}

const fs = (op, path, extra = {}, options = {}) => call("/api/fs", { op, path, ...extra }, options);

before(async () => {
  home = await mkdtemp(join(tmpdir(), "primer-local-"));
  workspace = join(home, "harness-course-workspace");
  trashed = [];
  await writeFile(join(home, "secret.txt"), "not for the page\n");
  server = await start();
});

after(async () => {
  server.close();
  await rm(home, { recursive: true, force: true });
});

describe("the local server", () => {
  it("serves the page with the local runtime and no scripted Claude", async () => {
    const page = await send("/", { method: "GET", origin: null });
    assert.equal(page.status, 200);
    assert.match(page.text, /<script type="application\/json" id="primer-host">\{"home":"[^"]+","platform":"[a-z0-9]+","supabase":null\}<\/script>/);
    assert.match(page.text, /^<!doctype html><html lang="en"><head>/);
    assert.ok(page.text.includes(`"home":${JSON.stringify(home)}`));
    assert.ok(page.text.includes('<script type="module" src="/host/local-claude.js"></script>'));
    assert.ok(!page.text.includes("fake-claude"));
    assert.equal(page.headers["x-frame-options"], "DENY");
  });

  it("serves the privacy and terms pages the homepage links to", async () => {
    for (const [path, heading] of [["/privacy", "Privacy policy"], ["/terms", "Terms of service"]]) {
      const page = await send(path, { method: "GET", origin: null });
      assert.equal(page.status, 200);
      assert.match(page.headers["content-type"], /^text\/html/);
      assert.ok(page.text.includes(`<h1>${heading}</h1>`));
    }
  });

  it("answers only at its own address", async () => {
    const page = await send("/", { method: "GET", origin: null, host: "attacker.example:80" });
    assert.equal(page.status, 403);
  });

  it("refuses calls from other sites and from requests without an origin", async () => {
    for (const origin of ["http://attacker.example", "null", `http://127.0.0.1:1`, null]) {
      const reply = await fs("exists", workspace, {}, { origin });
      assert.equal(reply.status, 403, String(origin));
      assert.match(reply.error, /^EPERM: only this server's own page/);
    }
    const reply = await call("/api/db", { op: "get", path: PROGRESS_DOC }, { origin: "http://attacker.example" });
    assert.equal(reply.status, 403);
  });

  it("takes calls only as POST", async () => {
    const reply = await send("/api/fs", { method: "GET" });
    assert.equal(reply.status, 405);
  });

  it("runs only the course's fixed commands", async () => {
    const shell = await call("/api/exec", { command: "echo hi" });
    assert.equal(shell.status, 403);
    const program = await call("/api/spawn", { file: "/bin/sh", args: ["-c", "echo hi"] });
    assert.equal(program.status, 403);
  });

  it("keeps file access inside the course workspace", async () => {
    assert.equal((await fs("exists", workspace)).value, false);
    await fs("mkdir", workspace, { options: { recursive: true } });
    await fs("writeFile", `${workspace}/notes.txt`, { data: "hello\n" });
    assert.equal((await fs("readFile", `${workspace}/notes.txt`)).value, "hello\n");
    assert.equal((await fs("lstat", `${workspace}/notes.txt`)).value.isFile, true);

    for (const path of [join(home, "secret.txt"), `${workspace}/../secret.txt`, "~/secret.txt", home, "/etc/hosts"]) {
      const reply = await fs("readFile", path);
      assert.match(reply.error, /^EPERM/, path);
    }
    assert.match((await fs("writeFile", join(home, "secret.txt"), { data: "changed" })).error, /^EPERM/);
    assert.equal(await readFile(join(home, "secret.txt"), "utf8"), "not for the page\n");
  });

  it("never follows a link out of the workspace", async () => {
    await symlink(join(home, "secret.txt"), join(workspace, "link.txt"));
    await symlink(home, join(workspace, "outside"));
    assert.equal((await fs("lstat", `${workspace}/link.txt`)).value.isSymbolicLink, true);
    assert.match((await fs("readFile", `${workspace}/link.txt`)).error, /^ELOOP|^EMLINK/);
    assert.match((await fs("writeFile", `${workspace}/link.txt`, { data: "changed" })).error, /^ELOOP|^EMLINK/);
    assert.match((await fs("readFile", `${workspace}/outside/secret.txt`)).error, /^EPERM: that path leads out/);
    assert.match((await fs("writeFile", `${workspace}/outside/new.txt`, { data: "x" })).error, /^EPERM: that path leads out/);
    assert.equal(await readFile(join(home, "secret.txt"), "utf8"), "not for the page\n");
  });

  it("moves only the workspace itself to the Trash and opens only that folder", async () => {
    assert.match((await call("/api/shell", { op: "trashItem", path: join(home, "secret.txt") })).error, /^EPERM/);
    assert.match((await call("/api/shell", { op: "openPath", path: home })).error, /^EPERM/);
    assert.equal((await call("/api/shell", { op: "trashItem", path: workspace })).status, 200);
    assert.deepEqual(trashed, [workspace]);
  });

  it("refuses a workspace that is a link", async () => {
    const elsewhere = join(home, "elsewhere");
    await mkdir(elsewhere);
    await symlink(elsewhere, workspace);
    assert.match((await fs("writeFile", `${workspace}/notes.txt`, { data: "x" })).error, /^EPERM: ~\/harness-course-workspace isn't a folder/);
    await rm(workspace);
  });

  it("keeps saved progress across restarts", async () => {
    const progress = { version: 1, lessons: { "harness-1": { visitedAt: 1, completedAt: 2 } } };
    assert.deepEqual((await call("/api/db", { op: "get", path: PROGRESS_DOC })).value, { exists: false });
    assert.equal((await call("/api/db", { op: "set", path: PROGRESS_DOC, data: progress })).status, 200);
    server.close();
    server = await start();
    assert.deepEqual((await call("/api/db", { op: "get", path: PROGRESS_DOC })).value, { exists: true, data: progress });
    const saved = JSON.parse(await readFile(progressFile(home), "utf8"));
    assert.deepEqual(saved.docs[PROGRESS_DOC], progress);
  });

  it("refuses odd progress paths", async () => {
    for (const path of ["../progress", "__proto__", "data/users/local/progress/", "", 7]) {
      const reply = await call("/api/db", { op: "set", path, data: {} });
      assert.match(reply.error, /^EINVAL/, String(path));
    }
  });

  it("serves no file outside the app", async () => {
    for (const path of ["/%2e%2e%2fpackage.json", "/host/%2e%2e%2fhttp.mjs", "/dev/serve.mjs"]) {
      assert.equal((await send(path, { method: "GET", origin: null })).status, 404, path);
    }
  });
});

const FAKE_DOCKER = (log) => `#!/bin/sh
echo "$*" >> "${log}"
[ "$1" = kill ] && exit 0
for last; do :; done
case "$last" in
  flood) yes | head -c 20000000; exit 7 ;;
  vanish) kill -9 $$ ;;
esac
`;

describe("a sandbox run through the server", () => {
  let docker;
  let log;
  let gate;
  let savedPath;

  before(async () => {
    const bin = join(home, "fake-bin");
    await mkdir(bin);
    docker = join(bin, "docker");
    log = join(home, "docker-calls.log");
    await writeFile(docker, FAKE_DOCKER(log), { mode: 0o755 });
    savedPath = process.env.PATH;
    process.env.PATH = `${bin}:${savedPath}`;
    gate = createCommandGate({ workspace });
  });

  after(() => {
    process.env.PATH = savedPath;
  });

  const calls = async () => (await readFile(log, "utf8")).trim().split("\n");

  it("keeps the start of endless output and lets the command finish on its own", async () => {
    const result = await gate.spawn({ file: docker, args: dockerArgs("harness-sandbox-0123abcd", workspace, ["flood"]) });
    assert.equal(result.code, 7);
    assert.ok(result.stdout.startsWith("y\ny\ny\n"));
    assert.ok(result.stdout.length < 20_000_000);
    assert.ok(!(await calls()).some((line) => line.startsWith("kill")));
  });

  it("stops the container when the docker client ends without an exit code", async () => {
    const result = await gate.spawn({ file: docker, args: dockerArgs("harness-sandbox-89abcdef", workspace, ["vanish"]) });
    assert.equal(result.code, null);
    assert.equal((await calls()).at(-1), "kill harness-sandbox-89abcdef");
  });
});

describe("the progress file", () => {
  it("leaves a file it can't read as it is and reports why", async () => {
    const file = join(home, "broken", "progress.json");
    await mkdir(join(home, "broken"));
    await writeFile(file, "not json");
    const docs = createDocStore(file);
    await assert.rejects(docs.get(PROGRESS_DOC), /^Error: EIO: .* isn't saved progress/);
    await assert.rejects(docs.set(PROGRESS_DOC, { version: 1, lessons: {} }), /EIO/);
    assert.equal(await readFile(file, "utf8"), "not json");
  });

  it("lives in Application Support on macOS", () => {
    assert.equal(progressFile("/Users/sam", "darwin"), "/Users/sam/Library/Application Support/Primer/progress.json");
    assert.equal(progressFile("/home/sam", "linux"), "/home/sam/.local/share/primer/progress.json");
  });
});
