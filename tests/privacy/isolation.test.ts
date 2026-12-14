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
  const request = (over: Record<string, unknown> = {}) =>
    visitor.rpc("request_booking", {
      page_slug: slugA,
      service: A.serviceId,
      start_time: at("11:00"),
      customer_name: "Online Visitor",
      customer_phone: "+919811111111",
      customer_email: `visitor-${randomUUID()}@example.test`,
      ...over,
    });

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

  test("a valid request is saved as waiting, seen only by its salon", async () => {
    const id = await must(request());
    const own = await must(A.client.from("bookings").select("status, source").eq("id", id).single());
    expect(own).toEqual({ status: "pending", source: "online" });
    expect(await must(B.client.from("bookings").select("id").eq("id", id))).toEqual([]);
    const asVisitor = await visitor.from("bookings").select("id").eq("id", id);
    expect(asVisitor.error !== null || asVisitor.data?.length === 0).toBe(true); // refused or empty, never rows
  });

  test("busy times show only start and end", async () => {
    const busy = await must(visitor.rpc("busy_times", { page_slug: slugA, from_time: at("00:00"), to_time: at("23:59") }));
    expect(busy.length).toBeGreaterThan(0);
    for (const row of busy) expect(Object.keys(row).sort()).toEqual(["ends_at", "starts_at"]);
    const tooWide = await visitor.rpc("busy_times", { page_slug: slugA, from_time: at("00:00"), to_time: new Date(Date.now() + 40 * 86_400_000).toISOString() });
    expect(tooWide.error).not.toBeNull();
  });

  test.each([
    ["a time already taken", { start_time: at("11:15") }, "taken"],
    ["a past time", { start_time: new Date(Date.now() - 3_600_000).toISOString() }, "bad_time"],
    ["more than 14 days ahead", { start_time: new Date(Date.now() + 20 * 86_400_000).toISOString() }, "bad_time"],
    ["a time not on a 15-minute step", { start_time: at("12:10") }, "bad_time"],
    ["before opening", { start_time: at("09:30") }, "closed"],
    ["ending after closing", { start_time: at("18:45") }, "closed"],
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
    const { error } = await request({ service: B.serviceId, start_time: at("15:00") });
    expect(error?.hint).toBe("bad_service");
  });

  test("at most 3 online requests per phone per day", async () => {
    const phone = "+919822222222";
    for (const t of ["13:00", "13:30"]) expect((await request({ customer_phone: phone, start_time: at(t) })).error).toBeNull();
    // The first test's request used another phone, so this phone has 2 so far; one more is allowed, then refused.
    expect((await request({ customer_phone: phone, start_time: at("14:00") })).error).toBeNull();
    expect((await request({ customer_phone: phone, start_time: at("14:30") })).error?.hint).toBe("too_many");
  });

  test("a stranger cannot change an existing customer's record", async () => {
    // A's existing customer has phone +919800000000 and no email.
    expect((await request({ customer_phone: "+919800000000", customer_name: "Impostor", start_time: at("16:00") })).error).toBeNull();
    const original = await must(admin.from("customers").select("name, email").eq("id", A.customerId).single());
    expect(original).toEqual({ name: "Customer a", email: null });
  });
});
