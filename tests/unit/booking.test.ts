import { describe, expect, test } from "vitest";
import {
  TIME_SLOTS,
  clashes,
  dayLabel,
  groupByDay,
  historyText,
  isBooked,
  timeGroups,
  parseWhen,
  istDay,
  formatDate,
  formatTime,
  istDate,
  parseBooking,
  showDate,
  showTime,
  toUtc,
} from "../../src/lib/booking";

describe("dates and times", () => {
  test("Indian date at 11:30 PM UTC is already the next day", () => {
    expect(istDate(0, new Date("2026-12-13T20:00:00Z"))).toBe("2026-12-14");
    expect(istDate(1, new Date("2026-12-13T20:00:00Z"))).toBe("2026-12-15");
    expect(istDate(0, new Date("2026-12-13T18:29:00Z"))).toBe("2026-12-13");
  });

  test("formats DD/MM/YYYY and 12-hour time", () => {
    expect(formatDate("2026-12-14")).toBe("14/12/2026");
    expect(formatTime("00:15")).toBe("12:15 AM");
    expect(formatTime("09:05")).toBe("9:05 AM");
    expect(formatTime("12:00")).toBe("12:00 PM");
    expect(formatTime("22:45")).toBe("10:45 PM");
  });

  test("time slots: 6:00 AM to 10:30 PM every 30 minutes", () => {
    expect(TIME_SLOTS[0]).toBe("06:00");
    expect(TIME_SLOTS[1]).toBe("06:30");
    expect(TIME_SLOTS.at(-1)).toBe("22:30");
    expect(TIME_SLOTS).toHaveLength(34);
  });

  test("Indian time round-trips through stored UTC", () => {
    const utc = toUtc("2026-12-14", "10:30");
    expect(utc.toISOString()).toBe("2026-12-14T05:00:00.000Z");
    expect(showDate(utc)).toBe("14/12/2026");
    expect(showTime(utc)).toBe("10:30 AM");
    expect(showDate(toUtc("2026-12-14", "00:15"))).toBe("14/12/2026");
  });
});

describe("clash rule", () => {
  const t = (hhmm: string) => toUtc("2026-12-14", hhmm);
  test("overlapping times clash", () => {
    expect(clashes(t("10:00"), t("10:30"), t("10:15"), t("10:45"))).toBe(true);
    expect(clashes(t("10:00"), t("11:00"), t("10:15"), t("10:30"))).toBe(true);
  });
  test("back-to-back and separate times do not clash", () => {
    expect(clashes(t("10:00"), t("10:30"), t("10:30"), t("11:00"))).toBe(false);
    expect(clashes(t("10:00"), t("10:30"), t("12:00"), t("12:30"))).toBe(false);
  });
});

describe("booking form", () => {
  const good = {
    customerId: "c1",
    newCustomerName: "",
    serviceId: "s1",
    date: "2026-12-14",
    time: "10:30",
    lengthMinutes: "30",
    note: "",
  };
  test("valid booking", () => {
    expect(parseBooking(good, "2026-12-14")).toEqual({
      ok: true,
      value: { ...good, lengthMinutes: 30, note: null },
    });
  });
  test.each([
    [{ customerId: "" }, "customer"],
    [{ serviceId: "" }, "service"],
    [{ date: "" }, "date"],
    [{ date: "2026-02-30x" }, "date"],
    [{ date: "2028-12-14" }, "within a year"],
    [{ time: "25:00" }, "time"],
    [{ lengthMinutes: "4" }, "5 to 600"],
    [{ note: "x".repeat(501) }, "too long"],
  ])("rejects %j", (change, message) => {
    const result = parseBooking({ ...good, ...change }, "2026-12-14");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(message);
  });
  test("new customer name works without a picked customer", () => {
    expect(parseBooking({ ...good, customerId: "", newCustomerName: "Riya" }, "2026-12-14").ok).toBe(true);
  });
});

describe("days", () => {
  test("a booking at 12:15 AM Indian time belongs to that Indian day", () => {
    expect(istDay("2026-12-14T18:45:00Z")).toBe("2026-12-15"); // 15/12 12:15 AM in India
    expect(istDay("2026-12-14T18:29:00Z")).toBe("2026-12-14"); // 14/12 11:59 PM in India
  });

  test("day labels", () => {
    expect(dayLabel("2026-12-14", "2026-12-14", "2026-12-15")).toBe("Today · Mon 14/12/2026");
    expect(dayLabel("2026-12-15", "2026-12-14", "2026-12-15")).toBe("Tomorrow · Tue 15/12/2026");
    expect(dayLabel("2026-12-20", "2026-12-14", "2026-12-15")).toBe("Sun 20/12/2026");
  });

  test("groups time-ordered bookings by Indian day", () => {
    const rows = [
      { id: 1, starts_at: "2026-12-14T04:00:00Z" }, // 14/12 9:30 AM
      { id: 2, starts_at: "2026-12-14T12:00:00Z" }, // 14/12 5:30 PM
      { id: 3, starts_at: "2026-12-14T18:45:00Z" }, // 15/12 12:15 AM
      { id: 4, starts_at: "2026-12-16T05:00:00Z" }, // 16/12 10:30 AM
    ];
    expect(groupByDay(rows).map((g) => [g.date, g.items.map((r) => r.id)])).toEqual([
      ["2026-12-14", [1, 2]],
      ["2026-12-15", [3]],
      ["2026-12-16", [4]],
    ]);
    expect(groupByDay([])).toEqual([]);
  });
});
describe("history wording", () => {
  const base = {
    changed_at: "2026-12-14T09:00:00Z",
    old_starts_at: "2026-12-14T05:00:00+00:00", // 10:30 AM
    new_starts_at: "2026-12-14T05:00:00+00:00",
    old_ends_at: "2026-12-14T05:30:00+00:00",
    new_ends_at: "2026-12-14T05:30:00+00:00",
    old_status: "booked",
    new_status: "booked",
  };
  test("created", () => {
    expect(historyText({ ...base, old_starts_at: null, old_ends_at: null, old_status: null })).toBe(
      "Booked for 14/12/2026, 10:30 AM",
    );
  });
  test("moved on the same day", () => {
    expect(historyText({ ...base, new_starts_at: "2026-12-14T05:30:00+00:00", new_ends_at: "2026-12-14T06:00:00+00:00" })).toBe(
      "Moved from 10:30 AM to 11:00 AM on 14/12/2026",
    );
  });
  test("moved to another day", () => {
    expect(historyText({ ...base, new_starts_at: "2026-12-15T05:30:00+00:00", new_ends_at: "2026-12-15T06:00:00+00:00" })).toBe(
      "Moved from 14/12/2026, 10:30 AM to 15/12/2026, 11:00 AM",
    );
  });
  test("cancelled", () => {
    expect(historyText({ ...base, new_status: "cancelled" })).toBe("Cancelled");
  });
  test("changes through the customer's email link say so; the owner's don't", () => {
    expect(historyText({ ...base, new_status: "cancelled", changed_by: null })).toBe("Cancelled by customer");
    expect(historyText({ ...base, new_status: "cancelled", changed_by: "owner-id" })).toBe("Cancelled");
    expect(historyText({ ...base, old_starts_at: null, old_ends_at: null, old_status: null, changed_by: null })).toBe("Booked for 14/12/2026, 10:30 AM");
  });
  test("came, didn't come and undo", () => {
    expect(historyText({ ...base, new_status: "done" })).toBe("Marked as came");
    expect(historyText({ ...base, new_status: "no_show" })).toBe("Marked as didn't come");
    expect(historyText({ ...base, old_status: "done" })).toBe("Visit mark removed");
  });
  test("length changed", () => {
    expect(historyText({ ...base, new_ends_at: "2026-12-14T06:00:00+00:00" })).toBe("Length changed to 60 minutes");
  });
});

test("parseWhen checks date, time and length without customer or service", () => {
  expect(parseWhen({ date: "2026-12-15", time: "11:00", lengthMinutes: "45", note: "" }, "2026-12-14")).toEqual({
    ok: true,
    value: { date: "2026-12-15", time: "11:00", lengthMinutes: 45, note: null },
  });
  expect(parseWhen({ date: "2026-12-15", time: "", lengthMinutes: "45", note: "" }, "2026-12-14").ok).toBe(false);
});
describe("time buttons", () => {
  test("groups 6:00 AM to 10:30 PM into morning, afternoon and evening", () => {
    const groups = timeGroups();
    expect(groups.map((g) => [g.label, g.times[0], g.times.at(-1)])).toEqual([
      ["Morning", "06:00", "11:30"],
      ["Afternoon", "12:00", "16:30"],
      ["Evening", "17:00", "22:30"],
    ]);
    expect(groups.flatMap((g) => g.times)).toHaveLength(34);
  });

  test("marks times that would overlap a booking, using the service length", () => {
    const busy = [{ starts_at: "2026-12-14T05:00:00+00:00", ends_at: "2026-12-14T05:30:00+00:00" }]; // 10:30-11:00 AM
    expect(isBooked("2026-12-14", "10:30", 30, busy)).toBe(true);
    expect(isBooked("2026-12-14", "10:15", 30, busy)).toBe(true); // runs into 10:30
    expect(isBooked("2026-12-14", "10:00", 30, busy)).toBe(false); // ends exactly at 10:30
    expect(isBooked("2026-12-14", "11:00", 30, busy)).toBe(false);
    expect(isBooked("2026-12-14", "09:45", 60, busy)).toBe(true); // a longer service overlaps
  });
});
test("customer visit labels and totals", async () => {
  const { visitLabel, visitSummary } = await import("../../src/lib/booking");
  const now = Date.parse("2026-12-14T10:00:00Z");
  const rows = [
    { starts_at: "2026-12-01T05:00:00Z", status: "done" },
    { starts_at: "2026-12-10T05:00:00Z", status: "done" },
    { starts_at: "2026-12-12T05:00:00Z", status: "no_show" },
    { starts_at: "2026-12-13T05:00:00Z", status: "cancelled" },
    { starts_at: "2026-12-14T05:00:00Z", status: "booked" },
    { starts_at: "2026-12-20T05:00:00Z", status: "booked" },
  ];
  expect(rows.map((r) => visitLabel(r, now))).toEqual(["Came", "Came", "Didn't come", "Cancelled", "Not marked", "Upcoming"]);
  expect(visitSummary(rows, now)).toEqual({ came: 2, noShow: 1, cancelled: 1, upcoming: 1, lastVisit: "2026-12-10T05:00:00Z" });
  expect(visitSummary([], now).lastVisit).toBeNull();
});
