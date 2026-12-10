import { readdirSync, readFileSync } from "node:fs";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

/** A throwaway in-memory Postgres with just enough of Supabase around our real migrations. */
export async function createDb() {
  const db = await PGlite.create({ extensions: { btree_gist } });
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema extensions; create schema auth;
    grant usage on schema public, extensions, auth to anon, authenticated, service_role;
    -- Supabase opens new tables and functions to these roles by default; our migrations must undo that.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, phone text unique, phone_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  `);
  for (const file of readdirSync("supabase/migrations").sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  return db;
}

/** Runs queries the way the app does: as a logged-in person, with every privacy rule active. */
export function as<T>(db: PGlite, userId: string | null, run: (tx: Transaction) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return run(tx);
  });
}

export async function signUp(db: PGlite, userId: string, phone: string) {
  await db.query("insert into auth.users values ($1, $2, now())", [userId, phone.replace("+", "")]);
}
