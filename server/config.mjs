import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const ENV_FILE = fileURLToPath(new URL("../.env", import.meta.url));
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

const configError = (message) => Object.assign(new Error(message), { code: "EINVAL" });

export function loadEnvFile(file = ENV_FILE) {
  if (existsSync(file)) process.loadEnvFile(file);
}

function claimedRole(key) {
  try {
    return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8")).role;
  } catch {
    return undefined;
  }
}

function signInAddress(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw configError(`SUPABASE_URL isn't an address: ${raw}`);
  }
  const secure = url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  if (!secure) throw configError("SUPABASE_URL must start with https:// (http:// only for a local Supabase).");
  if (url.pathname !== "/" || url.search || url.hash) throw configError("SUPABASE_URL is the project's address alone, such as https://abcd.supabase.co.");
  return url.origin;
}

// Only values that are safe in a public page get through: the project's address and its publishable (anon) key.
export function publicSupabaseConfig(env = process.env) {
  const rawUrl = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!rawUrl && !key) return null;
  if (!rawUrl || !key) throw configError("Set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or neither.");
  if (key.startsWith("sb_secret_") || claimedRole(key) === "service_role") {
    throw configError("SUPABASE_PUBLISHABLE_KEY is a secret key. Use the project's publishable key (or its legacy anon key); never put a secret key in a page.");
  }
  return { url: signInAddress(rawUrl), publishableKey: key };
}
