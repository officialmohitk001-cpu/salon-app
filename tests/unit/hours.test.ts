import { describe, expect, test } from "vitest";
import { CLOSING_TIMES, parseHours } from "../../src/lib/hours";

const form = (values: Record<string, string>) => (name: string) => values[name] ?? "";

describe("opening hours", () => {
  test("only ticked days are open", () => {
    const result = parseHours(
      form({ "open-1": "on", "opens-1": "10:00", "closes-1": "20:00", "opens-2": "09:00", "closes-2": "18:00" }),
    );
    expect(result).toEqual({ ok: true, value: [{ weekday: 1, opens: "10:00", closes: "20:00" }] });
  });

  test("all closed is allowed", () => {
    expect(parseHours(form({}))).toEqual({ ok: true, value: [] });
  });

  test("closing must be after opening", () => {
    const result = parseHours(form({ "open-0": "on", "opens-0": "18:00", "closes-0": "10:00" }));
    expect(result).toEqual({ ok: false, error: "Sunday: closing time must be after opening time." });
  });

  test("times must be real times", () => {
    expect(parseHours(form({ "open-3": "on", "opens-3": "10:00", "closes-3": "late" })).ok).toBe(false);
    expect(parseHours(form({ "open-3": "on", "opens-3": "", "closes-3": "20:00" })).ok).toBe(false);
  });

  test("closing times run up to 11:00 PM", () => {
    expect(CLOSING_TIMES[0]).toBe("06:15");
    expect(CLOSING_TIMES.at(-1)).toBe("23:00");
  });
});
