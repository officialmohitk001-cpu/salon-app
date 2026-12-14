import { describe, expect, test } from "vitest";
import { assignLanes, busyShare, minutesOnDay, showDuration, toMinutes } from "../../src/lib/calendar";

test("minutes from Indian midnight", () => {
  expect(toMinutes("13:30")).toBe(810);
  expect(minutesOnDay("2026-12-14", "2026-12-14T05:00:00Z")).toBe(630); // 10:30 AM
  expect(minutesOnDay("2026-12-14", "2026-12-13T18:00:00Z")).toBe(-30); // 11:30 PM the day before
});

describe("lanes", () => {
  test("separate bookings share one lane", () => {
    const out = assignLanes([{ start: 600, end: 630 }, { start: 630, end: 660 }]);
    expect(out.map((o) => [o.lane, o.lanes])).toEqual([[0, 1], [0, 1]]);
  });
  test("overlaps sit side by side, the next free lane is reused", () => {
    const out = assignLanes([{ start: 600, end: 690 }, { start: 615, end: 645 }, { start: 650, end: 680 }, { start: 700, end: 730 }]);
    expect(out.map((o) => [o.start, o.lane, o.lanes])).toEqual([[600, 0, 2], [615, 1, 2], [650, 1, 2], [700, 0, 1]]);
  });
});

describe("how full the day is", () => {
  const open = { start: 600, end: 1200 }; // 10 AM to 8 PM
  test("overlaps count once, break and outside hours don't count", () => {
    const busy = [{ start: 600, end: 660 }, { start: 630, end: 690 }, { start: 780, end: 840 }, { start: 1170, end: 1260 }];
    expect(busyShare(busy, open, { start: 780, end: 810 })).toEqual({ bookedMinutes: 90 + 30 + 30, openMinutes: 570, percent: 26 });
  });
  test("closed day", () => {
    expect(busyShare([{ start: 600, end: 660 }], null, null)).toEqual({ bookedMinutes: 0, openMinutes: 0, percent: 0 });
  });
  test("durations", () => {
    expect([showDuration(270), showDuration(45), showDuration(120), showDuration(0)]).toEqual(["4h 30m", "45m", "2h", "0m"]);
  });
});
