// Sends the numbered files in supabase/migrations to the TEST database. Run: npm run db:push
import { spawnSync } from "node:child_process";
import { assertTestDatabase } from "./test-database.mts";

process.loadEnvFile(".env.local");
const raw = process.env.SUPABASE_DB_URL ?? "";
assertTestDatabase(raw);

// Encode the password so symbols like @ / # in it don't break the address. The last "@" starts the host.
const match = raw.match(/^(postgres(?:ql)?:\/\/[^:]+:)(.*)@([^@]+)$/);
if (!match) throw new Error("SUPABASE_DB_URL looks wrong. Compare it with .env.example.");
const dbUrl = match[1] + encodeURIComponent(decodeURIComponentSafe(match[2])) + "@" + match[3];

function decodeURIComponentSafe(s: string): string {
  try {
    return decodeURIComponent(s); // already-encoded passwords stay correct
  } catch {
    return s;
  }
}

// No shell, so special characters in the database password are passed safely.
const cli = "node_modules/supabase/dist/supabase.js";
const result = spawnSync(process.execPath, [cli, "db", "push", `--remote=${dbUrl}`, ...process.argv.slice(2)], {
  stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);

// CLAUDE.md: run the privacy test after every database change.
if (!process.argv.includes("--dry-run")) {
  const privacy = spawnSync("npm", ["run", "test:privacy"], { stdio: "inherit", shell: true });
  process.exit(privacy.status ?? 1);
}
