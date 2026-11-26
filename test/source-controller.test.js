import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createSourceController } from "../app/courses/harness/js/source-controller.js";

const flush = () => new Promise((r) => setImmediate(r));
const ollamaReply = (body) => ({ stdout: `${body}\n__PRIMER_HTTP_STATUS__200`, stderr: "", code: 0 });

function installedApp(exec) {
  return {
    desktopChecked: true,
    installState: "installed",
    live: "ready",
    desktop: {
      childProcess: { exec },
      permissions: { state: async () => "granted" },
      os: { platform: async () => "darwin" },
    },
    subscribe: () => () => {},
  };
}

describe("choosing the model source", () => {
  it("keeps the local model while it checks again", async () => {
    let held = null;
    const exec = async (command) => {
      if (held) await held;
      if (command.includes("/api/version")) return ollamaReply('{"version":"0.40.16"}');
      if (command.includes("/api/tags")) return ollamaReply('{"models":[{"name":"qwen3.5:9b"}]}');
      return { stdout: "", stderr: "", code: 1 };
    };
    const sources = createSourceController({ runtime: installedApp(exec), getModel: () => "qwen3.5:9b" });
    await flush();
    assert.equal(sources.source, "local");

    let release;
    held = new Promise((r) => (release = r));
    const again = sources.refresh();
    await flush();
    assert.equal(sources.busy, true);
    assert.equal(sources.source, "local");

    release();
    await again;
    assert.equal(sources.busy, false);
    assert.equal(sources.source, "local");
  });

  it("names a newly configured model but lets its first request reach Ollama", async () => {
    const commands = [];
    const exec = async (command) => {
      commands.push(command);
      if (command.includes("/api/version")) return ollamaReply('{"version":"0.40.16"}');
      if (command.includes("/api/tags")) return ollamaReply('{"models":[{"name":"qwen3.5:9b"}]}');
      return { stdout: "", stderr: "", code: 1 };
    };
    let model = "qwen3.5:9b";
    const sources = createSourceController({ runtime: installedApp(exec), getModel: () => model });
    await flush();
    const probes = commands.length;
    let redraws = 0;
    sources.subscribe(() => (redraws += 1));

    model = "no-such-model";
    sources.modelChanged();
    await flush();
    assert.equal(sources.model, "no-such-model");
    assert.equal(sources.source, "local");
    assert.equal(commands.length, probes);
    assert.ok(redraws > 0);
  });

  it("checks again when the learner fixes a model that was missing", async () => {
    const exec = async (command) => {
      if (command.includes("/api/version")) return ollamaReply('{"version":"0.40.16"}');
      if (command.includes("/api/tags")) return ollamaReply('{"models":[{"name":"qwen3.5:9b"}]}');
      return { stdout: "", stderr: "", code: 1 };
    };
    let model = "no-such-model";
    const sources = createSourceController({ runtime: installedApp(exec), getModel: () => model });
    await flush();
    assert.equal(sources.localIsReady, false);
    assert.equal(sources.steps[0].command, "ollama pull no-such-model");

    model = "qwen3.5:9b";
    sources.modelChanged();
    await flush();
    assert.equal(sources.localIsReady, true);
    assert.equal(sources.source, "local");
  });
});

function appReporting({ fullAccess, request = async () => ({ "full-access": fullAccess }), info = async () => ({}) }) {
  const calls = [];
  const desktop = {
    install: { state: async () => "installed" },
    childProcess: { exec: async () => ({ stdout: "", stderr: "", code: 1 }) },
    permissions: {
      state: async (name) => (name ? fullAccess() : { "full-access": fullAccess() }),
      request: (names) => {
        calls.push(["request", names]);
        return request(names);
      },
    },
    os: {
      platform: async () => "darwin",
      info: () => {
        calls.push(["os.info"]);
        return info();
      },
    },
    window: { getOptions: async () => ({ options: {}, applied: {} }) },
  };
  const runtime = { desktopChecked: true, installState: "installed", live: "ready", desktop, subscribe: () => () => {} };
  return { runtime, calls };
}

const report = (sources) => Object.fromEntries(sources.report);
const ticking = () => {
  let second = 0;
  return () => new Date(2026, 0, 2, 14, 5, second++);
};

describe("the desktop permission check", () => {
  it("reports what the desktop app answered when full access is unavailable", async () => {
    const { runtime } = appReporting({ fullAccess: () => "unavailable", info: async () => Promise.reject(new Error("EPERM: refused in this window")) });
    const sources = createSourceController({ runtime, getModel: () => "qwen3.5:9b", now: ticking() });
    await flush();
    await flush();

    assert.equal(sources.local, "unavailable");
    assert.equal(sources.check.label, "unavailable");
    assert.equal(sources.check.repeated, false);
    const lines = report(sources);
    assert.equal(lines['permissions.state("full-access")'], "unavailable");
    assert.equal(lines["permissions.state()"], "full-access unavailable");
    assert.equal(lines["os.info() test call"], "failed: EPERM: refused in this window");
    assert.equal(lines["window.getOptions()"], "answered");
    assert.equal(lines['permissions.request(["full-access"])'], "not asked since this window opened");
    assert.match(lines["Desktop modules"], /^install, permissions, window, childProcess, os; missing Menu/);
    assert.equal(lines["install.state()"], "installed");
  });

  it("says the state is unchanged when Check again finds it still unavailable", async () => {
    const { runtime } = appReporting({ fullAccess: () => "unavailable" });
    const sources = createSourceController({ runtime, getModel: () => "qwen3.5:9b", now: ticking() });
    await flush();
    const first = sources.check;

    await sources.refresh();
    assert.equal(sources.busy, false);
    assert.equal(sources.check.repeated, true);
    assert.ok(sources.check.at > first.at);
  });

  it("shows a rejected state read instead of hiding it", async () => {
    const { runtime } = appReporting({
      fullAccess: () => {
        throw new Error("EINVAL: unknown permission");
      },
    });
    const sources = createSourceController({ runtime, getModel: () => "qwen3.5:9b" });
    await flush();
    await flush();

    assert.equal(sources.local, "unavailable");
    assert.equal(report(sources)['permissions.state("full-access")'], "failed: EINVAL: unknown permission");
  });

  it("asks the desktop app from the click itself, then checks again", async () => {
    let state = "unavailable";
    const { runtime, calls } = appReporting({ fullAccess: () => state, request: async () => ({ "full-access": state }) });
    const sources = createSourceController({ runtime, getModel: () => "qwen3.5:9b", now: ticking() });
    await flush();

    const asked = sources.requestAccess();
    assert.deepEqual(calls.at(-1), ["request", ["full-access"]]);
    assert.equal(sources.asking, true);
    await asked;

    assert.equal(sources.asking, false);
    assert.equal(report(sources)['permissions.request(["full-access"])'], "14:05:01, full-access unavailable");
  });

  it("never makes the test call while the desktop app would ask for access", async () => {
    const { runtime, calls } = appReporting({ fullAccess: () => "prompt" });
    const sources = createSourceController({ runtime, getModel: () => "qwen3.5:9b" });
    await flush();
    await flush();

    assert.equal(sources.local, "needs-permission");
    assert.equal(report(sources)["os.info() test call"], "skipped, because it would ask for access");
    assert.equal(calls.length, 0);
  });
});
