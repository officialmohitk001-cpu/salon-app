import { describe, expect, it } from "vitest";
import { formatMobile, toE164 } from "@/lib/mobile";
import { formatPaise, parseHundredths } from "@/lib/money";
import { clientFilter, clientSchema, newPasswordSchema, readHours, salonSchema, serviceSchema, staffSchema } from "@/lib/validation";

describe("mobile numbers", () => {
  it.each(["9876543210", "98765 43210", "098765 43210", "+91 98765-43210", "919876543210"])("accepts %s", (input) => {
    expect(toE164(input)).toBe("+919876543210");
  });
  it("keeps numbers that start with 91", () => expect(toE164("9198765432")).toBe("+919198765432"));
  it.each(["", "12345", "5876543210", "98765432101", "+1 415 555 0100"])("rejects %j", (input) => {
    expect(toE164(input)).toBeNull();
  });
});

it("tidies the login email and needs a 6-digit code and 8-character password", () => {
  const input = { email: " Owner@Glow.TEST ", code: "123456", password: "12345678" };
  expect(newPasswordSchema.parse(input).email).toBe("owner@glow.test");
  for (const bad of [{ email: "owner" }, { code: "12345" }, { password: "1234567" }]) {
    expect(newPasswordSchema.safeParse({ ...input, ...bad }).success).toBe(false);
  }
});

it("allows staff without an email but not a broken one", () => {
  const staff = { name: "Asha", email: "", mobile: "98765 43210", role: "stylist", active: true, commission_bps: "10", hours: [] };
  expect(staffSchema.parse(staff).email).toBeNull();
  expect(staffSchema.safeParse({ ...staff, email: "asha@" }).success).toBe(false);
});

describe("money", () => {
  it.each([["600", 60000], ["₹1,25,000", 12500000], ["0.1", 10], ["19.99", 1999], ["5 %", 500]])("reads %s", (input, want) => {
    expect(parseHundredths(input)).toBe(want);
  });
  it.each(["", "-5", "1.234", "abc"])("rejects %j", (input) => expect(parseHundredths(input)).toBeNull());
  it("uses Indian commas", () => {
    expect(formatPaise(12500000)).toBe("₹1,25,000");
    expect(formatPaise(60050)).toBe("₹600.50");
  });
});

describe("salon details", () => {
  const salon = {
    name: "Glow", address: "Mumbai", state_code: "27", tax_mode: "gst", gstin: "27abcde1234f1z5",
    prices_include_tax: "yes", invoice_prefix: "inv", opens_at: "10:00", closes_at: "20:00", weekly_offs: ["1"],
  };
  it("tidies up valid details", () => {
    expect(salonSchema.parse(salon)).toMatchObject({ gstin: "27ABCDE1234F1Z5", invoice_prefix: "INV", weekly_offs: [1] });
  });
  it("ignores the GSTIN in No GST mode", () => {
    expect(salonSchema.parse({ ...salon, tax_mode: "none", gstin: "junk" }).gstin).toBeNull();
  });
  it("rejects a wrong GSTIN, a GSTIN from another state and reversed hours", () => {
    expect(salonSchema.safeParse({ ...salon, gstin: "" }).success).toBe(false);
    expect(salonSchema.safeParse({ ...salon, gstin: "29ABCDE1234F1Z5" }).success).toBe(false);
    expect(salonSchema.safeParse({ ...salon, closes_at: "09:00" }).success).toBe(false);
  });
});

it("reads a service and allows an empty return interval", () => {
  const service = {
    name: "Haircut", category: "", price_paise: "600.50", duration_min: "30", buffer_min: "0",
    gst_bps: "5", sac: "999721", return_interval_days: "", active: true,
  };
  expect(serviceSchema.parse(service)).toMatchObject({ price_paise: 60050, gst_bps: 500, return_interval_days: null });
  expect(serviceSchema.parse({ ...service, return_interval_days: "45" }).return_interval_days).toBe(45);
  expect(serviceSchema.safeParse({ ...service, gst_bps: "101" }).success).toBe(false);
  expect(serviceSchema.safeParse({ ...service, duration_min: "0" }).success).toBe(false);
});

it("reads only the ticked working days", () => {
  const form = new FormData();
  form.set("works-2", "on");
  form.set("start-2", "10:00");
  form.set("end-2", "19:00");
  form.set("start-3", "10:00");
  expect(readHours(form)).toEqual([{ weekday: 2, starts_at: "10:00", ends_at: "19:00" }]);
});

describe("clients", () => {
  const client = {
    name: " Aarti ", mobile: "98765 43210", email: "", gender: "", birthday: "", anniversary: "",
    notes: "", tags: "VIP, Bridal,, VIP", message_consent: false,
  };
  it("tidies up details and leaves optional ones empty", () => {
    expect(clientSchema.parse(client)).toEqual({
      name: "Aarti", mobile: "+919876543210", email: null, gender: null, birthday: null, anniversary: null,
      notes: "", tags: ["VIP", "Bridal"], message_consent: false,
    });
  });
  it.each([{ birthday: "2999-01-01" }, { birthday: "1990-02-30" }, { email: "nope" }, { mobile: "123" }, { name: " " }, { tags: "x".repeat(31) }])(
    "rejects %j", (wrong) => expect(clientSchema.safeParse({ ...client, ...wrong }).success).toBe(false),
  );
  it("searches digits in the mobile and words in the name", () => {
    expect(clientFilter("  ")).toBeNull();
    expect(clientFilter("3210")).toEqual({ column: "mobile", pattern: "%3210%" });
    expect(clientFilter("098765 43210")).toEqual({ column: "mobile", pattern: "%+919876543210%" });
    expect(clientFilter("aar")).toEqual({ column: "name", pattern: "%aar%" });
    expect(clientFilter("50%_off")).toEqual({ column: "name", pattern: "%50\\%\\_off%" });
  });
  it("shows mobiles the Indian way", () => expect(formatMobile("+919876543210")).toBe("98765 43210"));
});
