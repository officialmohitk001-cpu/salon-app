import { readdirSync, readFileSync } from "node:fs";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/** A throwaway in-memory Postgres with just enough of Supabase around our real migrations. */
export async function createDb() {
  const db = await PGlite.create({ extensions: { btree_gist, pgcrypto } });
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema extensions; create schema auth;
    create extension pgcrypto with schema extensions;
    grant usage on schema public, extensions, auth to anon, authenticated, service_role;
    -- Supabase opens new tables and functions to these roles by default; our migrations must undo that.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table auth.users (
      instance_id uuid, id uuid primary key, aud text, role text, email text unique, encrypted_password text,
      phone text, phone_confirmed_at timestamptz, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz,
      updated_at timestamptz, confirmation_token text, recovery_token text, email_change text, email_change_token_new text
    );
    create table auth.identities (
      provider_id text, user_id uuid references auth.users, identity_data jsonb, provider text,
      created_at timestamptz, updated_at timestamptz
    );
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

export async function signUp(db: PGlite, userId: string, email: string, confirmed = true) {
  await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, case when $3 then now() end)", [userId, email, confirmed]);
}
