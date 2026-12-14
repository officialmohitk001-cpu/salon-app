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

// Every 15 minutes from 6:00 AM to 10:45 PM.
export const TIME_SLOTS = Array.from({ length: (23 - 6) * 4 }, (_, i) => {
  const minutes = 6 * 60 + i * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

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

// Two bookings clash if each starts before the other ends. Back-to-back (10:30 end, 10:30 start) is fine.
export function clashes(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export type BookingInput = {
  customerId: string | null;
  newCustomerName: string;
  serviceId: string;
  date: string;
  time: string;
  lengthMinutes: number;
  note: string | null;
};

export function parseBooking(
  input: Record<"customerId" | "newCustomerName" | "serviceId" | "date" | "time" | "lengthMinutes" | "note", string>,
  today = istDate(),
): Result<BookingInput> {
  if (!input.customerId && !input.newCustomerName) return { ok: false, error: "Please pick a customer or add a new one." };
  if (!input.serviceId) return { ok: false, error: "Please pick a service." };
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
  return {
    ok: true,
    value: {
      customerId: input.customerId || null,
      newCustomerName: input.newCustomerName,
      serviceId: input.serviceId,
      date: input.date,
      time: input.time,
      lengthMinutes: length,
      note: input.note || null,
    },
  };
}
