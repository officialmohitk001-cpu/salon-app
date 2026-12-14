import Link from "next/link";
import { dayLabel, groupByDay, istDate, showTime, toUtc } from "@/lib/booking";
import { requireSalon } from "@/lib/salon";
import { signOut } from "./login/actions";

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
  customers: { name: string } | null;
  services: { name: string } | null;
};

export default async function Home() {
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  const today = istDate(0);
  const tomorrow = istDate(1);

  const from = toUtc(today, "00:00").toISOString();
  const to = toUtc(istDate(DAYS_SHOWN), "00:00").toISOString();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, starts_at, ends_at, note, status, source, customers(name), services(name)")
    .in("status", ["booked", "done", "no_show"])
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
      <div>
        <h1 className="text-2xl font-semibold">{salon.name}</h1>
        {branch && <p className="text-zinc-600">{branch.name} branch</p>}
      </div>
      <Link
        href="/bookings/new"
        className="flex h-12 items-center justify-center rounded-lg bg-zinc-900 px-4 font-medium text-white"
      >
        New booking
      </Link>

      {days[0]?.date !== today && (
        <section>
          <h2 className="text-lg font-semibold">{dayLabel(today, today, tomorrow)}</h2>
          <p className="mt-2 text-zinc-600">No bookings today.</p>
        </section>
      )}
      {days.map((day) => (
        <section key={day.date} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{dayLabel(day.date, today, tomorrow)}</h2>
          <ul className="flex flex-col gap-2">
            {day.items.map((b) =>
              b.kind === "held" ? (
                <li key={b.id} className="rounded-xl border border-dashed border-amber-300 p-3 text-amber-900">
                  <p className="font-medium">
                    {showTime(b.starts_at)}–{showTime(b.ends_at)}
                  </p>
                  <p className="text-sm">Time held: online request waiting for the customer&apos;s email</p>
                </li>
              ) : (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="block rounded-xl border border-zinc-200 p-3">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {showTime(b.starts_at)}–{showTime(b.ends_at)}
                    {b.source === "online" && (
                      <span className="rounded bg-blue-50 px-2 text-sm font-normal text-blue-900">Online</span>
                    )}
                  </p>
                  <p>
                    {b.customers?.name ?? "Customer"} · {b.services?.name ?? "Service"}
                  </p>
                  {b.note && <p className="text-sm text-zinc-600">{b.note}</p>}
                </Link>
              </li>
              ),
            )}
          </ul>
        </section>
      ))}
      {days.length === 0 && <p className="text-zinc-600">Nothing booked for the next 7 days either.</p>}

      <div className="mt-auto flex flex-col gap-3 pt-4">
        <div className="grid grid-cols-3 gap-2">
          <Link href="/customers" className="flex h-12 items-center justify-center rounded-lg border border-zinc-300 font-medium">
            Customers
          </Link>
          <Link href="/services" className="flex h-12 items-center justify-center rounded-lg border border-zinc-300 font-medium">
            Services
          </Link>
          <Link href="/settings" className="flex h-12 items-center justify-center rounded-lg border border-zinc-300 font-medium">
            Settings
          </Link>
        </div>
        <form action={signOut}>
          <button type="submit" className="h-12 w-full rounded-lg border border-zinc-300 font-medium">
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
