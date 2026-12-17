import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const APP_ROOT = fileURLToPath(new URL("../app/", import.meta.url));

const SKELETON_HEAD =
  '<!doctype html><html lang="en"><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>';

export function hostScripts(config, src) {
  const json = JSON.stringify(config).replace(/</g, "\\u003c");
  return `<script type="application/json" id="primer-host">${json}</script><script type="module" src="${src}"></script>`;
}

// The whole page: app/index.html inside a document skeleton, after the scripts its host injects.
export async function renderPage(injected = "") {
  const body = await readFile(join(APP_ROOT, "index.html"), "utf8");
  return SKELETON_HEAD + injected + body + "</body></html>";
}
