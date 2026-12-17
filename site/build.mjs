import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile, publicSupabaseConfig } from "../server/config.mjs";
import { APP_ROOT, POLICY_PAGES, hostScripts, renderPage, renderPolicyPage } from "../server/page.mjs";

const HOST_SCRIPT = fileURLToPath(new URL("./host.js", import.meta.url));
export const SITE_ROOT = fileURLToPath(new URL("../dist/", import.meta.url));

// The website: everything under app/, this site's host script, a page that names the public sign-in settings, and the policy pages.
export async function buildSite({ out = SITE_ROOT, env = process.env } = {}) {
  const supabase = publicSupabaseConfig(env);
  await rm(out, { recursive: true, force: true });
  await cp(APP_ROOT, out, { recursive: true });
  await mkdir(join(out, "host"), { recursive: true });
  await cp(HOST_SCRIPT, join(out, "host", "site.js"));
  await writeFile(join(out, "index.html"), await renderPage(hostScripts({ supabase }, "/host/site.js")));
  for (const path of Object.keys(POLICY_PAGES)) await writeFile(join(out, `${path.slice(1)}.html`), await renderPolicyPage(path));
  return { out, supabase };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    loadEnvFile();
    const { out, supabase } = await buildSite();
    console.log(`Built the website in ${out}`);
    console.log(supabase ? `Sign-in: Google, through ${supabase.url}` : "Sign-in: off. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to turn it on.");
  } catch (error) {
    console.error(`The website wasn't built: ${error.message}`);
    process.exit(1);
  }
}
