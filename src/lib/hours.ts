// Opening hours: one entry per open weekday (0 = Sunday ... 6 = Saturday). Closed days have no entry.
import { everyMinutes } from "./booking";
import type { Result } from "./validation";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type DayHours = { weekday: number; opens: string; closes: string };

// Suggested hours before the owner saves any: Monday to Saturday, 10:00 AM to 8:00 PM.
export const DEFAULT_HOURS: DayHours[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: "10:00", closes: "20:00" }));

// Opening hours can still be set to the quarter hour (e.g. 10:15 AM); only booking times are every 30 minutes.
export const OPENING_TIMES = everyMinutes(15);
export const CLOSING_TIMES = [...OPENING_TIMES.slice(1), "23:00"];

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Reads the hours form: open-<day> ("on" if ticked), opens-<day>, closes-<day>.
export function parseHours(get: (name: string) => string): Result<DayHours[]> {
  const days: DayHours[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    if (get(`open-${weekday}`) !== "on") continue;
    const opens = get(`opens-${weekday}`);
    const closes = get(`closes-${weekday}`);
    if (!HHMM.test(opens) || !HHMM.test(closes)) {
      return { ok: false, error: `Please pick opening and closing times for ${WEEKDAYS[weekday]}.` };
    }
    if (closes <= opens) return { ok: false, error: `${WEEKDAYS[weekday]}: closing time must be after opening time.` };
    days.push({ weekday, opens, closes });
  }
  return { ok: true, value: days };
}
