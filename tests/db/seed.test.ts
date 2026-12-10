import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { as, createDb } from "./helpers";

it("loads the demo salon", async () => {
  const db = await createDb();
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const counts = await db.query(`select
    (select count(*)::int from salons) as salons, (select count(*)::int from staff) as staff,
    (select count(*)::int from services) as services, (select count(*)::int from clients) as clients,
    (select count(*)::int from appointment_items) as bookings`);
  expect(counts.rows[0]).toEqual({ salons: 1, staff: 3, services: 10, clients: 20, bookings: 4 });

  const owner = await db.query<{ id: string }>(
    "select id from auth.users where email = 'owner@glow.test' and encrypted_password = extensions.crypt('glow-demo-123', encrypted_password)",
  );
  const staff = await as(db, owner.rows[0].id, async (tx) => {
    await tx.query("select public.accept_invite(id) from public.my_invites()");
    return tx.query("select id from staff");
  });
  expect(staff.rows.length).toBe(3);
}, 60_000);
