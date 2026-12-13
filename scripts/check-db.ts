// Checks the Supabase connection and both keys. Run: npm run db:check
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !publishable || !secret) {
  console.error("Missing values in .env.local. Compare it with .env.example.");
  process.exit(1);
}

async function check(label: string, path: string, key: string) {
  try {
    const res = await fetch(new URL(path, url), { headers: { apikey: key } });
    console.log(`${res.ok ? "OK  " : "FAIL"} ${label} (status ${res.status})`);
    return res.ok;
  } catch {
    console.log(`FAIL ${label} (cannot reach the database address)`);
    return false;
  }
}

const results = [
  await check("Database reachable with publishable key", "/auth/v1/settings", publishable),
  await check("Secret key accepted", "/auth/v1/admin/users?per_page=1", secret),
];
process.exit(results.every(Boolean) ? 0 : 1);

export {};
