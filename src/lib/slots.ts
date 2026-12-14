// Free times for the public booking page. The database checks again when the customer books.
import { TIME_SLOTS, clashes, istDate, toUtc } from "./booking";
import type { DayHours } from "./hours";

export const DAYS_AHEAD = 14;

// The next 14 Indian days with their weekday (0 = Sunday), starting today.
export function bookingDays(now = new Date()): { date: string; weekday: number }[] {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = istDate(i, now);
    return { date, weekday: new Date(`${date}T12:00:00Z`).getUTCDay() };
  });
}

// Every 15-minute start time on that day where the whole service fits inside opening hours,
// starts in the future and overlaps no busy booking.
export function freeTimes(input: {
  date: string;
  hours: DayHours | undefined;
  lengthMinutes: number;
  busy: { starts_at: string; ends_at: string }[];
  now?: Date;
}): string[] {
  const { date, hours, lengthMinutes, busy, now = new Date() } = input;
  if (!hours) return [];
  const closing = toUtc(date, hours.closes);
  const busyTimes = busy.map((b) => [new Date(b.starts_at), new Date(b.ends_at)] as const);
  return [...TIME_SLOTS, "23:00"].filter((t) => {
    if (t < hours.opens) return false;
    const start = toUtc(date, t);
    const end = new Date(start.getTime() + lengthMinutes * 60_000);
    if (start <= now || end > closing) return false;
    return !busyTimes.some(([s, e]) => clashes(start, end, s, e));
  });
}
