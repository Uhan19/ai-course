import { createPrimerServer } from "./http.mjs";
import { hostScripts } from "./page.mjs";

// The course as a local web app: the real Ollama and Docker sandbox through the server, progress in a file, sign-in when it is set up, and no Claude.
export function createLocalServer({ home, docs, supabase = null, trash, reveal }) {
  return createPrimerServer({
    home,
    trash,
    reveal,
    inject: (url, { home: homeFolder }) => hostScripts({ home: homeFolder, platform: process.platform, supabase }, "/host/local-claude.js"),
    routes: {
      "/api/db": async ({ op, path, data }) => {
        if (op === "get") return docs.get(path);
        if (op === "set") return void (await docs.set(path, data));
        throw Object.assign(new Error(`EINVAL: unknown progress operation ${op}`), { code: "EINVAL" });
      },
    },
  });
}
