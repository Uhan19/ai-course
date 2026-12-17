import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WORKSPACE_FOLDER } from "../app/courses/harness/js/sandbox.js";
import { createCommandGate } from "./commands.mjs";
import { APP_ROOT, renderPage, renderPolicyPage } from "./page.mjs";
import { createWorkspaceFiles } from "./workspace-files.mjs";

export const CLIENT_ROOT = fileURLToPath(new URL("./client/", import.meta.url));
const MAX_BODY_BYTES = 4 * 1024 * 1024;
export const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".md": "text/markdown; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};
export const BASE_HEADERS = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'",
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function errorText(error) {
  const message = String(error?.message ?? error);
  return error?.code && !message.startsWith(`${error.code}:`) ? `${error.code}: ${message}` : message;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "EFBIG: the request is too big");
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw new HttpError(400, "EINVAL: the request isn't JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "EINVAL: the request isn't a JSON object");
  return body;
}

function send(res, status, type, body) {
  res.writeHead(status, { ...BASE_HEADERS, "content-type": type });
  res.end(body);
}

const sendJson = (res, status, value) => send(res, status, "application/json", JSON.stringify(value));

function servedPath(mounts, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const prefix = Object.keys(mounts)
    .filter((candidate) => decoded.startsWith(candidate))
    .sort((a, b) => b.length - a.length)[0];
  if (prefix === undefined) return null;
  const root = resolve(mounts[prefix]);
  const full = resolve(root, `.${sep}${decoded.slice(prefix.length)}`);
  return full.startsWith(root + sep) ? full : null;
}

// Requests must name this server as their host, and its calls must come from its own page, so other sites can't use it.
export function createPrimerServer({ home, inject = () => "", routes = {}, mounts = {}, trash, reveal }) {
  const homeFolder = resolve(home);
  const workspace = join(homeFolder, WORKSPACE_FOLDER);
  const commands = createCommandGate({ workspace });
  const files = createWorkspaceFiles({ home: homeFolder, workspace, trash, reveal });
  const allMounts = { "/": APP_ROOT, "/host/": CLIENT_ROOT, ...mounts };
  const allowedOnly = (run, what) => async (body) => {
    const result = await run(body);
    if (result === null) throw new HttpError(403, `EPERM: ${what} isn't one the course runs`);
    return result;
  };
  const api = {
    "/api/exec": allowedOnly(commands.exec, "that command"),
    "/api/spawn": allowedOnly(commands.spawn, "that program"),
    "/api/fs": (body) => files.fs(body),
    "/api/shell": (body) => files.shell(body),
    ...routes,
  };

  const server = createServer(async (req, res) => {
    const port = server.address()?.port;
    const ownHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!ownHosts.includes(req.headers.host)) return send(res, 403, "text/plain; charset=utf-8", "This server only answers at its own address.");
    const url = new URL(req.url, `http://${req.headers.host}`);
    try {
      if (url.pathname.startsWith("/api/")) {
        if (!ownHosts.some((host) => req.headers.origin === `http://${host}`)) throw new HttpError(403, "EPERM: only this server's own page can use it");
        if (req.method !== "POST") throw new HttpError(405, "EINVAL: use POST");
        const handler = Object.hasOwn(api, url.pathname) ? api[url.pathname] : null;
        if (!handler) throw new HttpError(404, "ENOENT: no such call");
        const body = await readJson(req);
        return sendJson(res, 200, { value: (await handler(body)) ?? null });
      }
      if (url.pathname === "/" || url.pathname === "/index.html") {
        return send(res, 200, TYPES[".html"], await renderPage(inject(url, { home: homeFolder })));
      }
      const policy = await renderPolicyPage(url.pathname);
      if (policy) return send(res, 200, TYPES[".html"], policy);
      const full = servedPath(allMounts, url.pathname);
      if (!full) throw new HttpError(404, "not found");
      const data = await readFile(full).catch(() => Promise.reject(new HttpError(404, "not found")));
      return send(res, 200, TYPES[extname(full)] ?? "application/octet-stream", data);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (url.pathname.startsWith("/api/")) return sendJson(res, status, { error: errorText(error) });
      return send(res, status, "text/plain; charset=utf-8", status === 404 ? "not found" : "error");
    }
  });
  return server;
}
