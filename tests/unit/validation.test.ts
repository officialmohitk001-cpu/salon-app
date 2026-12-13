import { describe, expect, test } from "vitest";
import {
  formatRupees,
  normalizeIndianPhone,
  parseCredentials,
  parseSalonSetup,
  parseService,
  rupeesToPaise,
} from "../../src/lib/validation";

describe("phone", () => {
  test.each([
    ["98765 43210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["", null],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeIndianPhone(input)).toEqual({ ok: true, value: expected });
  });

  test.each(["12345", "5876543210", "98765432101", "abc"])("rejects %s", (input) => {
    expect(normalizeIndianPhone(input).ok).toBe(false);
  });
});

describe("price", () => {
  test.each([
    ["250", 25000],
    ["250.5", 25050],
    ["₹1,250.75", 125075],
    ["", null],
  ])("%s -> %s paise", (input, expected) => {
    expect(rupeesToPaise(input)).toEqual({ ok: true, value: expected });
  });

  test.each(["-5", "1.234", "abc", "1e3"])("rejects %s", (input) => {
    expect(rupeesToPaise(input).ok).toBe(false);
  });

  test("formats rupees", () => {
    expect(formatRupees(125000)).toBe("₹1,250");
    expect(formatRupees(25050)).toBe("₹250.50");
  });
});

describe("credentials", () => {
  test("accepts and lowercases email", () => {
    expect(parseCredentials("Owner@Example.com", "12345678")).toEqual({
      ok: true,
      value: { email: "owner@example.com", password: "12345678" },
    });
  });
  test("rejects bad email and short password", () => {
    expect(parseCredentials("owner", "12345678").ok).toBe(false);
    expect(parseCredentials("a@b.co", "1234567").ok).toBe(false);
  });
});

describe("salon setup", () => {
  test("requires names, phone optional", () => {
    expect(parseSalonSetup({ salonName: "Glow", branchName: "Main", branchPhone: "" }).ok).toBe(true);
    expect(parseSalonSetup({ salonName: "", branchName: "Main", branchPhone: "" }).ok).toBe(false);
    expect(parseSalonSetup({ salonName: "Glow", branchName: "x".repeat(101), branchPhone: "" }).ok).toBe(false);
    expect(parseSalonSetup({ salonName: "Glow", branchName: "Main", branchPhone: "123" }).ok).toBe(false);
  });
});

describe("service", () => {
  test("valid service", () => {
    expect(parseService({ name: "Haircut", lengthMinutes: "30", price: "250" })).toEqual({
      ok: true,
      value: { name: "Haircut", lengthMinutes: 30, pricePaise: 25000 },
    });
  });
  test.each(["4", "601", "30.5", "", "abc"])("rejects length %s", (lengthMinutes) => {
    expect(parseService({ name: "Haircut", lengthMinutes, price: "" }).ok).toBe(false);
  });
});
