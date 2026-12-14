// Free times for the public booking page. The database checks again when the customer books.
import { TIME_SLOTS, clashes, istDate, toUtc } from "./booking";
import type { DayHours } from "./hours";

export const DAYS_AHEAD = 7;

// The next 7 Indian days with their weekday (0 = Sunday), starting today.
export function bookingDays(now = new Date()): { date: string; weekday: number }[] {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = istDate(i, now);
    return { date, weekday: new Date(`${date}T12:00:00Z`).getUTCDay() };
  });
}

export type BreakTime = { start: string; end: string } | null;

// Online bookings need at least this much notice (also checked in the database).
export const NOTICE_MINUTES = 60;

// The daily break as a busy time on that day, so it can be treated like any other busy time.
export function breakAsBusy(date: string, breakTime: BreakTime): { starts_at: string; ends_at: string }[] {
  return breakTime ? [{ starts_at: toUtc(date, breakTime.start).toISOString(), ends_at: toUtc(date, breakTime.end).toISOString() }] : [];
}

// Every 30-minute start time on that day where the whole service fits inside opening hours, avoids the daily break,
// is at least NOTICE_MINUTES away and overlaps no busy booking. A day off has no times.
export function freeTimes(input: {
  date: string;
  hours: DayHours | undefined;
  lengthMinutes: number;
  busy: { starts_at: string; ends_at: string }[];
  breakTime?: BreakTime;
  closed?: boolean;
  now?: Date;
}): string[] {
  const { date, hours, lengthMinutes, busy, breakTime = null, closed = false, now = new Date() } = input;
  if (!hours || closed) return [];
  const closing = toUtc(date, hours.closes);
  const earliest = new Date(now.getTime() + NOTICE_MINUTES * 60_000);
  const busyTimes = [...busy, ...breakAsBusy(date, breakTime)].map((b) => [new Date(b.starts_at), new Date(b.ends_at)] as const);
  return TIME_SLOTS.filter((t) => {
    if (t < hours.opens) return false;
    const start = toUtc(date, t);
    const end = new Date(start.getTime() + lengthMinutes * 60_000);
    if (start < earliest || end > closing) return false;
    return !busyTimes.some(([s, e]) => clashes(start, end, s, e));
  });
}
