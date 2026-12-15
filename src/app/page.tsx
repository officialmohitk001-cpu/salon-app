import Link from "next/link";
import { dayLabel, groupByDay, hasStarted, istDate, showTime, toUtc } from "@/lib/booking";
import { requireSalon } from "@/lib/salon";
import { DayView } from "./day-view";

const DAYS_SHOWN = 8; // today + next 7 days
const MAX_ROWS = 500;

type Row = {
  kind?: "held";
  id: string;
  starts_at: string;
  ends_at: string;
  note: string | null;
  status: string;
  source: string;
  cancelled_by_customer?: boolean;
  customer_moves?: number;
  customers: { name: string } | null;
  services: { name: string } | null;
};

export default async function Home({ searchParams }: PageProps<"/">) {
  const { view, date } = await searchParams;
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  const today = istDate(0);
  const tomorrow = istDate(1);

  const header = (
    <>
      <div>
        <h1 className="text-2xl font-semibold">{salon.name}</h1>
        {branch && <p className="text-zinc-600">{branch.name} branch</p>}
      </div>
      <Link
        href="/bookings/new"
        className="flex h-12 items-center justify-center rounded-lg bg-brand px-4 font-medium text-white"
      >
        + New booking
      </Link>
      <ViewSwitch day={view === "day"} />
    </>
  );
  if (view === "day") {
    const day = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : today;
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
        {header}
        <DayView supabase={supabase} salon={salon} date={day} />
      </main>
    );
  }

  const from = toUtc(today, "00:00").toISOString();
  const to = toUtc(istDate(DAYS_SHOWN), "00:00").toISOString();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, starts_at, ends_at, note, status, source, cancelled_by_customer, customer_moves, customers(name), services(name)")
    .or("status.in.(booked,done,no_show),cancelled_by_customer.eq.true")
    .gte("starts_at", from)
    .lt("starts_at", to)
    .order("starts_at")
    .limit(MAX_ROWS);
  if (error) throw new Error("Could not load bookings.", { cause: error });
  // Times held by online requests waiting for the customer's email. No names until they confirm.
  const held = await supabase.rpc("held_times", { from_time: from, to_time: to });
  if (held.error) throw new Error("Could not load bookings.", { cause: held.error });
  const heldRows: Row[] = (held.data as { starts_at: string; ends_at: string }[])
    .filter((h) => Date.parse(h.starts_at) >= Date.parse(from))
    .map((h, i) => ({ kind: "held", id: `held-${i}`, starts_at: h.starts_at, ends_at: h.ends_at, note: null, status: "held", source: "online", customers: null, services: null }));
  const rows = [...(data as unknown as Row[]), ...heldRows].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const days = groupByDay(rows);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      {header}

      {days[0]?.date !== today && (
        <section className="flex flex-col gap-2">
          <DayHeading label={dayLabel(today, today, tomorrow)} count={0} isToday />
          <p className="rounded-xl border border-zinc-200 bg-white p-4 text-zinc-600">No bookings today.</p>
        </section>
      )}
      {days.map((day) => (
        <section key={day.date} className="flex flex-col gap-2">
          <DayHeading label={dayLabel(day.date, today, tomorrow)} count={day.items.filter((b) => b.kind !== "held" && b.status !== "cancelled").length} isToday={day.date === today} />
          <ul className="flex flex-col gap-2">
            {day.items.map((b) =>
              b.kind === "held" ? (
                <li key={b.id} className="flex gap-3 rounded-xl border border-dashed border-amber-400 bg-amber-50 p-3 text-amber-900">
                  <Times start={b.starts_at} end={b.ends_at} />
                  <p className="self-center text-sm">Time held: online request waiting for the customer&apos;s email</p>
                </li>
              ) : (
                <li key={b.id}>
                  <Link
                    href={`/bookings/${b.id}`}
                    className={`flex gap-3 rounded-xl border border-l-4 border-zinc-200 p-3 ${
                      b.status === "cancelled" ? "border-l-zinc-300 bg-zinc-50 text-zinc-500" : b.source === "online" ? "border-l-blue-600 bg-white" : "border-l-brand bg-white"
                    }`}
                  >
                    <Times start={b.starts_at} end={b.ends_at} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        <span className="truncate">{b.customers?.name ?? "Customer"}</span>
                        {b.status === "booked" && hasStarted(b.starts_at) && (
                          <span className="rounded bg-amber-50 px-2 text-xs font-medium text-amber-900">Mark visit</span>
                        )}
                        {b.status === "cancelled" && <span className="rounded bg-red-50 px-2 text-xs font-medium text-red-800">Cancelled by customer</span>}
                        {!!b.customer_moves && b.status !== "cancelled" && <span className="rounded bg-amber-50 px-2 text-xs font-medium text-amber-900">Moved by customer</span>}
                        {b.status === "done" && <span className="rounded bg-green-50 px-2 text-xs font-medium text-green-800">✓ Came</span>}
                        {b.status === "no_show" && <span className="rounded bg-red-50 px-2 text-xs font-medium text-red-800">✗ Didn&apos;t come</span>}
                        {b.source === "online" && (
                          <span className="rounded bg-blue-50 px-2 text-xs font-medium text-blue-900">Online</span>
                        )}
                      </p>
                      <p className="text-zinc-700">{b.services?.name ?? "Service"}</p>
                      {b.note && <p className="text-sm text-zinc-600">{b.note}</p>}
                    </div>
                  </Link>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
      {days.length === 0 && <p className="text-zinc-600">Nothing booked for the next 7 days either.</p>}
    </main>
  );
}

function DayHeading({ label, count, isToday }: { label: string; count: number; isToday: boolean }) {
  return (
    <h2 className="flex items-baseline justify-between gap-2">
      <span className={`text-lg font-semibold ${isToday ? "text-brand" : ""}`}>{label}</span>
      <span className="sr-only">, </span>
      <span className="text-sm text-zinc-600">
        {count} booking{count === 1 ? "" : "s"}
      </span>
    </h2>
  );
}

// Start time large so the day can be read at a glance; end time small underneath.
function Times({ start, end }: { start: string; end: string }) {
  return (
    <div className="w-20 shrink-0">
      <p className="font-semibold">{showTime(start)}</p>
      <p className="text-sm text-zinc-600">to {showTime(end)}</p>
    </div>
  );
}

// List of the next 7 days, or one day as a calendar timeline.
function ViewSwitch({ day }: { day: boolean }) {
  const tab = (active: boolean) => `flex h-11 flex-1 items-center justify-center rounded-md font-medium ${active ? "bg-white text-brand shadow-sm" : "text-zinc-700"}`;
  return (
    <nav className="flex gap-1 rounded-lg bg-zinc-200/70 p-1" aria-label="Bookings view">
      <Link href="/" className={tab(!day)} aria-current={day ? undefined : "page"}>
        List
      </Link>
      <Link href="/?view=day#now" className={tab(day)} aria-current={day ? "page" : undefined}>
        Day
      </Link>
    </nav>
  );
}
