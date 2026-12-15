// Privacy test: salon A must never read or change salon B's data. Runs on TEST only.
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { assertTestDatabase } from "../../scripts/test-database.mts";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertTestDatabase(url);

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, noSession);
const visitor = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);

const TABLES = [
  "accounts",
  "account_members",
  "branches",
  "branch_hours",
  "closed_dates",
  "services",
  "customers",
  "bookings",
  "booking_history",
] as const;

type Salon = {
  userId: string;
  client: SupabaseClient;
  accountId: string;
  branchId: string;
  serviceId: string;
  customerId: string;
  bookingId: string;
};

// Returns data, or fails the test with the database's error.
async function must<R extends { data: unknown; error: unknown }>(p: PromiseLike<R>): Promise<NonNullable<R["data"]>> {
  const { data, error } = await p;
  if (error) throw error;
  return data as NonNullable<R["data"]>;
}

// Fake salon with one of everything, created with the secret key (bypasses privacy rules).
async function createSalon(label: string): Promise<Salon> {
  const email = `privacy-${label}-${randomUUID()}@example.test`;
  const password = randomUUID();
  const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
  const userId = user!.id;
  const account = await must(admin.from("accounts").insert({ name: `Test Salon ${label}` }).select().single());
  await must(admin.from("account_members").insert({ account_id: account.id, user_id: userId }));
  const branch = await must(admin.from("branches").insert({ account_id: account.id, name: "Main" }).select().single());
  await must(
    admin.from("branch_hours").insert({ account_id: account.id, branch_id: branch.id, weekday: 1, opens: "10:00", closes: "19:00" }),
  );
  await must(admin.from("closed_dates").insert({ account_id: account.id, branch_id: branch.id, day: "2030-01-01", note: "Test holiday" }));
  const service = await must(
    admin.from("services").insert({ account_id: account.id, name: "Haircut", length_minutes: 30 }).select().single(),
  );
  const customer = await must(
    admin.from("customers").insert({ account_id: account.id, name: `Customer ${label}`, phone: "+919800000000" }).select().single(),
  );
  const booking = await must(
    admin
      .from("bookings")
      .insert({
        account_id: account.id,
        branch_id: branch.id,
        customer_id: customer.id,
        service_id: service.id,
        starts_at: "2030-01-01T05:00:00Z",
        ends_at: "2030-01-01T05:30:00Z",
      })
      .select()
      .single(),
  );
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);
  await must(client.auth.signInWithPassword({ email, password }));
  return {
    userId,
    client,
    accountId: account.id,
    branchId: branch.id,
    serviceId: service.id,
    customerId: customer.id,
    bookingId: booking.id,
  };
}

let A: Salon;
let B: Salon;

beforeAll(async () => {
  A = await createSalon("a");
  B = await createSalon("b");
}, 60_000);

afterAll(async () => {
  for (const s of [A, B].filter(Boolean)) {
    const files = await admin.storage.from("logos").list(s.accountId);
    if (files.data?.length) await admin.storage.from("logos").remove(files.data.map((f) => `${s.accountId}/${f.name}`));
    await admin.from("accounts").delete().eq("id", s.accountId);
    await admin.auth.admin.deleteUser(s.userId);
  }
}, 60_000);

describe("salon A sees its own data", () => {
  test.each(TABLES)("%s", async (table) => {
    const rows = await must(A.client.from(table).select("*"));
    expect(rows.length).toBeGreaterThan(0);
  });
});

// Control: proves the "cannot" tests below fail because of privacy rules, not because everything is blocked.
test("salon A can add a customer and book them in its own salon", async () => {
  const customer = await must(
    A.client.from("customers").insert({ account_id: A.accountId, name: "New customer" }).select().single(),
  );
  await must(
    A.client.from("bookings").insert({
      account_id: A.accountId,
      branch_id: A.branchId,
      customer_id: customer.id,
      service_id: A.serviceId,
      starts_at: "2030-01-03T05:00:00Z",
      ends_at: "2030-01-03T05:30:00Z",
    }),
  );
});

describe("salon A cannot see salon B", () => {
  test.each(TABLES)("%s", async (table) => {
    const column = table === "accounts" ? "id" : "account_id";
    const rows = await must(A.client.from(table).select("*").eq(column, B.accountId));
    expect(rows).toEqual([]);
  });
});

describe("visitor who is not signed in sees nothing", () => {
  test.each(TABLES)("%s", async (table) => {
    const { data, error } = await visitor.from(table).select("*");
    // Either refused outright or an empty list; never rows.
    expect(error !== null || data?.length === 0).toBe(true);
  });
});

describe("salon A cannot change salon B", () => {
  test("cannot add a customer to B", async () => {
    const { error } = await A.client.from("customers").insert({ account_id: B.accountId, name: "Intruder" });
    expect(error).not.toBeNull();
  });

  test("cannot edit B's customer or salon name", async () => {
    const edited = await must(A.client.from("customers").update({ name: "Hacked" }).eq("id", B.customerId).select());
    expect(edited).toEqual([]);
    await A.client.from("accounts").update({ name: "Hacked" }).eq("id", B.accountId);
    const customer = await must(admin.from("customers").select("name").eq("id", B.customerId).single());
    const account = await must(admin.from("accounts").select("name").eq("id", B.accountId).single());
    expect(customer.name).toBe("Customer b");
    expect(account.name).toBe("Test Salon b");
  });

  test("cannot delete B's customer", async () => {
    await A.client.from("customers").delete().eq("id", B.customerId);
    const rows = await must(admin.from("customers").select("id").eq("id", B.customerId));
    expect(rows).toHaveLength(1);
  });

  test("cannot move own customer into B", async () => {
    const { error } = await A.client.from("customers").update({ account_id: B.accountId }).eq("id", A.customerId);
    expect(error).not.toBeNull();
  });

  test("cannot book B's customer in A", async () => {
    const { error } = await A.client.from("bookings").insert({
      account_id: A.accountId,
      branch_id: A.branchId,
      customer_id: B.customerId,
      service_id: A.serviceId,
      starts_at: "2030-01-02T05:00:00Z",
      ends_at: "2030-01-02T05:30:00Z",
    });
    expect(error).not.toBeNull();
  });

  test("cannot book with B's service or at B's branch", async () => {
    const base = {
      account_id: A.accountId,
      branch_id: A.branchId,
      customer_id: A.customerId,
      service_id: A.serviceId,
      starts_at: "2030-01-06T05:00:00Z",
      ends_at: "2030-01-06T05:30:00Z",
    };
    expect((await A.client.from("bookings").insert({ ...base, service_id: B.serviceId })).error).not.toBeNull();
    expect((await A.client.from("bookings").insert({ ...base, branch_id: B.branchId })).error).not.toBeNull();
  });

  test("cannot add, change or delete B's opening hours", async () => {
    const { error } = await A.client
      .from("branch_hours")
      .insert({ account_id: B.accountId, branch_id: B.branchId, weekday: 2, opens: "09:00", closes: "18:00" });
    expect(error).not.toBeNull();
    await A.client.from("branch_hours").update({ opens: "06:00" }).eq("branch_id", B.branchId);
    await A.client.from("branch_hours").delete().eq("branch_id", B.branchId);
    const hours = await must(admin.from("branch_hours").select("weekday, opens").eq("branch_id", B.branchId));
    expect(hours).toEqual([{ weekday: 1, opens: "10:00:00" }]);
  });

  test("the public link name is set by the database and owners cannot change it", async () => {
    await A.client.from("accounts").update({ slug: "stolen-link" }).eq("id", A.accountId);
    const account = await must(admin.from("accounts").select("slug").eq("id", A.accountId).single());
    expect(account.slug).toMatch(/^test-salon-a-[0-9a-f]{6}$/);
  });

  test("cannot join B as a member", async () => {
    const { error } = await A.client.from("account_members").insert({ account_id: B.accountId, user_id: A.userId });
    expect(error).not.toBeNull();
  });

  test("cannot move B's booking", async () => {
    await A.client
      .from("bookings")
      .update({ starts_at: "2030-02-01T05:00:00Z", ends_at: "2030-02-01T05:30:00Z" })
      .eq("id", B.bookingId);
    const booking = await must(admin.from("bookings").select("starts_at").eq("id", B.bookingId).single());
    expect(new Date(booking.starts_at).toISOString()).toBe("2030-01-01T05:00:00.000Z");
  });

  test("cannot cancel B's booking", async () => {
    await A.client.from("bookings").update({ status: "cancelled" }).eq("id", B.bookingId);
    const booking = await must(admin.from("bookings").select("status").eq("id", B.bookingId).single());
    expect(booking.status).toBe("booked");
  });
});

describe("booking creator", () => {
  test("creator and creation time are set by the database and cannot be faked", async () => {
    const booking = await must(
      A.client
        .from("bookings")
        .insert({
          account_id: A.accountId,
          branch_id: A.branchId,
          customer_id: A.customerId,
          service_id: A.serviceId,
          starts_at: "2030-01-04T05:00:00Z",
          ends_at: "2030-01-04T05:30:00Z",
          created_by: B.userId,
          created_at: "2000-01-01T00:00:00Z",
        })
        .select()
        .single(),
    );
    expect(booking.created_by).toBe(A.userId);
    expect(new Date(booking.created_at).getFullYear()).toBeGreaterThan(2000);

    await A.client.from("bookings").update({ created_by: B.userId, created_at: "2000-01-01T00:00:00Z" }).eq("id", booking.id);
    const after = await must(admin.from("bookings").select("created_by, created_at").eq("id", booking.id).single());
    expect(after.created_by).toBe(A.userId);
    expect(after.created_at).toBe(booking.created_at);
  });
});

test("deleting a login keeps its bookings and clears the creator", async () => {
  const email = `privacy-c-${randomUUID()}@example.test`;
  const password = randomUUID();
  const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
  await must(admin.from("account_members").insert({ account_id: A.accountId, user_id: user!.id }));
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);
  await must(client.auth.signInWithPassword({ email, password }));
  const booking = await must(
    client
      .from("bookings")
      .insert({
        account_id: A.accountId,
        branch_id: A.branchId,
        customer_id: A.customerId,
        service_id: A.serviceId,
        starts_at: "2030-01-05T05:00:00Z",
        ends_at: "2030-01-05T05:30:00Z",
      })
      .select()
      .single(),
  );
  expect(booking.created_by).toBe(user!.id);

  await must(admin.auth.admin.deleteUser(user!.id));
  const after = await must(admin.from("bookings").select("created_by").eq("id", booking.id).single());
  expect(after.created_by).toBeNull();
});

describe("create salon", () => {
  test("a new owner creates one salon, sees only it, and cannot create a second", async () => {
    const email = `privacy-new-${randomUUID()}@example.test`;
    const password = randomUUID();
    const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
    const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);
    await must(client.auth.signInWithPassword({ email, password }));
    try {
      const accountId = await must(
        client.rpc("create_salon", { salon_name: " New Salon ", branch_name: "Main", branch_phone: "+919812345678" }),
      );
      const accounts = await must(client.from("accounts").select("id, name"));
      expect(accounts).toEqual([{ id: accountId, name: "New Salon" }]);
      expect(await must(client.from("branches").select("name"))).toEqual([{ name: "Main" }]);
      expect(await must(A.client.from("accounts").select("id").eq("id", accountId))).toEqual([]);

      const second = await client.rpc("create_salon", { salon_name: "Second", branch_name: "Main" });
      expect(second.error).not.toBeNull();
      expect(await must(client.from("accounts").select("id"))).toHaveLength(1);

      await admin.from("accounts").delete().eq("id", accountId);
    } finally {
      await admin.auth.admin.deleteUser(user!.id);
    }
  });

  test("visitors cannot create a salon", async () => {
    const { error } = await visitor.rpc("create_salon", { salon_name: "Visitor", branch_name: "Main" });
    expect(error).not.toBeNull();
  });

  test("an existing owner cannot create another salon", async () => {
    const { error } = await A.client.rpc("create_salon", { salon_name: "Extra", branch_name: "Main" });
    expect(error).not.toBeNull();
  });
});

describe("booking history", () => {
  test("moving a booking keeps the old time", async () => {
    await must(
      A.client
        .from("bookings")
        .update({ starts_at: "2030-01-01T06:00:00Z", ends_at: "2030-01-01T06:30:00Z" })
        .eq("id", A.bookingId),
    );
    const history = await must(
      A.client.from("booking_history").select("old_starts_at, new_starts_at").eq("booking_id", A.bookingId).order("changed_at"),
    );
    expect(history).toHaveLength(2); // created, then moved
    expect(new Date(history[1].old_starts_at).toISOString()).toBe("2030-01-01T05:00:00.000Z");
  });

  test("people cannot write or delete history, or delete bookings", async () => {
    const { error } = await A.client
      .from("booking_history")
      .insert({ account_id: A.accountId, booking_id: A.bookingId, new_status: "done" });
    expect(error).not.toBeNull();
    await A.client.from("booking_history").delete().eq("booking_id", A.bookingId);
    await A.client.from("bookings").delete().eq("id", A.bookingId);
    expect(await must(admin.from("booking_history").select("id").eq("booking_id", A.bookingId))).toHaveLength(2);
    expect(await must(admin.from("bookings").select("id").eq("id", A.bookingId))).toHaveLength(1);
  });
});

describe("erasing a customer's details", () => {
  test("B cannot erase A's customer", async () => {
    await B.client.from("customers").update({ erased_at: new Date().toISOString() }).eq("id", A.customerId);
    const customer = await must(admin.from("customers").select("name, erased_at").eq("id", A.customerId).single());
    expect(customer).toEqual({ name: "Customer a", erased_at: null });
  });

  test("erasing wipes the details, keeps the booking, and can't be undone", async () => {
    const extra = await must(
      A.client
        .from("customers")
        .insert({ account_id: A.accountId, name: "To Erase", phone: "+919899999999", email: "erase@example.test", note: "Allergic" })
        .select("id")
        .single(),
    );
    const booking = await must(
      A.client
        .from("bookings")
        .insert({
          account_id: A.accountId,
          branch_id: A.branchId,
          customer_id: extra.id,
          service_id: A.serviceId,
          starts_at: "2030-03-01T05:00:00Z",
          ends_at: "2030-03-01T05:30:00Z",
        })
        .select("id")
        .single(),
    );
    await must(A.client.from("customers").update({ erased_at: new Date().toISOString() }).eq("id", extra.id));
    const erased = await must(admin.from("customers").select("name, phone, email, note, erased_at").eq("id", extra.id).single());
    expect(erased).toMatchObject({ name: "Erased customer", phone: null, email: null, note: null });
    expect(erased.erased_at).not.toBeNull();

    // Trying to write the details back (or un-erase) changes nothing.
    await A.client.from("customers").update({ name: "To Erase", phone: "+919899999999", erased_at: null }).eq("id", extra.id);
    expect(await must(admin.from("customers").select("name, phone, erased_at").eq("id", extra.id).single())).toMatchObject({
      name: "Erased customer",
      phone: null,
    });
    expect(await must(admin.from("bookings").select("id").eq("id", booking.id))).toHaveLength(1);
  });
});

describe("public booking page (visitor, no sign-in)", () => {
  // A's test hours: Mondays 10:00 AM to 7:00 PM. Pick the next Monday at least a day away, in Indian time.
  const nextMonday = (() => {
    for (let d = 1; d <= 8; d++) {
      const day = new Date(Date.now() + d * 86_400_000);
      if (day.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Asia/Kolkata" }) === "Monday") {
        return day.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      }
    }
    throw new Error("no Monday");
  })();
  const at = (hhmm: string, date = nextMonday) => new Date(`${date}T${hhmm}:00+05:30`).toISOString();
  let slugA = "";
  let firstToken = "";
  // Requests are made by the server (secret key), like the app does; visitors may not call this directly.
  const request = (over: Record<string, unknown> = {}) =>
    admin.rpc("request_booking", {
      page_slug: slugA,
      service: A.serviceId,
      start_time: at("11:00"),
      customer_name: "Online Visitor",
      customer_phone: "+919811111111",
      customer_email: `visitor-${randomUUID()}@example.test`,
      ...over,
    });
  const refused = (r: { error: unknown; data: unknown }) => r.error !== null || (Array.isArray(r.data) && r.data.length === 0);

  beforeAll(async () => {
    slugA = (await must(admin.from("accounts").select("slug").eq("id", A.accountId).single())).slug;
  });

  test("salon info has name, services and hours, but nothing about customers", async () => {
    const page = await must(visitor.rpc("booking_page", { page_slug: slugA }));
    expect(page).toMatchObject({ name: "Test Salon a", hours: [{ weekday: 1, opens: "10:00", closes: "19:00" }] });
    const text = JSON.stringify(page);
    expect(text).not.toContain("Customer a");
    expect(text).not.toContain("+91");
    expect(await must(visitor.rpc("booking_page", { page_slug: "no-such-salon" }))).toBeNull();
  });

  test("a request returns a one-time secret and stores nothing readable", async () => {
    const result = await must(request({ customer_name: "Riya Waiting", customer_email: "riya.waiting@example.test" }));
    expect(result).toMatchObject({ salon: "Test Salon a", service: "Haircut" });
    firstToken = (result as { token: string }).token;
    expect(firstToken).toMatch(/^[0-9a-f]{64}$/);
    // Nobody can read requests directly: not visitors, not even the salon owner.
    for (const client of [visitor, A.client, B.client]) {
      expect(refused(await client.from("booking_requests").select("*"))).toBe(true);
    }
    // No customer record is created before confirmation.
    expect(await must(admin.from("customers").select("id").eq("name", "Riya Waiting"))).toEqual([]);
    // Only a scrambled copy of the secret is stored.
    const stored = await must(admin.from("booking_requests").select("token_hash").eq("name", "Riya Waiting").single());
    expect(JSON.stringify(stored)).not.toContain(firstToken);
  });

  test("visitors and owners cannot request or withdraw directly (only the server can)", async () => {
    const args = { page_slug: slugA, service: A.serviceId, start_time: at("12:00"), customer_name: "Direct", customer_phone: "+919800000001", customer_email: "direct@example.test" };
    for (const client of [visitor, A.client]) {
      const direct = await client.rpc("request_booking", args);
      expect(direct.error).not.toBeNull();
      expect(direct.data).toBeNull(); // no secret code handed out
      expect((await client.rpc("withdraw_booking_request", { token: firstToken })).error).not.toBeNull();
    }
  });

  test("the held time shows as busy (times only) and to the owner without names", async () => {
    const busy = await must(visitor.rpc("busy_times", { page_slug: slugA, from_time: at("00:00"), to_time: at("23:59") }));
    expect(busy.length).toBeGreaterThan(0);
    for (const row of busy) expect(Object.keys(row).sort()).toEqual(["ends_at", "starts_at"]);
    const held = await must(A.client.rpc("held_times", { from_time: at("00:00"), to_time: at("23:59") }));
    expect(held).toHaveLength(1);
    expect(Object.keys(held[0]).sort()).toEqual(["branch_id", "ends_at", "starts_at"]);
    expect(await must(B.client.rpc("held_times", { from_time: at("00:00"), to_time: at("23:59") }))).toEqual([]);
    expect((await visitor.rpc("held_times", { from_time: at("00:00"), to_time: at("23:59") })).error).not.toBeNull();
    const tooWide = await visitor.rpc("busy_times", { page_slug: slugA, from_time: at("00:00"), to_time: new Date(Date.now() + 40 * 86_400_000).toISOString() });
    expect(tooWide.error).not.toBeNull();
  });

  test.each([
    ["a time already held", { start_time: at("11:00") }, "taken"],
    ["a past time", { start_time: new Date(Math.floor(Date.now() / 1_800_000) * 1_800_000 - 3_600_000).toISOString() }, "too_soon"],
    ["more than 14 days ahead", { start_time: new Date(Date.now() + 20 * 86_400_000).toISOString() }, "bad_time"],
    ["a time not on a 30-minute step", { start_time: at("12:15") }, "bad_time"],
    ["before opening", { start_time: at("09:30") }, "closed"],
    ["ending after closing", { start_time: at("19:00") }, "closed"],
    ["a closed day", { start_time: at("11:00", new Date(new Date(`${nextMonday}T12:00:00+05:30`).getTime() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })) }, "closed"],
    ["another salon's service", { service: "00000000-0000-4000-8000-000000000000" }, "bad_service"],
    ["a bad phone number", { customer_phone: "12345" }, "bad_details"],
    ["a bad email", { customer_email: "not-an-email" }, "bad_details"],
    ["an unknown salon", { page_slug: "no-such-salon" }, "not_found"],
  ])("refuses %s", async (_label, over, hint) => {
    const { error } = await request(over);
    expect(error?.hint).toBe(hint);
  });

  test("B's service cannot be booked through A's page", async () => {
    expect((await request({ service: B.serviceId, start_time: at("15:00") })).error?.hint).toBe("bad_service");
  });

  test("the confirm page shows details only for a live secret", async () => {
    expect(await must(visitor.rpc("request_details", { token: firstToken }))).toMatchObject({ service: "Haircut", name: "Riya Waiting" });
    expect(await must(visitor.rpc("request_details", { token: "0".repeat(64) }))).toBeNull();
  });

  test("a wrong secret confirms nothing", async () => {
    expect((await visitor.rpc("confirm_booking_request", { token: "f".repeat(64) })).error?.hint).toBe("invalid");
  });

  test("confirming creates the customer (with consent) and an Online booking, once", async () => {
    await must(visitor.rpc("confirm_booking_request", { token: firstToken }));
    const customer = await must(admin.from("customers").select("id, email, consent_at").eq("name", "Riya Waiting").single());
    expect(customer.email).toBe("riya.waiting@example.test");
    expect(customer.consent_at).not.toBeNull();
    const booking = await must(A.client.from("bookings").select("status, source").eq("customer_id", customer.id).single());
    expect(booking).toEqual({ status: "booked", source: "online" });
    expect(await must(B.client.from("bookings").select("id").eq("customer_id", customer.id))).toEqual([]);
    // Used once: the same link no longer works, and the request is gone.
    expect((await visitor.rpc("confirm_booking_request", { token: firstToken })).error?.hint).toBe("invalid");
    expect(await must(admin.from("booking_requests").select("id").eq("name", "Riya Waiting"))).toEqual([]);
  });

  test("an expired secret confirms nothing and the request is deleted", async () => {
    const token = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
    const { createHash } = await import("node:crypto");
    await must(
      admin.from("booking_requests").insert({
        account_id: A.accountId,
        branch_id: A.branchId,
        service_id: A.serviceId,
        starts_at: at("17:00"),
        ends_at: at("17:30"),
        name: "Old Request",
        phone: "+919833333333",
        email: "old@example.test",
        token_hash: `\\x${createHash("sha256").update(token).digest("hex")}`,
        created_at: new Date(Date.now() - 31 * 60_000).toISOString(),
      }),
    );
    expect(await must(visitor.rpc("request_details", { token }))).toBeNull();
    expect(await must(visitor.rpc("confirm_booking_request", { token }))).toEqual({ expired: true });
    expect(await must(admin.from("booking_requests").select("id").eq("name", "Old Request"))).toEqual([]);
    expect(await must(admin.from("customers").select("id").eq("name", "Old Request"))).toEqual([]);
  });

  test("withdrawing a request releases its time", async () => {
    const { token } = (await must(request({ start_time: at("16:00") }))) as { token: string };
    await must(admin.rpc("withdraw_booking_request", { token }));
    expect(await must(visitor.rpc("request_details", { token }))).toBeNull();
    expect((await request({ start_time: at("16:00"), customer_phone: "+919844444444" })).error).toBeNull();
  });

  test("at most 3 a day per phone (waiting requests and online bookings count)", async () => {
    // +919811111111 already has 1 confirmed online booking (Riya Waiting used it).
    for (const t of ["13:00", "13:30"]) expect((await request({ start_time: at(t) })).error).toBeNull();
    expect((await request({ start_time: at("14:00") })).error?.hint).toBe("too_many");
  });

  test("a stranger cannot change an existing customer's record", async () => {
    // A's existing customer has phone +919800000000 and no email.
    const { token } = (await must(
      request({ customer_phone: "+919800000000", customer_name: "Impostor", start_time: at("15:00") }),
    )) as { token: string };
    await must(visitor.rpc("confirm_booking_request", { token }));
    const original = await must(admin.from("customers").select("name, email").eq("id", A.customerId).single());
    expect(original).toEqual({ name: "Customer a", email: null });
  });

  test("no online bookings inside the daily break, on a holiday, or with under 1 hour's notice", async () => {
    // Break 12:00-1:00 PM.
    await must(A.client.from("branches").update({ break_start: "12:00", break_end: "13:00" }).eq("id", A.branchId).select("id"));
    expect((await request({ start_time: at("12:00"), customer_phone: "+919811100001" })).error?.hint).toBe("closed");
    expect((await request({ start_time: at("11:30"), customer_phone: "+919811100002", customer_email: "edge@example.test" })).error).toBeNull(); // 11:30-12:00 ends as the break starts: allowed
    await must(A.client.from("branches").update({ break_start: null, break_end: null }).eq("id", A.branchId).select("id"));

    // Holiday on that Monday.
    await must(A.client.from("closed_dates").insert({ account_id: A.accountId, branch_id: A.branchId, day: nextMonday, note: "Diwali" }));
    expect((await request({ start_time: at("10:00"), customer_phone: "+919811100003" })).error?.hint).toBe("closed");
    await must(A.client.from("closed_dates").delete().eq("branch_id", A.branchId).eq("day", nextMonday).select("day"));

    // The next half hour is always less than 1 hour away.
    const soon = new Date(Math.ceil(Date.now() / 1_800_000) * 1_800_000).toISOString();
    expect((await request({ start_time: soon, customer_phone: "+919811100004" })).error?.hint).toBe("too_soon");
  });

  test("address and phone reach visitors only while the owner's switches are on", async () => {
    await must(A.client.from("branches").update({ address: "Shop 9, Test Road", phone: "+919800011122" }).eq("id", A.branchId).select("id"));
    const page = async () => JSON.stringify(await must(visitor.rpc("booking_page", { page_slug: slugA })));
    expect(await page()).toContain("Shop 9, Test Road");
    expect(await page()).toContain("+919800011122");

    await must(A.client.from("accounts").update({ show_address: false, show_phone: false }).eq("id", A.accountId).select("id"));
    expect(await page()).not.toContain("Shop 9, Test Road");
    expect(await page()).not.toContain("+919800011122");

    await must(A.client.from("accounts").update({ show_address: true, show_phone: false }).eq("id", A.accountId).select("id"));
    expect(await page()).toContain("Shop 9, Test Road");
    expect(await page()).not.toContain("+919800011122");

    // B cannot change A's switches.
    await B.client.from("accounts").update({ show_address: false }).eq("id", A.accountId);
    expect((await must(admin.from("accounts").select("show_address").eq("id", A.accountId).single())).show_address).toBe(true);
    await must(A.client.from("accounts").update({ show_phone: true }).eq("id", A.accountId).select("id"));
  });

  test("days off are shown to visitors as dates only, never the note", async () => {
    const page = (await must(visitor.rpc("booking_page", { page_slug: slugA }))) as { closed: string[] };
    expect(JSON.stringify(page)).not.toContain("Test holiday");
  });

  test("at most 10 requests waiting at once per salon, whatever the phone or email", async () => {
    const times = ["10:00", "10:30", "11:30", "12:00", "12:30", "14:30", "15:30", "16:30", "17:30", "18:00", "18:30"];
    const hints: (string | undefined)[] = [];
    for (const [i, t] of times.entries()) {
      const { error } = await request({ start_time: at(t), customer_phone: `+91970000000${i % 10}`, customer_email: `cap-${i}@example.test` });
      hints.push(error?.hint);
    }
    expect(hints).toContain("busy");
    const waiting = await must(admin.from("booking_requests").select("id").eq("account_id", A.accountId));
    expect(waiting.length).toBe(10);
  });
});

describe("salon logos", () => {
  const png = new Blob([new Uint8Array([82, 73, 70, 70])], { type: "image/webp" });

  test("an owner can upload to their own salon's folder, and anyone can view it", async () => {
    const path = `${A.accountId}/logo-1.webp`;
    await must(A.client.storage.from("logos").upload(path, png, { contentType: "image/webp", upsert: false }));
    await must(A.client.from("accounts").update({ logo_path: path }).eq("id", A.accountId).select("id"));
    const res = await fetch(`${url}/storage/v1/object/public/logos/${path}`);
    expect(res.status).toBe(200);
  });

  test("salon A cannot upload, replace or delete in salon B's folder", async () => {
    const pathB = `${B.accountId}/logo-1.webp`;
    expect((await A.client.storage.from("logos").upload(pathB, png, { contentType: "image/webp" })).error).not.toBeNull();
    await must(B.client.storage.from("logos").upload(pathB, png, { contentType: "image/webp" }));
    await A.client.storage.from("logos").remove([pathB]);
    const stillThere = await fetch(`${url}/storage/v1/object/public/logos/${pathB}`);
    expect(stillThere.status).toBe(200);
  });

  test("visitors cannot upload, and an owner cannot point their logo at another salon's file", async () => {
    expect((await visitor.storage.from("logos").upload(`${A.accountId}/logo-2.webp`, png, { contentType: "image/webp" })).error).not.toBeNull();
    const wrong = await A.client.from("accounts").update({ logo_path: `${B.accountId}/logo-1.webp` }).eq("id", A.accountId);
    expect(wrong.error).not.toBeNull();
  });

  test("only small WebP images are accepted", async () => {
    const text = new Blob(["not an image"], { type: "text/plain" });
    expect((await A.client.storage.from("logos").upload(`${A.accountId}/logo-3.webp`, text, { contentType: "text/plain" })).error).not.toBeNull();
  });
});

describe("customer manages their own online booking (link from the email)", () => {
  // B's test hours: Mondays 10:00 AM to 7:00 PM. Uses salon B so A's request caps above don't interfere.
  const nextMonday = (() => {
    for (let d = 1; d <= 8; d++) {
      const day = new Date(Date.now() + d * 86_400_000);
      if (day.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Asia/Kolkata" }) === "Monday") {
        return day.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      }
    }
    throw new Error("no Monday");
  })();
  const at = (hhmm: string) => new Date(`${nextMonday}T${hhmm}:00+05:30`).toISOString();
  let slugB = "";
  let token1 = "";
  let token2 = "";
  let booking1 = "";
  let booking2 = "";

  async function bookAndConfirm(hhmm: string, n: number) {
    const { token } = (await must(
      admin.rpc("request_booking", {
        page_slug: slugB,
        service: B.serviceId,
        start_time: at(hhmm),
        customer_name: `Manager ${n}`,
        customer_phone: `+91966666666${n}`,
        customer_email: `manager-${n}-${randomUUID()}@example.test`,
      }),
    )) as { token: string };
    await must(visitor.rpc("confirm_booking_request", { token }));
    const booking = await must(admin.from("bookings").select("id").eq("account_id", B.accountId).eq("starts_at", at(hhmm)).single());
    return { token, id: booking.id as string };
  }

  beforeAll(async () => {
    slugB = (await must(admin.from("accounts").select("slug").eq("id", B.accountId).single())).slug;
    ({ token: token1, id: booking1 } = await bookAndConfirm("11:00", 1));
    ({ token: token2, id: booking2 } = await bookAndConfirm("15:00", 2));
  }, 30_000);

  test("the email link shows the booking, without the customer's details", async () => {
    const details = await must(admin.rpc("manage_details", { token: token1 }));
    expect(details).toMatchObject({ service: "Haircut", status: "booked", can_change: true, moves_left: 2, slug: slugB });
    expect(JSON.stringify(details)).not.toMatch(/Manager|\+91|example\.test/);
    expect(await must(admin.rpc("manage_details", { token: "0".repeat(64) }))).toBeNull();
    // Only a scrambled copy of the secret is kept on the booking.
    expect(JSON.stringify(await must(admin.from("bookings").select("*").eq("id", booking1).single()))).not.toContain(token1);
  });

  test("visitors and owners cannot call these directly (only the server can)", async () => {
    for (const client of [visitor, A.client, B.client]) {
      expect((await client.rpc("manage_details", { token: token1 })).error).not.toBeNull();
      expect((await client.rpc("customer_cancel_booking", { token: token1 })).error).not.toBeNull();
      expect((await client.rpc("customer_move_booking", { token: token1, new_start: at("12:00") })).error).not.toBeNull();
    }
    expect((await must(admin.from("bookings").select("status, starts_at").eq("id", booking1).single())).status).toBe("booked");
  });

  test("a wrong link changes nothing", async () => {
    expect((await admin.rpc("customer_cancel_booking", { token: "f".repeat(64) })).error?.hint).toBe("invalid");
    expect((await admin.rpc("customer_move_booking", { token: "f".repeat(64), new_start: at("12:00") })).error?.hint).toBe("invalid");
  });

  test("moving checks the new time like a new booking, and only moves this booking", async () => {
    expect((await admin.rpc("customer_move_booking", { token: token1, new_start: at("15:00") })).error?.hint).toBe("taken");
    expect((await admin.rpc("customer_move_booking", { token: token1, new_start: at("20:00") })).error?.hint).toBe("closed");
    expect((await admin.rpc("customer_move_booking", { token: token1, new_start: at("11:15") })).error?.hint).toBe("bad_time");
    await must(admin.rpc("customer_move_booking", { token: token1, new_start: at("11:30") }));
    const moved = await must(admin.from("bookings").select("starts_at, ends_at, customer_moves").eq("id", booking1).single());
    expect([Date.parse(moved.starts_at), Date.parse(moved.ends_at), moved.customer_moves]).toEqual([Date.parse(at("11:30")), Date.parse(at("12:00")), 1]);
    expect(Date.parse((await must(admin.from("bookings").select("starts_at").eq("id", booking2).single())).starts_at)).toBe(Date.parse(at("15:00")));
    // History keeps the old time, with no signed-in person (so the owner sees "by customer").
    const history = await must(admin.from("booking_history").select("old_starts_at, changed_by").eq("booking_id", booking1).not("old_starts_at", "is", null));
    expect(history).toHaveLength(1);
    expect(history[0].changed_by).toBeNull();
  });

  test("at most 2 moves per booking", async () => {
    await must(admin.rpc("customer_move_booking", { token: token1, new_start: at("12:00") }));
    expect((await admin.rpc("customer_move_booking", { token: token1, new_start: at("12:30") })).error?.hint).toBe("no_moves");
  });

  test("a booking marked 'came' still blocks that time online", async () => {
    await must(admin.from("bookings").update({ status: "done" }).eq("id", booking1));
    const busy = (await must(visitor.rpc("busy_times", { page_slug: slugB, from_time: at("00:00"), to_time: at("23:59") }))) as { starts_at: string }[];
    expect(busy.map((b) => Date.parse(b.starts_at))).toContain(Date.parse(at("12:00")));
    const { error } = await admin.rpc("request_booking", {
      page_slug: slugB, service: B.serviceId, start_time: at("12:00"),
      customer_name: "Late Comer", customer_phone: "+919655555555", customer_email: "late@example.test",
    });
    expect(error?.hint).toBe("taken");
    // And a marked booking can no longer be changed by the customer.
    expect((await admin.rpc("customer_cancel_booking", { token: token1 })).error?.hint).toBe("not_active");
  });

  test("cancelling marks it cancelled by the customer, once", async () => {
    await must(admin.rpc("customer_cancel_booking", { token: token2 }));
    expect(await must(B.client.from("bookings").select("status, cancelled_by_customer").eq("id", booking2).single())).toEqual({
      status: "cancelled",
      cancelled_by_customer: true,
    });
    expect((await admin.rpc("customer_cancel_booking", { token: token2 })).error?.hint).toBe("not_active");
    expect(await must(admin.rpc("manage_details", { token: token2 }))).toMatchObject({ status: "cancelled", can_change: false });
  });

  test("no changes within 2 hours of the booking", async () => {
    const { createHash } = await import("node:crypto");
    const token = "ab".repeat(32);
    const soon = new Date(Date.now() + 90 * 60_000).toISOString();
    await must(
      admin.from("bookings").insert({
        account_id: B.accountId, branch_id: B.branchId, customer_id: B.customerId, service_id: B.serviceId,
        starts_at: soon, ends_at: new Date(Date.parse(soon) + 30 * 60_000).toISOString(), source: "online",
        manage_token_hash: `\\x${createHash("sha256").update(token).digest("hex")}`,
      }),
    );
    expect(await must(admin.rpc("manage_details", { token }))).toMatchObject({ can_change: false });
    expect((await admin.rpc("customer_cancel_booking", { token })).error?.hint).toBe("too_late");
    expect((await admin.rpc("customer_move_booking", { token, new_start: at("16:00") })).error?.hint).toBe("too_late");
  });

  test("bookings the owner made have no link", async () => {
    expect((await must(admin.from("bookings").select("manage_token_hash").eq("id", B.bookingId).single())).manage_token_hash).toBeNull();
  });
});
