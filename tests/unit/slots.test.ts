import { describe, expect, test } from "vitest";
import { bookingDays, freeTimes } from "../../src/lib/slots";

const hours = { weekday: 1, opens: "10:00", closes: "12:00" };
const before = new Date("2026-12-01T00:00:00Z"); // well before the test day

describe("free times", () => {
  test("whole service must fit inside opening hours", () => {
    expect(freeTimes({ date: "2026-12-14", hours, lengthMinutes: 30, busy: [], now: before })).toEqual([
      "10:00", "10:15", "10:30", "10:45", "11:00", "11:15", "11:30",
    ]);
    expect(freeTimes({ date: "2026-12-14", hours, lengthMinutes: 120, busy: [], now: before })).toEqual(["10:00"]);
    expect(freeTimes({ date: "2026-12-14", hours, lengthMinutes: 150, busy: [], now: before })).toEqual([]);
  });

  test("closed day has no times", () => {
    expect(freeTimes({ date: "2026-12-14", hours: undefined, lengthMinutes: 30, busy: [], now: before })).toEqual([]);
  });

  test("busy bookings block overlapping starts; back-to-back is fine", () => {
    // Busy 10:30-11:00 Indian time.
    const busy = [{ starts_at: "2026-12-14T05:00:00Z", ends_at: "2026-12-14T05:30:00Z" }];
    expect(freeTimes({ date: "2026-12-14", hours, lengthMinutes: 30, busy, now: before })).toEqual([
      "10:00", "11:00", "11:15", "11:30",
    ]);
  });

  test("past times are never offered", () => {
    const now = new Date("2026-12-14T05:20:00Z"); // 10:50 AM in India
    expect(freeTimes({ date: "2026-12-14", hours, lengthMinutes: 30, busy: [], now })).toEqual(["11:00", "11:15", "11:30"]);
  });

  test("closing at 11:00 PM allows a 10:30 PM start", () => {
    const late = { weekday: 1, opens: "22:00", closes: "23:00" };
    expect(freeTimes({ date: "2026-12-14", hours: late, lengthMinutes: 30, busy: [], now: before })).toEqual([
      "22:00", "22:15", "22:30",
    ]);
  });
});

test("booking days: 14 Indian days with weekdays, starting today", () => {
  const days = bookingDays(new Date("2026-12-13T20:00:00Z")); // already Monday 14/12 in India
  expect(days).toHaveLength(14);
  expect(days[0]).toEqual({ date: "2026-12-14", weekday: 1 });
  expect(days[6]).toEqual({ date: "2026-12-20", weekday: 0 });
});
