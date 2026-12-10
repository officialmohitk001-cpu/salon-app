import { z } from "zod";
import { t } from "@/lib/i18n";
import { toE164 } from "@/lib/mobile";
import { parseHundredths } from "@/lib/money";
import { STATES } from "@/lib/states";

export const ROLES = ["owner", "receptionist", "stylist"] as const;
export type Role = (typeof ROLES)[number];

const text = (message: string, max = 120) => z.string(message).trim().min(1, message).max(max, message);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, t.errors.time);
const weekday = z.coerce.number().int().min(0).max(6);

const mobile = z.string().transform((value, ctx) => {
  const phone = toE164(value);
  if (!phone) ctx.addIssue({ code: "custom", message: t.errors.mobile });
  return phone ?? z.NEVER;
});

const hundredths = (message: string, max: number) =>
  z.string(message).transform((value, ctx) => {
    const amount = parseHundredths(value);
    if (amount === null || amount > max) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return amount;
  });

const minutes = (message: string, min: number, max: number) =>
  z.string(message).regex(/^\d+$/, message).transform(Number).pipe(z.number().min(min, message).max(max, message));

const email = z.string(t.errors.email).trim().toLowerCase().pipe(z.email(t.errors.email));

export const emailSchema = z.object({ email });
export const loginSchema = z.object({ email, password: z.string().min(1, t.errors.wrongLogin) });
export const newPasswordSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, t.errors.code),
  password: z.string().min(8, t.errors.password).max(72, t.errors.password), // 72 is the most Supabase accepts
});

export const salonSchema = z
  .object({
    name: text(t.errors.salonName),
    address: text(t.errors.address, 500),
    state_code: z.string().refine((code) => code in STATES, t.errors.state),
    tax_mode: z.enum(["gst", "none"], t.errors.taxMode),
    gstin: z.string().trim().toUpperCase(),
    prices_include_tax: z.enum(["yes", "no"]).transform((value) => value === "yes"),
    invoice_prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,6}$/, t.errors.invoicePrefix),
    opens_at: time,
    closes_at: time,
    weekly_offs: z.array(weekday),
  })
  .transform((salon) => ({ ...salon, gstin: salon.tax_mode === "gst" ? salon.gstin : null }))
  .superRefine((salon, ctx) => {
    if (salon.closes_at <= salon.opens_at) ctx.addIssue({ code: "custom", message: t.errors.hoursOrder });
    if (salon.gstin === null) return;
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(salon.gstin)) {
      ctx.addIssue({ code: "custom", message: t.errors.gstin });
    } else if (!salon.gstin.startsWith(salon.state_code)) {
      ctx.addIssue({ code: "custom", message: t.errors.gstinState });
    }
  });

export const ownerNameSchema = z.object({ owner_name: text(t.errors.name, 80) });

export const serviceSchema = z.object({
  name: text(t.errors.serviceName),
  category: z.string().trim().max(60),
  price_paise: hundredths(t.errors.price, 100_000_00),
  duration_min: minutes(t.errors.duration, 5, 720),
  buffer_min: minutes(t.errors.buffer, 0, 240),
  gst_bps: hundredths(t.errors.percent, 100_00),
  sac: z.string().trim().regex(/^\d{4,8}$/, t.errors.sac),
  return_interval_days: z.union([
    z.literal("").transform(() => null),
    minutes(t.errors.returnInterval, 1, 730),
  ], t.errors.returnInterval),
  active: z.boolean(),
});

export const GENDERS = ["female", "male", "other"] as const;

const emptyToNull = z.string().trim().length(0).transform(() => null);
const pastDate = z.union(
  [emptyToNull, z.iso.date().refine((date) => date >= "1900-01-01" && date <= new Date().toISOString().slice(0, 10))],
  t.errors.date,
);

export const clientSchema = z.object({
  name: text(t.errors.clientName),
  mobile,
  email: z.union([emptyToNull, email], t.errors.email),
  gender: z.union([emptyToNull, z.enum(GENDERS)]),
  birthday: pastDate,
  anniversary: pastDate,
  notes: z.string().trim().max(2000, t.errors.notes),
  tags: z
    .string()
    .transform((value) => [...new Set(value.split(",").map((tag) => tag.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(30, t.errors.tags)).max(10, t.errors.tags)),
  message_consent: z.boolean(),
});

/** What a search box entry means: digits search the mobile, anything else the name. */
export function clientFilter(query: string): { column: "name" | "mobile"; pattern: string } | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  if (/^[+\d\s-]+$/.test(trimmed) && /\d/.test(trimmed)) {
    return { column: "mobile", pattern: `%${toE164(trimmed) ?? trimmed.replace(/\D/g, "")}%` };
  }
  return { column: "name", pattern: `%${trimmed.replace(/[\\%_*]/g, "\\$&")}%` };
}

export const staffSchema = z.object({
  name: text(t.errors.name, 80),
  email: z.union([emptyToNull, email], t.errors.email),
  mobile,
  role: z.enum(ROLES),
  active: z.boolean(),
  commission_bps: hundredths(t.errors.percent, 100_00),
  hours: z.array(
    z
      .object({ weekday, starts_at: time, ends_at: time })
      .refine((day) => day.ends_at > day.starts_at, t.errors.hoursOrder),
  ),
});

/** Reads the seven day rows of the staff form; unticked days are days off. */
export function readHours(form: FormData) {
  return [0, 1, 2, 3, 4, 5, 6]
    .filter((day) => form.has(`works-${day}`))
    .map((day) => ({ weekday: day, starts_at: form.get(`start-${day}`), ends_at: form.get(`end-${day}`) }));
}
