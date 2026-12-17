import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createPrimerServer } from "../server/http.mjs";
import { hostScripts } from "../server/page.mjs";
import { PREVIEW_HOME } from "./node-desktop.mjs";

const PORT = Number(process.env.PORT ?? 8765);

const server = createPrimerServer({
  home: PREVIEW_HOME,
  mounts: { "/dev/": fileURLToPath(new URL("./", import.meta.url)) },
  trash: (path) => rm(path, { recursive: true, force: true }),
  reveal: async () => {},
  inject: (url, { home }) => {
    const fake = url.searchParams.get("fake");
    return fake ? hostScripts({ home, platform: process.platform, fake }, "/dev/fake-claude.js") : "";
  },
});

server.listen(PORT, "127.0.0.1", () =>
  console.log(`Preview: http://127.0.0.1:${PORT}/  (add ?fake=local, ?fake=local-nodocker, ?fake=fallback or ?fake=declined)`),
);
