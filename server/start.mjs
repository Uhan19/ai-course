import { homedir } from "node:os";
import { join } from "node:path";
import { WORKSPACE_FOLDER } from "../app/courses/harness/js/sandbox.js";
import { LOCAL_APP_PORT } from "../app/js/local-app.js";
import { ENV_FILE, loadEnvFile, publicSupabaseConfig } from "./config.mjs";
import { createLocalServer } from "./local.mjs";
import { createDocStore, progressFile } from "./progress-file.mjs";

function readSupabase() {
  try {
    loadEnvFile();
    return publicSupabaseConfig();
  } catch (error) {
    console.error(`Sign-in can't start: ${error.message} (from the environment or ${ENV_FILE})`);
    process.exit(1);
  }
}

const port = Number(process.env.PORT ?? LOCAL_APP_PORT);
const home = homedir();
const supabase = readSupabase();
const docs = createDocStore(progressFile(home));
const server = createLocalServer({ home, docs, supabase });

server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is already in use. Stop what is using it, or start with another port: PORT=${port + 1} npm start` : error.message);
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Primer is running at http://127.0.0.1:${port}/`);
  console.log(`Course workspace: ${join(home, WORKSPACE_FOLDER)}`);
  console.log(`Progress file:    ${docs.file}`);
  console.log(supabase ? `Sign-in:          Google, through ${supabase.url}` : "Sign-in:          off (set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to turn it on)");
  console.log("Press Ctrl+C to stop.");
});
