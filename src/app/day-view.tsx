import Link from "next/link";
import { dayLabel, formatTime, istDate, showTime, toUtc } from "@/lib/booking";
import { assignLanes, busyShare, minutesOnDay, showDuration, toMinutes, type Span } from "@/lib/calendar";
import { DEFAULT_HOURS } from "@/lib/hours";
import type { requireSalon } from "@/lib/salon";
import { SwipeDays } from "./swipe-days";

type Salon = Awaited<ReturnType<typeof requireSalon>>;
type Item = Span & { id: string; kind: "booking" | "held"; status: string; source: string; name: string; service: string; starts_at: string; ends_at: string };

const PX_PER_MINUTE = 1.4; // one hour = 84px, so a 30-minute booking has room for name and service
const STYLE: Record<string, string> = {
  booked: "border-brand bg-purple-50 text-zinc-900",
  online: "border-blue-600 bg-blue-50 text-zinc-900",
  done: "border-green-600 bg-green-50 text-zinc-900",
  no_show: "border-red-400 bg-red-50 text-zinc-600",
  held: "border-dashed border-amber-500 bg-amber-50 text-amber-900",
};

function shiftDay(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

// "10:00" -> "10 AM", "13:30" -> "1:30 PM"
function hourLabel(minutes: number): string {
  const hhmm = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return formatTime(hhmm).replace(":00", "");
}

// One Indian day as a timeline, like a calendar app: opening hours, break, bookings as blocks sized by length.
export async function DayView({ supabase, salon, date }: Pick<Salon, "supabase" | "salon"> & { date: string }) {
  const branch = salon.branches[0];
  const today = istDate(0);
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  // Look back by the longest possible booking, so one that started the evening before is included.
  const from = new Date(toUtc(date, "00:00").getTime() - 600 * 60_000).toISOString();
  const to = toUtc(shiftDay(date, 1), "00:00").toISOString();

  const [bookings, held, hours, dayOff] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, starts_at, ends_at, status, source, customers(name), services(name)")
      .eq("branch_id", branch?.id ?? "")
      .in("status", ["booked", "done", "no_show"])
      .gt("starts_at", from)
      .lt("starts_at", to)
      .limit(300),
    supabase.rpc("held_times", { from_time: from, to_time: to }),
    supabase.from("branch_hours").select("weekday, opens, closes").eq("branch_id", branch?.id ?? ""),
    supabase.from("closed_dates").select("note").eq("branch_id", branch?.id ?? "").eq("day", date).maybeSingle(),
  ]);
  if (bookings.error || held.error || hours.error) throw new Error("Could not load the day.", { cause: bookings.error ?? held.error ?? hours.error });

  const rows = bookings.data as unknown as { id: string; starts_at: string; ends_at: string; status: string; source: string; customers: { name: string } | null; services: { name: string } | null }[];
  const items: Item[] = [
    ...rows.map((b) => ({ id: b.id, kind: "booking" as const, status: b.status, source: b.source, name: b.customers?.name ?? "Customer", service: b.services?.name ?? "Service", starts_at: b.starts_at, ends_at: b.ends_at })),
    ...(held.data as { starts_at: string; ends_at: string; branch_id: string }[])
      .filter((h) => h.branch_id === branch?.id)
      .map((h, i) => ({ id: `held-${i}`, kind: "held" as const, status: "held", source: "online", name: "Time held", service: "Waiting for email", starts_at: h.starts_at, ends_at: h.ends_at })),
  ]
    .map((b) => ({ ...b, start: minutesOnDay(date, b.starts_at), end: minutesOnDay(date, b.ends_at) }))
    .filter((b) => b.end > 0 && b.start < 1440);

  const closed = dayOff.data !== null;
  const hoursSaved = hours.data.length > 0;
  const dayHours = (hoursSaved ? hours.data : DEFAULT_HOURS).find((h) => h.weekday === weekday);
  const open: Span | null = dayHours && !closed ? { start: toMinutes(dayHours.opens), end: toMinutes(dayHours.closes) } : null;
  const breakTime: Span | null = branch?.break_start && branch.break_end ? { start: toMinutes(branch.break_start), end: toMinutes(branch.break_end) } : null;
  const share = busyShare(items.filter((b) => b.status !== "no_show"), open, breakTime);

  // Show opening hours (or 9 AM–9 PM on a day off), stretched to fit any booking outside them, in whole hours.
  const first = Math.max(0, Math.floor(Math.min(open?.start ?? 540, ...items.map((b) => b.start)) / 60) * 60);
  const last = Math.min(1440, Math.ceil(Math.max(open?.end ?? 1260, ...items.map((b) => b.end)) / 60) * 60);
  const y = (minutes: number) => (Math.min(Math.max(minutes, first), last) - first) * PX_PER_MINUTE;
  const hourMarks = Array.from({ length: (last - first) / 60 + 1 }, (_, i) => first + i * 60);
  const nowMinutes = date === today ? minutesOnDay(date, new Date().toISOString()) : null;
  const level = share.percent >= 80 ? "Packed" : share.percent >= 40 ? "Busy" : "Quiet";

  return (
    <SwipeDays prev={`/?view=day&date=${shiftDay(date, -1)}`} next={`/?view=day&date=${shiftDay(date, 1)}`}>
      <nav className="flex items-center justify-between gap-2" aria-label="Change day">
        <Link href={`/?view=day&date=${shiftDay(date, -1)}`} className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-300 bg-white text-xl" aria-label="Previous day">
          ‹
        </Link>
        <div className="text-center">
          <p className={`font-semibold ${date === today ? "text-brand" : ""}`}>{dayLabel(date, today, istDate(1))}</p>
          {date !== today && (
            <Link href="/?view=day#now" className="text-sm text-zinc-700 underline">
              Back to today
            </Link>
          )}
        </div>
        <Link href={`/?view=day&date=${shiftDay(date, 1)}`} className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-300 bg-white text-xl" aria-label="Next day">
          ›
        </Link>
      </nav>

      {open ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{level} day</span>
            <span className="text-sm text-zinc-600">
              {showDuration(share.bookedMinutes)} booked of {showDuration(share.openMinutes)}
            </span>
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-zinc-100" role="img" aria-label={`${share.percent}% of open time booked`}>
            <div
              className={`h-full rounded-full ${share.percent >= 80 ? "bg-red-600" : share.percent >= 40 ? "bg-amber-500" : "bg-green-600"}`}
              style={{ width: `${Math.min(100, share.percent)}%` }}
            />
          </div>
          <p className="mt-1 text-sm text-zinc-600">
            {share.percent}% full · open {hourLabel(open.start)}–{hourLabel(open.end)}
            {breakTime && ` · break ${hourLabel(breakTime.start)}`}
          </p>
          {!hoursSaved && (
            <p className="mt-1 text-sm text-amber-800">
              Suggested hours.{" "}
              <Link href="/settings" className="underline">
                Set your opening hours
              </Link>
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-zinc-200 bg-zinc-100 p-4 text-zinc-700">
          {closed ? `Day off${dayOff.data?.note ? `: ${dayOff.data.note}` : ""}.` : "Closed on this weekday."} You can still add bookings.
        </p>
      )}

      <div className="relative rounded-xl border border-zinc-200 bg-white" style={{ height: y(last) + 16 }}>
        {/* Closed time before opening and after closing, shaded grey. */}
        {open && open.start > first && <div className="absolute inset-x-0 top-2 bg-zinc-100" style={{ height: y(open.start) }} />}
        {open && open.end < last && <div className="absolute inset-x-0 bg-zinc-100" style={{ top: y(open.end) + 8, height: y(last) - y(open.end) }} />}
        {breakTime && (
          <div className="absolute left-14 right-0 flex items-center bg-[repeating-linear-gradient(45deg,#f4f4f5,#f4f4f5_6px,#e4e4e7_6px,#e4e4e7_12px)] px-2 text-xs font-medium text-zinc-600" style={{ top: y(breakTime.start) + 8, height: y(breakTime.end) - y(breakTime.start) }}>
            Break
          </div>
        )}
        {hourMarks.map((m) => (
          <div key={m} className="absolute inset-x-0 flex items-start" style={{ top: y(m) + 8 }} aria-hidden>
            <span className="-mt-2 w-14 shrink-0 pr-2 text-right text-xs text-zinc-500">{hourLabel(m)}</span>
            <span className="flex-1 border-t border-zinc-200" />
          </div>
        ))}
        {nowMinutes !== null && nowMinutes >= first && nowMinutes <= last && (
          <div id="now" className="absolute left-12 right-0 z-10 flex scroll-mt-40 items-center" style={{ top: y(nowMinutes) + 8 }} aria-hidden>
            <span className="-ml-1 h-2.5 w-2.5 rounded-full bg-red-600" />
            <span className="flex-1 border-t-2 border-red-600" />
          </div>
        )}
        <ul aria-label="Bookings on this day">
          {assignLanes(items).map((b) => {
            const style = STYLE[b.kind === "held" ? "held" : b.status === "booked" && b.source === "online" ? "online" : b.status] ?? STYLE.booked;
            const height = Math.max(y(b.end) - y(b.start) - 2, 22);
            const label = `${showTime(b.starts_at)}–${showTime(b.ends_at)}, ${b.name}, ${b.service}${b.status === "done" ? ", came" : b.status === "no_show" ? ", didn't come" : ""}`;
            const body = (
              <>
                <span className={`block truncate font-medium ${b.status === "no_show" ? "line-through" : ""}`}>
                  {b.status === "done" && "✓ "}
                  {b.name}
                </span>
                {height >= 36 && <span className="block truncate text-xs">{showTime(b.starts_at)} · {b.service}</span>}
              </>
            );
            const className = `absolute block overflow-hidden rounded-md border border-l-4 px-2 py-0.5 text-sm leading-tight ${style}`;
            const position = { top: y(b.start) + 9, height, left: `calc(3.5rem + (100% - 3.75rem) * ${b.lane / b.lanes})`, width: `calc((100% - 3.75rem) / ${b.lanes} - 2px)` };
            return (
              <li key={b.id}>
                {b.kind === "held" ? (
                  <div className={className} style={position} aria-label={label}>
                    {body}
                  </div>
                ) : (
                  <Link href={`/bookings/${b.id}`} className={className} style={position} aria-label={label}>
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {items.length === 0 && <p className="text-center text-zinc-600">No bookings on this day.</p>}
    </SwipeDays>
  );
}
