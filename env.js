// env.js — minimal local .env loader (no dependencies, never logs values).
// Loads the .env next to this module (E:\wanwu\.env), then the current
// working directory's .env. Existing process.env entries always win, so
// terminal exports and integration-test overrides are never overwritten.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

function load(file) {
  if (!existsSync(file)) return;
  const raw = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const map = {};
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (k && v !== "") map[k] = v; // later lines win; empty values skipped
  }
  for (const [k, v] of Object.entries(map)) {
    if (!(k in process.env)) process.env[k] = v;
  }
}

load(fileURLToPath(new URL("./.env", import.meta.url)));
load(resolve(process.cwd(), ".env"));
// Optional machine-local network settings. Process variables and .env take priority.
load(fileURLToPath(new URL("./.env.transport", import.meta.url)));
load(resolve(process.cwd(), ".env.transport"));