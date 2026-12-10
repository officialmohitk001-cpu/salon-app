import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { as, createDb, signUp } from "./helpers";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

type Salon = { id: string; owner: string; receptionist: string; stylist: string; stylistStaffId: string };

let db: PGlite;
let a: Salon;
let b: Salon;
let tables: string[];

const one = async (sql: string, params: unknown[] = []) =>
  (await db.query<{ id: string }>(sql, params)).rows[0].id;

const invites = (user: string) =>
  as(db, user, async (tx) => (await tx.query<{ id: string; role: string }>("select * from public.my_invites()")).rows);

async function acceptInvites(user: string) {
  for (const { id } of await invites(user)) {
    await as(db, user, (tx) => tx.query("select public.accept_invite($1)", [id]));
  }
}

/** Builds a salon through the same functions the app uses, then puts a row in every other table. */
async function createSalon(n: number): Promise<Salon> {
  const phone = (i: number) => `+9190000${n}000${i}`;
  const email = (i: number) => `person${i}@salon${n}.test`;
  const [owner, receptionist, stylist] = [uuid(n * 10 + 1), uuid(n * 10 + 2), uuid(n * 10 + 3)];
  await signUp(db, owner, email(1));
  await signUp(db, receptionist, email(2));
  await signUp(db, stylist, email(3));

  const hours = JSON.stringify([{ weekday: 2, starts_at: "10:00", ends_at: "20:00" }]);
  const { id, stylistStaffId } = await as(db, owner, async (tx) => {
    const salon = await tx.query<{ id: string }>(
      "select public.save_salon($1, 'Owner', 'Address', '27', 'none', null, true, 'INV', '10:00', '20:00', '{1}') as id",
      [`Salon ${n}`],
    );
    await tx.query("select public.save_staff(null, 'Reception', $1, $2, 'receptionist', true, 0, $3)", [email(2), phone(2), hours]);
    const staff = await tx.query<{ id: string }>(
      "select public.save_staff(null, 'Stylist', $1, $2, 'stylist', true, 1000, $3) as id",
      [email(3), phone(3), hours],
    );
    return { id: salon.rows[0].id, stylistStaffId: staff.rows[0].id };
  });
  for (const user of [receptionist, stylist]) {
    await acceptInvites(user);
  }

  const location = await one("select id from locations where salon_id = $1", [id]);
  const service = await one(
    `insert into services (salon_id, name, duration_min, price_paise, sac, gst_bps)
     values ($1, 'Haircut', 30, 30000, '999721', 500) returning id`, [id]);
  await db.query("insert into products (salon_id, name, price_paise, hsn, gst_bps) values ($1, 'Shampoo', 50000, '3305', 1800)", [id]);
  const client = await one("insert into clients (salon_id, name, mobile) values ($1, 'Served', '+919000000101') returning id", [id]);
  await db.query("insert into clients (salon_id, name, mobile) values ($1, 'Not served', '+919000000102')", [id]);
  const appointment = await one(
    `insert into appointments (salon_id, location_id, client_id, starts_at, ends_at, source)
     values ($1, $2, $3, '2027-01-05 05:00Z', '2027-01-05 05:30Z', 'phone') returning id`, [id, location, client]);
  await db.query(
    `insert into appointment_items (salon_id, appointment_id, service_id, staff_id, starts_at, ends_at, busy_until, price_paise)
     values ($1, $2, $3, $4, '2027-01-05 05:00Z', '2027-01-05 05:30Z', '2027-01-05 05:40Z', 30000)`,
    [id, appointment, service, stylistStaffId]);
  await db.query("insert into staff_leave (salon_id, staff_id, starts_at, ends_at) values ($1, $2, '2027-02-01', '2027-02-02')", [id, stylistStaffId]);
  const pack = await one(
    "insert into packages (salon_id, service_id, name, sessions, price_paise, validity_days) values ($1, $2, '5 cuts', 5, 150000, 180) returning id",
    [id, service]);
  await db.query(
    "insert into client_packages (salon_id, client_id, package_id, sessions_total, sessions_left, expires_on) values ($1, $2, $3, 5, 5, '2027-12-31')",
    [id, client, pack]);
  await db.query("insert into invoice_counters values ($1, 'invoice', '2026-27', 1)", [id]);
  const invoice = await one(
    `insert into invoices (salon_id, client_id, financial_year, sequence, number, tax_mode, subtotal_paise, total_paise)
     values ($1, $2, '2026-27', 1, 'INV-1', 'none', 30000, 30000) returning id`, [id, client]);
  await db.query(
    `insert into invoice_lines (salon_id, invoice_id, service_id, description, tax_code, unit_price_paise, taxable_paise, gst_bps)
     values ($1, $2, $3, 'Haircut', '999721', 30000, 30000, 0)`, [id, invoice, service]);
  await db.query("insert into payments (salon_id, invoice_id, mode, amount_paise) values ($1, $2, 'cash', 30000)", [id, invoice]);
  await db.query(
    `insert into credit_notes (salon_id, invoice_id, financial_year, sequence, number, amount_paise, reason, created_by)
     values ($1, $2, '2026-27', 1, 'CN-1', 30000, 'Test', $3)`, [id, invoice, stylistStaffId]);
  const message = await one(
    "insert into messages (salon_id, client_id, direction, body, status) values ($1, $2, 'in', 'Hi', 'received') returning id", [id, client]);
  await db.query("insert into ai_actions (salon_id, message_id, proposed_action) values ($1, $2, '{}')", [id, message]);
  await db.query("insert into audit_log (salon_id, table_name, record_id, action) values ($1, 'clients', $2, 'create')", [id, client]);

  return { id, owner, receptionist, stylist, stylistStaffId };
}

const count = (user: string, table: string) =>
  as(db, user, async (tx) => (await tx.query(`select * from ${table}`)).rows.length);

beforeAll(async () => {
  db = await createDb();
  a = await createSalon(1);
  b = await createSalon(2);
  tables = (await db.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'")).rows.map(
    (row) => row.tablename,
  );
}, 60_000);

describe("one salon can never see another salon's data", () => {
  it("has privacy rules switched on for every table", async () => {
    const open = await db.query(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
    );
    expect(tables.length).toBe(21);
    expect(open.rows).toEqual([]);
  });

  it("shows each person only their own salon's rows, in every table", async () => {
    for (const table of tables) {
      const key = table === "salons" ? "id" : "salon_id";
      const all = await db.query<Record<string, string>>(`select ${key} from ${table}`);
      expect(new Set(all.rows.map((r) => r[key])), `${table} needs rows in both salons`).toEqual(new Set([a.id, b.id]));

      for (const [salon, other] of [[a, b], [b, a]]) {
        for (const user of [salon.owner, salon.receptionist, salon.stylist]) {
          const seen = await as(db, user, (tx) => tx.query<Record<string, string>>(`select ${key} from ${table}`));
          expect(seen.rows.some((r) => r[key] === other.id), `${table} leaks`).toBe(false);
          if (user === salon.owner) expect(seen.rows.length, `${table} hidden from its owner`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("gives visitors who are not logged in nothing at all", async () => {
    for (const table of tables) {
      await expect(as(db, null, (tx) => tx.query(`select * from ${table}`)), table).rejects.toThrow(/permission denied/);
    }
    await expect(as(db, null, (tx) => tx.query("select * from public.my_invites()"))).rejects.toThrow(/permission denied/);
  });

  it("gives a logged-in person without a salon nothing", async () => {
    await signUp(db, uuid(90), "nobody@example.test");
    for (const table of tables) expect(await count(uuid(90), table), table).toBe(0);
  });

  it("blocks changing or adding data in another salon", async () => {
    const changed = await as(db, b.owner, (tx) => tx.query("update services set price_paise = 1 where salon_id = $1 returning id", [a.id]));
    expect(changed.rows).toEqual([]);
    await expect(
      as(db, b.owner, (tx) =>
        tx.query("insert into services (salon_id, name, duration_min, price_paise, sac, gst_bps) values ($1, 'X', 30, 1, '999721', 500)", [a.id]),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      as(db, b.owner, (tx) => tx.query("select public.save_staff($1, 'X', null, '+919000099999', 'stylist', true, 0, '[]')", [a.stylistStaffId])),
    ).rejects.toThrow(/not_found/);
    await expect(
      as(db, b.owner, (tx) =>
        tx.query("insert into staff_hours (salon_id, staff_id, weekday, starts_at, ends_at) values ($1, $2, 3, '10:00', '11:00')", [b.id, a.stylistStaffId]),
      ),
    ).rejects.toThrow(/foreign key/);
  });
});

describe("joining a salon", () => {
  const addStaff = (owner: string, email: string) =>
    as(db, owner, (tx) => tx.query<{ id: string }>("select public.save_staff(null, 'New', $1, null, 'stylist', true, 0, '[]') as id", [email]));

  it("never joins anyone without their yes, and only to their own invite", async () => {
    const [person, stranger] = [uuid(91), uuid(92)];
    await signUp(db, person, "person@example.test", false);
    await signUp(db, stranger, "stranger@example.test");
    const staffId = (await addStaff(a.owner, "person@example.test")).rows[0].id;

    // Anyone can type someone else's email, so it counts for nothing until it is confirmed.
    expect(await invites(person)).toEqual([]);
    await expect(
      as(db, person, (tx) =>
        tx.query("select public.save_salon('X', 'X', 'X', '27', 'none', null, true, 'INV', '10:00', '20:00', '{}')"),
      ),
    ).rejects.toThrow(/not_allowed/);
    await db.query("update auth.users set email_confirmed_at = now() where id = $1", [person]);

    expect(await count(person, "services")).toBe(0);
    expect(await invites(stranger)).toEqual([]);
    await expect(
      as(db, stranger, (tx) => tx.query("select public.accept_invite($1)", [staffId])),
    ).rejects.toThrow(/not_allowed/);
    await acceptInvites(person);
    expect(await count(person, "services")).toBeGreaterThan(0);
  });

  it("does not reveal that an email works elsewhere, or move that person", async () => {
    await addStaff(b.owner, "person3@salon1.test"); // salon A's stylist: accepted without any hint
    expect(await invites(a.stylist)).toEqual([]);
    const seen = await as(db, a.stylist, (tx) => tx.query<{ salon_id: string }>("select salon_id from staff"));
    expect(seen.rows).toEqual([{ salon_id: a.id }]);
  });

  it("lets an invited person ignore the invite and open their own salon", async () => {
    await signUp(db, uuid(93), "invited@example.test");
    await addStaff(a.owner, "invited@example.test");
    await as(db, uuid(93), (tx) =>
      tx.query("select public.save_salon('Own', 'Me', 'Addr', '27', 'none', null, true, 'INV', '10:00', '20:00', '{}')"),
    );
    const salons = await as(db, uuid(93), (tx) => tx.query<{ name: string }>("select name from salons"));
    expect(salons.rows).toEqual([{ name: "Own" }]);
  });
});

describe("roles inside one salon", () => {
  it("lets only the owner change prices, staff and salon details", async () => {
    for (const user of [a.receptionist, a.stylist]) {
      const changed = await as(db, user, (tx) => tx.query("update services set price_paise = 1 returning id"));
      expect(changed.rows).toEqual([]);
      await expect(
        as(db, user, (tx) => tx.query("select public.save_staff(null, 'X', null, '+919000099998', 'owner', true, 0, '[]')")),
      ).rejects.toThrow(/not_allowed/);
      await expect(
        as(db, user, (tx) =>
          tx.query("select public.save_salon('X', 'X', 'X', '27', 'none', null, true, 'INV', '10:00', '20:00', '{}')"),
        ),
      ).rejects.toThrow(/not_allowed/);
    }
  });

  it("shows a stylist only themselves, their clients and no bills", async () => {
    expect(await count(a.stylist, "staff")).toBe(1);
    expect(await count(a.stylist, "staff_commissions")).toBe(1);
    expect(await count(a.stylist, "clients")).toBe(1);
    expect(await count(a.stylist, "appointments")).toBe(1);
    expect(await count(a.stylist, "invoices")).toBe(0);
    expect(await count(a.stylist, "payments")).toBe(0);
  });

  it("hides colleagues' commission and the audit log from the receptionist", async () => {
    expect(await count(a.receptionist, "staff")).toBeGreaterThanOrEqual(3);
    const seen = await as(db, a.receptionist, (tx) => tx.query<{ staff_id: string }>("select staff_id from staff_commissions"));
    expect(seen.rows.map((r) => r.staff_id)).not.toContain(a.stylistStaffId);
    expect(await count(a.receptionist, "audit_log")).toBe(0);
  });

  it("cuts off access when a staff member is deactivated", async () => {
    const setActive = (active: boolean) =>
      as(db, b.owner, (tx) => tx.query("update staff set active = $1 where id = $2", [active, b.stylistStaffId]));
    await setActive(false);
    expect(await count(b.stylist, "services")).toBe(0);
    await setActive(true);
    expect(await count(b.stylist, "services")).toBe(0);
    await acceptInvites(b.stylist);
    expect(await count(b.stylist, "services")).toBe(1);
  });

  it("stops owners from locking themselves out or linking logins by hand", async () => {
    await expect(
      as(db, a.owner, (tx) => tx.query("update staff set role = 'stylist' where role = 'owner'")),
    ).rejects.toThrow(/cannot_change_self/);
    await expect(
      as(db, a.owner, (tx) => tx.query("update staff set user_id = $1 where id = $2", [b.owner, a.stylistStaffId])),
    ).rejects.toThrow(/permission denied/);
  });

  it("unlinks the old login when a staff email changes, but not when the mobile does", async () => {
    await as(db, b.owner, (tx) => tx.query("update staff set mobile = '+919000088888' where id = $1", [b.stylistStaffId]));
    expect(await count(b.stylist, "services")).toBe(1);
    await as(db, b.owner, (tx) => tx.query("update staff set email = 'new@salon2.test' where id = $1", [b.stylistStaffId]));
    expect(await count(b.stylist, "services")).toBe(0);
  });
});

describe("saving clients", () => {
  const add = (user: string, salonId: string, mobile: string, consent = false) =>
    as(db, user, (tx) =>
      tx.query<{ id: string; message_consent_at: Date | null; message_consent_source: string | null }>(
        `insert into clients (salon_id, name, mobile, message_consent) values ($1, 'New client', $2, $3)
         returning id, message_consent_at, message_consent_source`,
        [salonId, mobile, consent],
      ),
    );

  it("lets the owner and receptionist add and edit, but not the stylist", async () => {
    await add(a.owner, a.id, "+919000000201");
    const { id } = (await add(a.receptionist, a.id, "+919000000202")).rows[0];
    const edited = await as(db, a.receptionist, (tx) => tx.query("update clients set name = 'Edited' where id = $1 returning id", [id]));
    expect(edited.rows.length).toBe(1);

    await expect(add(a.stylist, a.id, "+919000000203")).rejects.toThrow(/row-level security/);
    const byStylist = await as(db, a.stylist, (tx) => tx.query("update clients set name = 'X' returning id"));
    expect(byStylist.rows).toEqual([]);
  });

  it("never touches another salon's clients", async () => {
    await expect(add(b.receptionist, a.id, "+919000000204")).rejects.toThrow(/row-level security/);
    const edited = await as(db, b.owner, (tx) => tx.query("update clients set name = 'X' where salon_id = $1 returning id", [a.id]));
    expect(edited.rows).toEqual([]);
    await expect(
      as(db, b.owner, (tx) => tx.query("update clients set salon_id = $1", [a.id])),
    ).rejects.toThrow(/permission denied/);
    // Both salons may have the same person as a client, without either one knowing.
    await add(b.owner, b.id, "+919000000201");
  });

  it("stamps when consent was given or withdrawn, and nobody can make that up", async () => {
    const before = (await add(a.receptionist, a.id, "+919000000205")).rows[0];
    expect(before.message_consent_at).toBeNull();
    const change = (set: string) =>
      as(db, a.receptionist, async (tx) =>
        (await tx.query<{ at: Date | null; source: string }>(
          `update clients set ${set} where id = $1 returning message_consent_at as at, message_consent_source as source`, [before.id],
        )).rows[0]);
    const given = await change("message_consent = true");
    expect(given).toMatchObject({ source: "front_desk" });
    expect(given.at).not.toBeNull();
    expect((await change("name = 'Renamed'")).at).toEqual(given.at);
    expect((await change("message_consent = false")).at).not.toEqual(given.at);
    await expect(change("message_consent_at = '2020-01-01'")).rejects.toThrow(/permission denied/);
  });
});

describe("importing clients", () => {
  const row = (mobile: string, more = {}) => ({
    name: "Imported", mobile, email: null, gender: null, birthday: null, anniversary: null, notes: "", tags: [], ...more,
  });
  const run = (user: string, rows: object[]) =>
    as(db, user, async (tx) =>
      (await tx.query<{ r: { added: number; updated: number } }>("select public.import_clients($1) as r", [JSON.stringify(rows)])).rows[0].r);

  it("adds new clients, fills only empty details of existing ones, and is safe to repeat", async () => {
    await run(a.receptionist, [row("+919000000301", { name: "Original", notes: "Keep me" })]);
    const rows = [
      row("+919000000301", { name: "Changed", notes: "Replace", email: "new@example.com", tags: ["VIP"] }),
      row("+919000000302", { birthday: "1990-05-12" }),
    ];
    expect(await run(a.receptionist, rows)).toEqual({ added: 1, updated: 1 });
    expect(await run(a.receptionist, rows)).toEqual({ added: 0, updated: 0 });
    const saved = await db.query(
      "select name, notes, email, tags, message_consent from clients where salon_id = $1 and mobile = '+919000000301'", [a.id]);
    expect(saved.rows).toEqual([
      { name: "Original", notes: "Keep me", email: "new@example.com", tags: ["VIP"], message_consent: false },
    ]);
  });

  it("keeps salons apart and refuses stylists", async () => {
    const known = (user: string) =>
      as(db, user, async (tx) =>
        (await tx.query<{ m: string[] }>("select public.known_mobiles(array['+919000000302']) as m")).rows[0].m);
    expect(await known(a.owner)).toEqual(["+919000000302"]);
    expect(await known(b.owner)).toEqual([]);

    expect(await run(b.owner, [row("+919000000302", { notes: "From B" })])).toEqual({ added: 1, updated: 0 });
    const inA = await db.query("select notes from clients where salon_id = $1 and mobile = '+919000000302'", [a.id]);
    expect(inA.rows).toEqual([{ notes: "" }]);
    await expect(run(a.stylist, [row("+919000000303")])).rejects.toThrow(/row-level security/);
  });
});

describe("business rules held by the database", () => {
  it("makes double-booking impossible, including buffer time, until the first booking is cancelled", async () => {
    const book = (start: string, end: string) =>
      db.query(
        `insert into appointment_items (salon_id, appointment_id, service_id, staff_id, starts_at, ends_at, busy_until, price_paise)
         select salon_id, appointment_id, service_id, staff_id, $1, $2, $2, 1 from appointment_items where salon_id = $3 limit 1`,
        [start, end, a.id],
      );
    await expect(book("2027-01-05 05:15Z", "2027-01-05 05:45Z")).rejects.toThrow(/no_double_booking/);
    await expect(book("2027-01-05 05:35Z", "2027-01-05 06:00Z")).rejects.toThrow(/no_double_booking/);
    await book("2027-01-05 05:40Z", "2027-01-05 06:00Z");

    await db.query("update appointments set status = 'cancelled' where salon_id = $1", [a.id]);
    const blocking = await db.query("select 1 from appointment_items where salon_id = $1 and blocks_calendar", [a.id]);
    expect(blocking.rows).toEqual([]);
  });

  it("requires a matching GSTIN for GST salons and none for No GST salons", async () => {
    const save = (mode: string, gstin: string | null) =>
      as(db, a.owner, (tx) =>
        tx.query("select public.save_salon('A', 'O', 'Addr', '27', $1, $2, true, 'INV', '10:00', '20:00', '{}')", [mode, gstin]),
      );
    await expect(save("gst", null)).rejects.toThrow(/check constraint/);
    await expect(save("gst", "29ABCDE1234F1Z5")).rejects.toThrow(/check constraint/);
    await expect(save("none", "27ABCDE1234F1Z5")).rejects.toThrow(/check constraint/);
    await save("gst", "27ABCDE1234F1Z5");
  });

  it("allows one client per mobile number in a salon", async () => {
    await expect(
      db.query("insert into clients (salon_id, name, mobile) values ($1, 'Copy', '+919000000101')", [a.id]),
    ).rejects.toThrow(/duplicate key/);
  });
});
