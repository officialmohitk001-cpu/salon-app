// Fills the TEST database with a ready-made demo salon for the mentor: past 14 days and next 21 days of bookings.
// Run: npm run demo:seed  (needs DEMO_EMAIL and DEMO_PASSWORD in .env.local). Safe to re-run: it resets only the
// demo salon's services, hours, customers and bookings, and moves the dates to start from today. Other salons are untouched.
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret, DEMO_EMAIL: email, DEMO_PASSWORD: password } = process.env;
if (!url || !secret || !email || !password) {
  console.error("Missing values in .env.local (Supabase keys, DEMO_EMAIL, DEMO_PASSWORD). Compare it with .env.example.");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false } });

function must<R extends { data: unknown; error: { message: string } | null }>(res: R, what: string): NonNullable<R["data"]> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as NonNullable<R["data"]>;
}

// Same pattern on every run (fixed seed), so the demo looks the same relative to today.
let seed = 20261216;
function rand(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(items: T[]): T => items[Math.floor(rand() * items.length)];
const chance = (p: number) => rand() < p;

// ---------- Dates in India time ----------
const now = new Date();
const DAY = 86_400_000;
const istDateOf = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const istToday = istDateOf(now);
const dateOf = (offset: number) => new Date(Date.parse(`${istToday}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10);
const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const at = (date: string, minutes: number) =>
  new Date(`${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00+05:30`);
const min = (a: Date, b: Date) => (a < b ? a : b);
const iso = (d: Date) => d.toISOString();

// ---------- Salon ----------
const SALON = "Glow Unisex Salon";
const BRANCH = {
  name: "Andheri West",
  phone: "+919820456712",
  address: "Shop 4, Sai Krupa Complex, Link Road, Andheri West, Mumbai 400053",
  break_start: "14:00",
  break_end: "14:30",
};
const OPEN = 10 * 60;
const CLOSE = (weekday: number) => (weekday === 0 ? 19 * 60 : 20 * 60); // Sunday closes at 7 PM
const CLOSED_WEEKDAY = 2; // Tuesday
const BREAK = [14 * 60, 14 * 60 + 30];
const HOLIDAY_OFFSET = 11;

type Who = "m" | "f" | "any";
const SERVICES: { name: string; minutes: number; rupees: number; who: Who; weight: number; active?: boolean }[] = [
  { name: "Haircut (Men)", minutes: 30, rupees: 250, who: "m", weight: 6 },
  { name: "Haircut (Women)", minutes: 60, rupees: 600, who: "f", weight: 5 },
  { name: "Beard trim & shape", minutes: 30, rupees: 150, who: "m", weight: 4 },
  { name: "Hair colour (global)", minutes: 90, rupees: 1800, who: "any", weight: 1 },
  { name: "Root touch-up", minutes: 60, rupees: 900, who: "f", weight: 1 },
  { name: "Hair spa", minutes: 60, rupees: 1200, who: "any", weight: 2 },
  { name: "Facial (clean-up)", minutes: 60, rupees: 1000, who: "f", weight: 2 },
  { name: "Eyebrow threading", minutes: 30, rupees: 80, who: "f", weight: 3 },
  { name: "Waxing (full arms)", minutes: 30, rupees: 350, who: "f", weight: 2 },
  { name: "Manicure & pedicure", minutes: 90, rupees: 1100, who: "f", weight: 1 },
  { name: "Keratin treatment", minutes: 120, rupees: 3500, who: "f", weight: 1 },
  { name: "Head massage", minutes: 30, rupees: 300, who: "any", weight: 1, active: false },
];

const CUSTOMERS: { name: string; who: "m" | "f"; email?: boolean; note?: string; regular?: boolean }[] = [
  { name: "Priya Sharma", who: "f", email: true, note: "Allergic to ammonia. Use ammonia-free colour only.", regular: true },
  { name: "Rahul Verma", who: "m", email: true, note: "Prefers evenings after 6 PM.", regular: true },
  { name: "Ananya Iyer", who: "f", email: true, regular: true },
  { name: "Vikram Singh", who: "m", regular: true },
  { name: "Sneha Patil", who: "f", email: true, note: "Same mobile as her son Aarav.", regular: true },
  { name: "Arjun Mehta", who: "m", email: true, regular: true },
  { name: "Kavya Nair", who: "f", note: "Sensitive skin. Patch test before any new facial.", regular: true },
  { name: "Farhan Shaikh", who: "m", note: "Usually takes beard trim with the haircut.", regular: true },
  { name: "Rohan Desai", who: "m", email: true },
  { name: "Pooja Joshi", who: "f", email: true },
  { name: "Aditya Kulkarni", who: "m" },
  { name: "Neha Gupta", who: "f", email: true },
  { name: "Karan Malhotra", who: "m", email: true },
  { name: "Isha Reddy", who: "f" },
  { name: "Siddharth Rao", who: "m" },
  { name: "Meera Pillai", who: "f", email: true, note: "Wedding in February. Plan a bridal trial in January." },
  { name: "Aman Khan", who: "m" },
  { name: "Riya Kapoor", who: "f", email: true },
  { name: "Divya Menon", who: "f" },
  { name: "Nikhil Jain", who: "m", email: true },
  { name: "Tanvi Shah", who: "f" },
  { name: "Harsh Agarwal", who: "m" },
  { name: "Simran Kaur", who: "f", email: true },
  { name: "Yash Chavan", who: "m" },
  { name: "Anjali Mishra", who: "f" },
  { name: "Aarav Patil", who: "m" }, // shares Sneha's mobile (families share phones)
];
const ERASED = { name: "Deepak Yadav", who: "m" as const };

const BOOKING_NOTES = ["Wants it shorter on the sides", "Will bring a reference photo", "First visit, came from Instagram", "Coming with a friend", "Running 10 minutes late, called ahead"];

// ---------- Owner login ----------
const users = must(await db.auth.admin.listUsers({ perPage: 1000 }), "list users").users;
let owner = users.find((u) => u.email === email.toLowerCase());
if (!owner) {
  owner = must(await db.auth.admin.createUser({ email, password, email_confirm: true }), "create login").user ?? undefined;
} else {
  must(await db.auth.admin.updateUserById(owner.id, { password }), "reset password");
}
if (!owner) throw new Error("Could not create the demo login.");
const ownerId = owner.id;

// ---------- Salon and branch (kept between runs, so the booking link and logo stay the same) ----------
const membership = must(await db.from("account_members").select("account_id").eq("user_id", ownerId).maybeSingle(), "find salon");
let accountId = membership?.account_id as string | undefined;
if (!accountId) {
  accountId = must(await db.from("accounts").insert({ name: SALON }).select("id").single(), "create salon").id as string;
  must(await db.from("account_members").insert({ account_id: accountId, user_id: ownerId }), "link owner");
}
must(await db.from("accounts").update({ name: SALON, show_address: true, show_phone: true }).eq("id", accountId), "salon details");

// Children first: bookings point at customers and services.
for (const table of ["booking_requests", "bookings", "customers", "services", "closed_dates", "branch_hours"]) {
  must(await db.from(table).delete().eq("account_id", accountId), `clear ${table}`);
}
const branchRow = must(await db.from("branches").select("id").eq("account_id", accountId).limit(1).maybeSingle(), "find branch");
let branchId = branchRow?.id as string | undefined;
if (branchId) {
  must(await db.from("branches").update(BRANCH).eq("id", branchId), "branch details");
} else {
  branchId = must(await db.from("branches").insert({ account_id: accountId, ...BRANCH }).select("id").single(), "create branch").id as string;
}

// ---------- Opening hours and a holiday ----------
const hours = [0, 1, 2, 3, 4, 5, 6]
  .filter((d) => d !== CLOSED_WEEKDAY)
  .map((weekday) => ({ account_id: accountId, branch_id: branchId, weekday, opens: "10:00", closes: CLOSE(weekday) === 19 * 60 ? "19:00" : "20:00" }));
must(await db.from("branch_hours").insert(hours), "opening hours");
let holidayOffset = HOLIDAY_OFFSET;
while (weekdayOf(dateOf(holidayOffset)) === CLOSED_WEEKDAY) holidayOffset++;
const holiday = dateOf(holidayOffset);
must(await db.from("closed_dates").insert({ account_id: accountId, branch_id: branchId, day: holiday, note: "Family function" }), "holiday");

// ---------- Services ----------
const serviceRows = must(
  await db
    .from("services")
    .insert(SERVICES.map((s) => ({ account_id: accountId, name: s.name, length_minutes: s.minutes, price_paise: s.rupees * 100, active: s.active ?? true })))
    .select("id, name"),
  "services",
);
const services = SERVICES.map((s) => ({ ...s, id: serviceRows.find((r) => r.name === s.name)!.id as string }));

// ---------- Customers ----------
const phoneFor = () => `+91${pick(["9", "8", "7"])}${String(Math.floor(rand() * 1e9)).padStart(9, "0")}`;
const sharedPhone = phoneFor();
const customerInput = [...CUSTOMERS, ERASED].map((c, i) => {
  const [first, last] = c.name.toLowerCase().split(" ");
  const joined = new Date(now.getTime() - (30 + Math.floor(rand() * 150)) * DAY);
  return {
    account_id: accountId,
    name: c.name,
    phone: c.name === "Sneha Patil" || c.name === "Aarav Patil" ? sharedPhone : phoneFor(),
    email: "email" in c && c.email ? `${first}.${last}${i % 3 === 0 ? Math.floor(rand() * 90 + 10) : ""}@example.com` : null,
    note: ("note" in c && c.note) || null,
    consent_at: iso(joined),
    consent_purpose: "Added by the salon with the customer's agreement: name and mobile number stored to manage bookings",
    created_at: iso(joined),
  };
});
const customerRows = must(await db.from("customers").insert(customerInput).select("id, name, email"), "customers");
const people = [...CUSTOMERS, ERASED].map((c) => {
  const row = customerRows.find((r) => r.name === c.name)!;
  return { ...c, id: row.id as string, hasEmail: !!row.email };
});
const erasedPerson = people.find((p) => p.name === ERASED.name)!;
const regularPool = people.flatMap((p) => (p === erasedPerson ? [] : Array("regular" in p && p.regular ? 4 : 1).fill(p)));

function serviceFor(who: "m" | "f") {
  const pool = services.filter((s) => (s.active ?? true) && (s.who === "any" || s.who === who)).flatMap((s) => Array(s.weight).fill(s));
  return pick(pool) as (typeof services)[number];
}

// ---------- Bookings ----------
type Plan = {
  customer: (typeof people)[number];
  service: (typeof services)[number];
  start: Date;
  end: Date;
  status: "booked" | "done" | "no_show" | "cancelled";
  source: "owner" | "online";
  note: string | null;
  createdAt: Date;
  movedFrom?: { start: Date; end: Date; at: Date; byCustomer: boolean };
  statusAt?: Date;
  cancelledByCustomer?: boolean;
};
const plans: Plan[] = [];

for (let offset = -14; offset <= 21; offset++) {
  const date = dateOf(offset);
  const weekday = weekdayOf(date);
  if (weekday === CLOSED_WEEKDAY || date === holiday) continue;
  // Weekends busy, Friday fairly busy, weekdays lighter; one quiet day each week.
  // Upcoming days are kept lighter so the customer booking page shows plenty of free times.
  const fill = (weekday === 6 || weekday === 0 ? 0.72 : weekday === 5 ? 0.55 : offset % 7 === 3 ? 0.18 : 0.38) * (offset >= 0 ? 0.45 : 1);
  let t = OPEN;
  while (t < CLOSE(weekday)) {
    if (t >= BREAK[0] && t < BREAK[1]) { t = BREAK[1]; continue; }
    const customer = offset < 0 && chance(0.06) && !plans.some((p) => p.customer === erasedPerson) ? erasedPerson : (pick(regularPool) as (typeof people)[number]);
    const service = serviceFor(customer.who);
    const fits = t + service.minutes <= CLOSE(weekday) && !(t < BREAK[1] && t + service.minutes > BREAK[0]);
    if (!fits || !chance(fill)) { t += 30; continue; }
    const start = at(date, t);
    const end = at(date, t + service.minutes);
    const online = customer.hasEmail && chance(0.3);
    const createdAt = min(new Date(start.getTime() - (1 + Math.floor(rand() * 6)) * DAY - Math.floor(rand() * 8) * 3_600_000), new Date(now.getTime() - (1 + Math.floor(rand() * 72)) * 3_600_000));
    let status: Plan["status"] = "booked";
    if (end < now) status = chance(0.08) ? "cancelled" : chance(0.08) ? "no_show" : "done";
    else if (chance(0.05)) status = "cancelled";
    const statusAt = status === "done" || status === "no_show"
      ? min(new Date(end.getTime() + Math.floor(rand() * 40) * 60_000), now)
      : status === "cancelled" ? new Date(createdAt.getTime() + (min(start, now).getTime() - createdAt.getTime()) * rand()) : undefined;
    plans.push({ customer, service, start, end, status, source: online ? "online" : "owner", note: chance(0.1) ? pick(BOOKING_NOTES) : null, createdAt, statusAt });
    t += service.minutes;
  }
}

// A few bookings were moved by the owner (history shows "moved from ... to ...").
for (const p of plans.filter((x) => x.status !== "cancelled" && x.source === "owner" && chance(0.07))) {
  const earlier = new Date(p.start.getTime() - 60 * 60_000);
  const fromEnd = new Date(earlier.getTime() + p.service.minutes * 60_000);
  if (earlier.getTime() < p.createdAt.getTime() + DAY) continue;
  p.movedFrom = { start: earlier, end: fromEnd, at: new Date(p.createdAt.getTime() + (min(earlier, now).getTime() - p.createdAt.getTime()) / 2), byCustomer: false };
}
// Upcoming online bookings: one cancelled by the customer, one moved by the customer.
const upcomingOnline = plans.filter((p) => p.source === "online" && p.status === "booked" && p.start.getTime() > now.getTime() + 2 * DAY);
if (upcomingOnline[0]) {
  Object.assign(upcomingOnline[0], { createdAt: new Date(now.getTime() - 3 * DAY), status: "cancelled", cancelledByCustomer: true, statusAt: new Date(now.getTime() - 5 * 3_600_000) });
}
if (upcomingOnline[1]) {
  const p = upcomingOnline[1];
  p.createdAt = new Date(now.getTime() - 3 * DAY);
  p.movedFrom = { start: new Date(p.start.getTime() + DAY), end: new Date(p.end.getTime() + DAY), at: new Date(now.getTime() - 26 * 3_600_000), byCustomer: true };
}
// Today: the latest booking that has already started is left unmarked, so "Mark visit" shows.
const startedToday = plans.filter((p) => istDateOf(p.start) === istToday && p.start < now && p.status !== "cancelled");
const unmarked = startedToday[startedToday.length - 1];
if (unmarked) { unmarked.status = "booked"; unmarked.statusAt = undefined; }
// Two chairs: one busy Saturday has two bookings at the same time (the day view shows them side by side).
const saturday = plans.find((p) => p.start > now && weekdayOf(istDateOf(p.start)) === 6 && p.status === "booked");
if (saturday) {
  const customer = people.find((c) => c.name === "Arjun Mehta")!;
  const service = services.find((s) => s.name === "Haircut (Men)")!;
  plans.push({ customer, service, start: saturday.start, end: new Date(saturday.start.getTime() + 30 * 60_000), status: "booked", source: "owner", note: "Second chair", createdAt: new Date(now.getTime() - 2 * DAY) });
}

const bookingRows = must(
  await db
    .from("bookings")
    .insert(
      plans.map((p) => ({
        account_id: accountId,
        branch_id: branchId,
        customer_id: p.customer.id,
        service_id: p.service.id,
        starts_at: iso(p.start),
        ends_at: iso(p.end),
        note: p.note,
        status: p.status,
        source: p.source,
        cancelled_by_customer: !!p.cancelledByCustomer,
        customer_moves: p.movedFrom?.byCustomer ? 1 : 0,
      })),
    )
    .select("id"),
  "bookings",
);

// The database stamps "created now" on insert; set the real creation time and creator (online bookings have none).
for (let i = 0; i < plans.length; i += 25) {
  await Promise.all(
    plans.slice(i, i + 25).map((p, j) =>
      db.from("bookings").update({ created_at: iso(p.createdAt), created_by: p.source === "owner" ? ownerId : null }).eq("id", bookingRows[i + j].id)
        .then((res) => must(res, "booking creator")),
    ),
  );
}

// History in plain words: booked, moved, then came / didn't come / cancelled, at believable times.
must(await db.from("booking_history").delete().eq("account_id", accountId), "clear history");
const history = plans.flatMap((p, i) => {
  const booking_id = bookingRows[i].id;
  const base = { account_id: accountId, booking_id };
  const first = p.movedFrom ?? { start: p.start, end: p.end };
  const rows: Record<string, unknown>[] = [
    { ...base, changed_at: iso(p.createdAt), changed_by: p.source === "owner" ? ownerId : null, new_starts_at: iso(first.start), new_ends_at: iso(first.end), new_status: "booked" },
  ];
  if (p.movedFrom) {
    rows.push({
      ...base, changed_at: iso(p.movedFrom.at), changed_by: p.movedFrom.byCustomer ? null : ownerId,
      old_starts_at: iso(p.movedFrom.start), new_starts_at: iso(p.start), old_ends_at: iso(p.movedFrom.end), new_ends_at: iso(p.end),
      old_status: "booked", new_status: "booked",
    });
  }
  if (p.status !== "booked" && p.statusAt) {
    rows.push({
      ...base, changed_at: iso(p.statusAt), changed_by: p.cancelledByCustomer ? null : ownerId,
      old_starts_at: iso(p.start), new_starts_at: iso(p.start), old_ends_at: iso(p.end), new_ends_at: iso(p.end),
      old_status: "booked", new_status: p.status,
    });
  }
  return rows;
});
for (let i = 0; i < history.length; i += 200) must(await db.from("booking_history").insert(history.slice(i, i + 200)), "history");

// Erase one customer's personal details last (the database wipes name, mobile, email and note).
must(await db.from("customers").update({ erased_at: iso(new Date(now.getTime() - 3 * DAY)) }).eq("id", erasedPerson.id), "erase customer");

const slug = must(await db.from("accounts").select("slug").eq("id", accountId).single(), "booking link").slug;
const count = (s: string) => plans.filter((p) => p.status === s).length;
console.log(`Demo salon ready: ${SALON}`);
console.log(`Login: ${email} (password in .env.local as DEMO_PASSWORD)`);
console.log(`Customer booking page: /book/${slug}`);
console.log(`Bookings ${dateOf(-14)} to ${dateOf(21)}: ${plans.length} (came ${count("done")}, didn't come ${count("no_show")}, cancelled ${count("cancelled")}, upcoming/unmarked ${count("booked")}, online ${plans.filter((p) => p.source === "online").length})`);
console.log(`Holiday: ${holiday}. Closed every Tuesday. Break 2:00-2:30 PM.`);
