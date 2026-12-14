"use server";

// Public actions for the customer booking page: anyone can call them, so every input is checked here
// and again inside the database.
import type { FormState } from "@/components/action-form";
import { TIME_SLOTS, formatDate, formatTime, toUtc } from "@/lib/booking";
import { confirmationEmail, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";
import type { DayHours } from "@/lib/hours";
import { bookingDays, freeTimes, type BreakTime } from "@/lib/slots";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { field, isEmail, normalizeIndianPhone } from "@/lib/validation";

export type PublicService = { id: string; name: string; length_minutes: number; price_paise: number | null };
export type PublicPage = {
  name: string;
  logo_path: string | null;
  address: string | null;
  phone: string | null;
  break: BreakTime;
  closed: string[];
  services: PublicService[];
  hours: DayHours[];
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function loadPage(slug: string): Promise<PublicPage | null> {
  if (!SLUG.test(slug) || slug.length > 60) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("booking_page", { page_slug: slug });
  if (error) throw new Error("Could not load the booking page.", { cause: error });
  return data as PublicPage | null;
}

export async function getFreeTimes(slug: string, serviceId: string, date: string): Promise<string[] | null> {
  if (!DATE.test(date)) return null;
  const page = await loadPage(slug);
  const service = page?.services.find((s) => s.id === serviceId);
  if (!page || !service) return null;
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const supabase = await createClient();
  const { data: busy, error } = await supabase.rpc("busy_times", {
    page_slug: slug,
    from_time: toUtc(date, "00:00").toISOString(),
    to_time: toUtc(date, "23:59").toISOString(),
  });
  if (error) {
    console.error("busy_times failed", error.code);
    return null;
  }
  return freeTimes({
    date,
    hours: page.hours.find((h) => h.weekday === weekday),
    lengthMinutes: service.length_minutes,
    busy,
    breakTime: page.break,
    closed: page.closed.includes(date),
  });
}

const REFUSED: Record<string, string> = {
  taken: "Sorry, that time was just taken. Please pick another time.",
  closed: "That time isn't available any more. Please pick another time.",
  bad_time: "That time isn't available any more. Please pick another time.",
  too_soon: "Online bookings need at least 1 hour's notice. Please pick a later time, or call the salon.",
  too_many: "You've made the most online bookings allowed today. Please call the salon.",
  busy: "The salon is getting many online requests right now. Please try again in a few minutes, or call the salon.",
  bad_service: "That service isn't available. Please reload the page.",
  not_found: "This salon isn't taking online bookings right now.",
  bad_details: "Please check your name, mobile number and email.",
};

export async function requestBooking(_: FormState, form: FormData): Promise<FormState> {
  // Hidden field that people never see; bots fill it. Pretend it worked and save nothing.
  if (field(form, "website")) return { message: "Request received." };

  const slug = field(form, "slug");
  const serviceId = field(form, "serviceId");
  const date = field(form, "date");
  const time = field(form, "time");
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  if (!serviceId) return { error: "Please pick a service." };
  if (!DATE.test(date)) return { error: "Please pick a day." };
  if (!TIME.test(time)) return { error: "Please pick a time." };
  // Only the server can send requests (0011), so this enforces the 30-minute steps and 7-day window the page offers.
  if (!TIME_SLOTS.includes(time) || !bookingDays().some((d) => d.date === date)) return { error: REFUSED.bad_time };
  if (!name || name.length > 100) return { error: "Please enter your name." };
  const phone = normalizeIndianPhone(field(form, "phone"));
  if (!phone.ok || !phone.value) return { error: "Please enter your 10-digit mobile number." };
  if (!isEmail(email)) return { error: "Please enter a valid email. We'll send the confirmation there." };
  if (field(form, "consent") !== "on") return { error: "Please tick the box to agree, so the salon can keep your booking." };

  // Server-only: the answer contains the secret confirm code, which must reach the customer only by email.
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("request_booking", {
    page_slug: slug,
    service: serviceId,
    start_time: toUtc(date, time).toISOString(),
    customer_name: name,
    customer_phone: phone.value,
    customer_email: email,
  });
  if (error) {
    if (!error.hint || !REFUSED[error.hint]) console.error("request_booking failed", error.code);
    return { error: REFUSED[error.hint ?? ""] ?? "Something went wrong. Please try again." };
  }

  const request = data as { token: string; salon: string; service: string; starts_at: string };
  const origin = siteUrl();
  const sent = origin !== null && (await sendEmail(
    email,
    confirmationEmail({ salon: request.salon, service: request.service, startsAt: request.starts_at, link: `${origin}/book/confirm/${request.token}` }),
  ));
  if (!sent) {
    // No email means no way to confirm: release the time straight away.
    await admin.rpc("withdraw_booking_request", { token: request.token });
    return { error: "We couldn't send the confirmation email. Please check your email address and try again." };
  }
  return { message: `${formatDate(date)} at ${formatTime(time)}` };
}
