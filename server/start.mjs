import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { WORKSPACE_FOLDER } from "../app/courses/harness/js/sandbox.js";
import { createLocalServer } from "./local.mjs";
import { createDocStore, progressFile } from "./progress-file.mjs";

const DEFAULT_PORT = 8766;
const port = Number(process.env.PORT ?? DEFAULT_PORT);
const home = resolve(process.env.PRIMER_HOME ?? homedir());
const docs = createDocStore(progressFile(home));
const server = createLocalServer({ home, docs });

server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is already in use. Stop what is using it, or start with another port: PORT=8767 npm start` : error.message);
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Primer is running at http://127.0.0.1:${port}/`);
  console.log(`Course workspace: ${join(home, WORKSPACE_FOLDER)}`);
  console.log(`Progress file:    ${docs.file}`);
  console.log("Press Ctrl+C to stop.");
});
