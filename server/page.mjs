import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const APP_ROOT = fileURLToPath(new URL("../app/", import.meta.url));
const POLICY_ROOT = fileURLToPath(new URL("../site/policies/", import.meta.url));

export const POLICY_PAGES = {
  "/privacy": { file: "privacy.html", title: "Privacy policy" },
  "/terms": { file: "terms.html", title: "Terms of service" },
};

const BASE_HEAD =
  '<meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>';
const SKELETON_HEAD = `<!doctype html><html lang="en"><head>${BASE_HEAD}</head><body>`;

export function hostScripts(config, src) {
  const json = JSON.stringify(config).replace(/</g, "\\u003c");
  return `<script type="application/json" id="primer-host">${json}</script><script type="module" src="${src}"></script>`;
}

const readApp = () => readFile(join(APP_ROOT, "index.html"), "utf8");

// The whole page: app/index.html inside a document skeleton, after the scripts its host injects.
export async function renderPage(injected = "") {
  return SKELETON_HEAD + injected + (await readApp()) + "</body></html>";
}

function section(html, pattern, what) {
  const match = html.match(pattern);
  if (!match) throw new Error(`app/index.html has no ${what}`);
  return match;
}

// A policy page: its text from site/policies/, in the app's fonts, styles, top bar brand and footer, with no scripts.
export async function renderPolicyPage(path) {
  const page = POLICY_PAGES[path];
  if (!page) return null;
  const [app, text] = await Promise.all([readApp(), readFile(join(POLICY_ROOT, page.file), "utf8")]);
  const appName = section(app, /<title>([^<]+)<\/title>/, "<title>")[1].trim();
  const styles = section(app, /<\/title>([\s\S]*?<\/style>)/, "<style>")[1];
  const footer = section(app, /<footer>[\s\S]*?<\/footer>/, "<footer>")[0];
  const body = text.replaceAll("{{APP_NAME}}", appName);
  return (
    `<!doctype html><html lang="en"><head>${BASE_HEAD}<title>${page.title} - ${appName}</title>${styles}</head><body>` +
    `<header class="topbar"><div class="topbar-inner"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true">${appName.charAt(0).toUpperCase()}</span><span>${appName}</span></a></div></header>` +
    `<div class="shell"><main><article class="prose policy-page">${body}</article></main></div>${footer}</body></html>`
  );
}
