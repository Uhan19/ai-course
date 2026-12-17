import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publicSupabaseConfig } from "../server/config.mjs";
import { buildSite } from "../site/build.mjs";

const jwt = (claims) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
const out = await mkdtemp(join(tmpdir(), "primer-site-"));
after(() => rm(out, { recursive: true, force: true }));

test("sign-in settings are both set or both left out", () => {
  assert.equal(publicSupabaseConfig({}), null);
  assert.deepEqual(publicSupabaseConfig({ SUPABASE_URL: " https://abcd.supabase.co/ ", SUPABASE_PUBLISHABLE_KEY: " sb_publishable_x " }), {
    url: "https://abcd.supabase.co",
    publishableKey: "sb_publishable_x",
  });
  assert.throws(() => publicSupabaseConfig({ SUPABASE_URL: "https://abcd.supabase.co" }), /both/);
  assert.throws(() => publicSupabaseConfig({ SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" }), /both/);
});

test("a secret key never reaches a page", () => {
  const url = "https://abcd.supabase.co";
  assert.throws(() => publicSupabaseConfig({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: "sb_secret_abc" }), /secret key/);
  assert.throws(() => publicSupabaseConfig({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: jwt({ role: "service_role" }) }), /secret key/);
  assert.equal(publicSupabaseConfig({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: jwt({ role: "anon" }) }).url, url);
});

test("the sign-in address is a plain https project address, or http only on this computer", () => {
  const key = "sb_publishable_x";
  assert.throws(() => publicSupabaseConfig({ SUPABASE_URL: "http://abcd.supabase.co", SUPABASE_PUBLISHABLE_KEY: key }), /https/);
  assert.throws(() => publicSupabaseConfig({ SUPABASE_URL: "https://abcd.supabase.co/rest/v1", SUPABASE_PUBLISHABLE_KEY: key }), /address alone/);
  assert.throws(() => publicSupabaseConfig({ SUPABASE_URL: "not a url", SUPABASE_PUBLISHABLE_KEY: key }), /isn't an address/);
  assert.equal(publicSupabaseConfig({ SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_PUBLISHABLE_KEY: key }).url, "http://127.0.0.1:54321");
});

test("the website build carries the app, its host script and the public sign-in settings", async () => {
  const env = { SUPABASE_URL: "https://abcd.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" };
  await buildSite({ out, env });
  const page = await readFile(join(out, "index.html"), "utf8");
  assert.match(page, /^<!doctype html><html lang="en"><head>/);
  assert.ok(page.includes('<script type="application/json" id="primer-host">{"supabase":{"url":"https://abcd.supabase.co","publishableKey":"sb_publishable_x"}}</script>'));
  assert.ok(page.includes('<script type="module" src="/host/site.js"></script>'));
  assert.ok(page.includes('<script type="module" src="js/app.js"></script>'));
  for (const file of ["host/site.js", "js/app.js", "js/account.js", "courses/index.js", "courses/harness/lessons/00-what-is-a-harness.md"]) {
    assert.ok((await stat(join(out, file))).isFile(), file);
  }
});

test("without sign-in settings the website still builds, with sign-in off", async () => {
  await buildSite({ out, env: {} });
  const page = await readFile(join(out, "index.html"), "utf8");
  assert.ok(page.includes('<script type="application/json" id="primer-host">{"supabase":null}</script>'));
});

test("the website build refuses a secret key", async () => {
  await assert.rejects(buildSite({ out, env: { SUPABASE_URL: "https://abcd.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_secret_abc" } }), /secret key/);
});

test("the website build has public privacy and terms pages that the homepage links to", async () => {
  await buildSite({ out, env: {} });
  const home = await readFile(join(out, "index.html"), "utf8");
  const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(vercel.cleanUrls, true, "Vercel serves privacy.html at /privacy only with cleanUrls");
  for (const [path, heading] of [["/privacy", "Privacy policy"], ["/terms", "Terms of service"]]) {
    assert.ok(home.includes(`<a href="${path}">${heading}</a>`), `the homepage links to ${path}`);
    const page = await readFile(join(out, `${path.slice(1)}.html`), "utf8");
    assert.match(page, /^<!doctype html><html lang="en"><head>/);
    assert.ok(page.includes(`<title>${heading} - Primer</title>`));
    assert.ok(page.includes(`<h1>${heading}</h1>`));
    assert.ok(page.includes('<a class="brand" href="/">'));
    assert.ok(page.includes('<a href="/privacy">Privacy policy</a><a href="/terms">Terms of service</a>'), `${path} keeps the footer links`);
    assert.ok(!page.includes("<script"), `${path} works without scripts or sign-in`);
    assert.ok(!page.includes("{{"), `${path} has no unfilled template names`);
  }
});
