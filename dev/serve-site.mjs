import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { BASE_HEADERS, TYPES } from "../server/http.mjs";
import { SITE_ROOT } from "../site/build.mjs";

const PORT = Number(process.env.PORT ?? 4173);
const root = resolve(SITE_ROOT);

// Like Vercel with cleanUrls: /privacy serves privacy.html.
const servedFile = (pathname) => (pathname === "/" ? "/index.html" : extname(pathname) ? pathname : `${pathname}.html`);

// Serves the built website from dist/ the way a static host does, to check it before deploying.
const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const file = resolve(root, `.${sep}${decodeURIComponent(servedFile(pathname))}`);
  try {
    if (!file.startsWith(root + sep)) throw new Error("outside the site");
    const body = await readFile(file);
    res.writeHead(200, { ...BASE_HEADERS, "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { ...BASE_HEADERS, "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`The built website: http://127.0.0.1:${PORT}/  (from ${join(root, "index.html")})`));
