// Checks for form input. Run on the server before anything reaches the database.

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export function field(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function name(value: string, label: string): Result<string> {
  if (!value) return fail(`Please enter the ${label}.`);
  if (value.length > 100) return fail(`The ${label} is too long (100 letters at most).`);
  return ok(value);
}

export function isEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function parseCredentials(email: string, password: string): Result<{ email: string; password: string }> {
  if (!isEmail(email)) return fail("Please enter a valid email.");
  if (password.length < 8) return fail("Password must be at least 8 characters.");
  if (password.length > 72) return fail("Password is too long (72 characters at most).");
  return ok({ email: email.toLowerCase(), password });
}

// shortcut: Indian mobile numbers only (start with 6-9); add landlines if a salon needs them.
export function normalizeIndianPhone(input: string): Result<string | null> {
  const digits = input.replace(/[\s\-()]/g, "");
  if (!digits) return ok(null);
  const match = digits.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  return match ? ok(`+91${match[1]}`) : fail("Please enter a 10-digit Indian mobile number.");
}

// Recorded with the date when the salon adds a customer and ticks the consent box (DPDP).
export const CONSENT_PURPOSE = "Added by the salon with the customer's agreement: name and mobile number stored to manage bookings";
export const CONSENT_REQUIRED = "Please tick the box to confirm the customer agreed.";

// "+919876543210" -> "+91 98765 43210"
export function formatPhone(phone: string): string {
  const match = phone.match(/^\+91(\d{5})(\d{5})$/);
  return match ? `+91 ${match[1]} ${match[2]}` : phone;
}

export function parseCustomer(input: { name: string; phone: string; email: string; note: string }) {
  const customerName = name(input.name, "customer's name");
  if (!customerName.ok) return customerName;
  const phone = normalizeIndianPhone(input.phone);
  if (!phone.ok) return phone;
  const email = input.email.trim().toLowerCase();
  if (email && !isEmail(email)) return fail("Please enter a valid email, or leave it empty.");
  if (input.note.length > 500) return fail("The note is too long (500 letters at most).");
  return ok({ name: customerName.value, phone: phone.value, email: email || null, note: input.note || null });
}

export type CustomerSearch =
  | { kind: "phone"; digits: string }
  | { kind: "email"; text: string }
  | { kind: "name"; text: string }
  | null;

// Digits (spaces, dashes and + allowed) search the phone number; text with @ searches the email; anything else the name.
export function parseSearch(input: string): CustomerSearch {
  const text = input.trim().slice(0, 100);
  if (!text) return null;
  const digits = text.replace(/[\s\-+()]/g, "");
  if (/^\d+$/.test(digits)) return { kind: "phone", digits };
  return text.includes("@") ? { kind: "email", text: text.toLowerCase() } : { kind: "name", text };
}

// Makes typed text safe inside a database "contains" search (% and _ are wildcards there).
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function parseSalonSetup(input: { salonName: string; branchName: string; branchPhone: string }) {
  const salonName = name(input.salonName, "salon name");
  if (!salonName.ok) return salonName;
  const branchName = name(input.branchName, "branch name");
  if (!branchName.ok) return branchName;
  const branchPhone = normalizeIndianPhone(input.branchPhone);
  if (!branchPhone.ok) return branchPhone;
  return ok({ salonName: salonName.value, branchName: branchName.value, branchPhone: branchPhone.value });
}

export function parseProfile(input: { salonName: string; address: string; phone: string }) {
  const salonName = name(input.salonName, "salon name");
  if (!salonName.ok) return salonName;
  if (input.address.length > 300) return fail("The address is too long (300 letters at most).");
  const phone = normalizeIndianPhone(input.phone);
  if (!phone.ok) return phone;
  return ok({ salonName: salonName.value, address: input.address || null, phone: phone.value });
}

// "250" or "250.50" rupees -> paise. Empty means no price.
export function rupeesToPaise(input: string): Result<number | null> {
  const value = input.replace(/[₹,\s]/g, "");
  if (!value) return ok(null);
  const match = value.match(/^(\d{1,6})(?:\.(\d{1,2}))?$/);
  if (!match) return fail("Please enter a price like 250 or 250.50.");
  return ok(Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")));
}

export function formatRupees(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;
}

export function parseService(input: { name: string; lengthMinutes: string; price: string }) {
  const serviceName = name(input.name, "service name");
  if (!serviceName.ok) return serviceName;
  const length = Number(input.lengthMinutes);
  if (!/^\d+$/.test(input.lengthMinutes) || length < 5 || length > 600) {
    return fail("Length must be a whole number of minutes, from 5 to 600.");
  }
  const price = rupeesToPaise(input.price);
  if (!price.ok) return price;
  return ok({ name: serviceName.value, lengthMinutes: length, pricePaise: price.value });
}
