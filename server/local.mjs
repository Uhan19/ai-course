import { createPrimerServer, hostScripts } from "./http.mjs";

// The course as a local web app: the real Ollama and Docker sandbox through the server, progress in a file, and no Claude.
export function createLocalServer({ home, docs, trash, reveal }) {
  return createPrimerServer({
    home,
    trash,
    reveal,
    inject: (url, { home: homeFolder }) => hostScripts({ home: homeFolder, platform: process.platform }, "/host/local-claude.js"),
    routes: {
      "/api/db": async ({ op, path, data }) => {
        if (op === "get") return docs.get(path);
        if (op === "set") return void (await docs.set(path, data));
        throw Object.assign(new Error(`EINVAL: unknown progress operation ${op}`), { code: "EINVAL" });
      },
    },
  });
}
