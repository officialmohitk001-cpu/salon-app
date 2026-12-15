// Booking dates and times. The salon works in Indian time (no daylight saving), stored in the database as UTC.
import { type Result } from "./validation";

const IST = "Asia/Kolkata";

// "2026-12-14" for today in India, or a number of days from it.
export function istDate(daysFromToday = 0, now = new Date()): string {
  const shifted = new Date(now.getTime() + daysFromToday * 86_400_000);
  return shifted.toLocaleDateString("en-CA", { timeZone: IST });
}

// "2026-12-14" -> "14/12/2026"
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

// "13:30" -> "1:30 PM"
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Booking start times: every 30 minutes from 6:00 AM to 10:30 PM.
export const TIME_SLOTS = everyMinutes(30);

// "06:00", then every step minutes, up to (not including) 11:00 PM.
export function everyMinutes(step: number): string[] {
  return Array.from({ length: ((23 - 6) * 60) / step }, (_, i) => {
    const minutes = 6 * 60 + i * step;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });
}

// Indian date + time -> stored UTC time.
export function toUtc(isoDate: string, hhmm: string): Date {
  return new Date(`${isoDate}T${hhmm}:00+05:30`);
}

// Stored UTC time -> Indian "14/12/2026" and "1:30 PM".
export function showDate(utc: string | Date): string {
  return formatDate(new Date(utc).toLocaleDateString("en-CA", { timeZone: IST }));
}
export function showTime(utc: string | Date): string {
  const hhmm = new Date(utc).toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit" });
  return formatTime(hhmm);
}

// Stored UTC time -> the Indian day it falls on, "2026-12-14".
export function istDay(utc: string | Date): string {
  return new Date(utc).toLocaleDateString("en-CA", { timeZone: IST });
}

// "2026-12-14" -> "Today · Mon 14/12/2026"
export function dayLabel(isoDate: string, today: string, tomorrow: string): string {
  const weekday = new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const prefix = isoDate === today ? "Today · " : isoDate === tomorrow ? "Tomorrow · " : "";
  return `${prefix}${weekday} ${formatDate(isoDate)}`;
}

// Bookings already in time order -> one group per Indian day, in the same order.
export function groupByDay<T extends { starts_at: string }>(rows: T[]): { date: string; items: T[] }[] {
  const groups: { date: string; items: T[] }[] = [];
  for (const row of rows) {
    const date = istDay(row.starts_at);
    const last = groups.at(-1);
    if (last?.date === date) last.items.push(row);
    else groups.push({ date, items: [row] });
  }
  return groups;
}

// Time slots split into the parts of the day, for time buttons.
export function timeGroups(slots: string[] = TIME_SLOTS): { label: string; times: string[] }[] {
  return [
    { label: "Morning", times: slots.filter((t) => t < "12:00") },
    { label: "Afternoon", times: slots.filter((t) => t >= "12:00" && t < "17:00") },
    { label: "Evening", times: slots.filter((t) => t >= "17:00") },
  ].filter((g) => g.times.length > 0);
}

// Would a booking of this length starting at hhmm on that Indian day overlap a busy time?
export function isBooked(date: string, hhmm: string, lengthMinutes: number, busy: { starts_at: string; ends_at: string }[]): boolean {
  const start = toUtc(date, hhmm);
  const end = new Date(start.getTime() + lengthMinutes * 60_000);
  return busy.some((b) => clashes(start, end, new Date(b.starts_at), new Date(b.ends_at)));
}

// Two bookings clash if each starts before the other ends. Back-to-back (10:30 end, 10:30 start) is fine.
export function clashes(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export type When = { date: string; time: string; lengthMinutes: number; note: string | null };

// Date, time, length and note: shared by new bookings and moved bookings.
export function parseWhen(
  input: Record<"date" | "time" | "lengthMinutes" | "note", string>,
  today = istDate(),
): Result<When> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(toUtc(input.date, "00:00").getTime())) {
    return { ok: false, error: "Please pick a date." };
  }
  const days = (toUtc(input.date, "00:00").getTime() - toUtc(today, "00:00").getTime()) / 86_400_000;
  if (days < -365 || days > 365) return { ok: false, error: "Please pick a date within a year from today." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return { ok: false, error: "Please pick a time." };
  const length = Number(input.lengthMinutes);
  if (!/^\d+$/.test(input.lengthMinutes) || length < 5 || length > 600) {
    return { ok: false, error: "Length must be a whole number of minutes, from 5 to 600." };
  }
  if (input.note.length > 500) return { ok: false, error: "The note is too long (500 letters at most)." };
  return { ok: true, value: { date: input.date, time: input.time, lengthMinutes: length, note: input.note || null } };
}

export type BookingInput = When & { customerId: string | null; newCustomerName: string; serviceId: string };

export function parseBooking(
  input: Record<"customerId" | "newCustomerName" | "serviceId" | "date" | "time" | "lengthMinutes" | "note", string>,
  today = istDate(),
): Result<BookingInput> {
  if (!input.customerId && !input.newCustomerName) return { ok: false, error: "Please pick a customer or add a new one." };
  if (!input.serviceId) return { ok: false, error: "Please pick a service." };
  const when = parseWhen(input, today);
  if (!when.ok) return when;
  return {
    ok: true,
    value: {
      customerId: input.customerId || null,
      newCustomerName: input.newCustomerName,
      serviceId: input.serviceId,
      ...when.value,
    },
  };
}

export type HistoryRow = {
  changed_at: string;
  old_starts_at: string | null;
  new_starts_at: string | null;
  old_ends_at: string | null;
  new_ends_at: string | null;
  old_status: string | null;
  new_status: string | null;
  // shortcut: null on a change is read as "the customer" (email link); also null if the owner's login was deleted, or for 0009's old pending clean-up. Add a changed_via column if that matters.
  changed_by?: string | null;
};

const at = (utc: string) => `${showDate(utc)}, ${showTime(utc)}`;

export function hasStarted(startsAt: string): boolean {
  return Date.parse(startsAt) <= Date.now();
}

const STATUS_WORDS: Record<string, string> = {
  cancelled: "Cancelled",
  done: "Marked as came",
  no_show: "Marked as didn't come",
  booked: "Visit mark removed",
};

// One history entry in plain words, e.g. "Moved from 10:30 AM to 11:00 AM on 14/12/2026".
export function historyText(h: HistoryRow): string {
  const text = historyWords(h);
  return h.old_status && h.changed_by === null ? `${text} by customer` : text;
}

function historyWords(h: HistoryRow): string {
  if (!h.old_status) return `Booked for ${at(h.new_starts_at!)}`;
  if (h.new_status !== h.old_status) return STATUS_WORDS[h.new_status ?? ""] ?? `Marked ${h.new_status}`;
  if (h.old_starts_at !== h.new_starts_at) {
    const from = h.old_starts_at!;
    const to = h.new_starts_at!;
    return showDate(from) === showDate(to)
      ? `Moved from ${showTime(from)} to ${showTime(to)} on ${showDate(to)}`
      : `Moved from ${at(from)} to ${at(to)}`;
  }
  const minutes = (new Date(h.new_ends_at!).getTime() - new Date(h.new_starts_at!).getTime()) / 60_000;
  return `Length changed to ${minutes} minutes`;
}

export type VisitRow = { starts_at: string; status: string };

// One word for each booking on a customer's history: what happened, or what's still to come.
export function visitLabel(b: VisitRow, now = Date.now()): "Came" | "Didn't come" | "Cancelled" | "Upcoming" | "Not marked" {
  if (b.status === "done") return "Came";
  if (b.status === "no_show") return "Didn't come";
  if (b.status === "cancelled") return "Cancelled";
  return Date.parse(b.starts_at) > now ? "Upcoming" : "Not marked";
}

// Totals for a customer's history, plus the date of their last visit.
export function visitSummary(rows: VisitRow[], now = Date.now()) {
  const count = (label: string) => rows.filter((b) => visitLabel(b, now) === label).length;
  const came = rows.filter((b) => b.status === "done").map((b) => b.starts_at).sort();
  return { came: came.length, noShow: count("Didn't come"), cancelled: count("Cancelled"), upcoming: count("Upcoming"), lastVisit: came.at(-1) ?? null };
}
