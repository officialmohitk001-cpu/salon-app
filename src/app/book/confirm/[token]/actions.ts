"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { TIME_SLOTS, formatTime, showDate, showTime, toUtc } from "@/lib/booking";
import { bookingDays, freeTimes } from "@/lib/slots";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loadPage } from "../../[slug]/actions";
import { field } from "@/lib/validation";

export async function confirmRequest(_: FormState, form: FormData): Promise<FormState> {
  const token = field(form, "token");
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: "This link isn't valid. Please book again." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("confirm_booking_request", { token });
  if (error) {
    if (error.hint !== "invalid") console.error("confirm failed", error.code);
    return { error: error.hint === "invalid" ? "This link was already used or isn't valid." : "Something went wrong. Please try again." };
  }
  const result = data as { expired?: true; salon?: string; service?: string; starts_at?: string };
  if (result.expired) return { error: "Sorry, this link expired after 30 minutes and the time was released. Please book again." };
  return {
    message: `Booking confirmed! ${result.service} at ${result.salon} on ${showDate(result.starts_at!)} at ${showTime(result.starts_at!)}. See you then. To change or cancel later, open the link in your email again.`,
  };
}

// ---------- After confirming, the same link lets the customer see, move or cancel their booking ----------
// These use the secret key: the database only lets the server call them (0015). Every input is checked here and again there.

export type ManageDetails = {
  salon: string;
  slug: string;
  service: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  cancelled_by_customer: boolean;
  moves_left: number;
  can_change: boolean;
};

const TOKEN = /^[0-9a-f]{64}$/;

export async function loadManage(token: string): Promise<ManageDetails | null> {
  if (!TOKEN.test(token)) return null;
  const { data, error } = await createAdminClient().rpc("manage_details", { token });
  if (error) throw new Error("Could not load the booking.", { cause: error });
  return data as ManageDetails | null;
}

// Free times on a day for this booking's length. The booking's own current time counts as free.
export async function getMoveTimes(token: string, date: string): Promise<string[] | null> {
  const booking = await loadManage(token);
  if (!booking?.can_change || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const page = await loadPage(booking.slug);
  if (!page) return null;
  const supabase = await createClient();
  const { data: busy, error } = await supabase.rpc("busy_times", {
    page_slug: booking.slug,
    from_time: toUtc(date, "00:00").toISOString(),
    to_time: toUtc(date, "23:59").toISOString(),
  });
  if (error) {
    console.error("busy_times failed", error.code);
    return null;
  }
  const own = (busy as { starts_at: string; ends_at: string }[]).findIndex(
    (b) => Date.parse(b.starts_at) === Date.parse(booking.starts_at) && Date.parse(b.ends_at) === Date.parse(booking.ends_at),
  );
  const others = (busy as { starts_at: string; ends_at: string }[]).filter((_, i) => i !== own);
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return freeTimes({
    date,
    hours: page.hours.find((h) => h.weekday === weekday),
    lengthMinutes: (Date.parse(booking.ends_at) - Date.parse(booking.starts_at)) / 60_000,
    busy: others,
    breakTime: page.break,
    closed: page.closed.includes(date),
  }).filter((t) => toUtc(date, t).getTime() !== Date.parse(booking.starts_at));
}

const REFUSED: Record<string, string> = {
  invalid: "This link isn't valid.",
  not_active: "This booking can't be changed any more.",
  too_late: "It's less than 2 hours to your booking, so it can't be changed online. Please call the salon.",
  no_moves: "This booking has already been changed twice. Please call the salon.",
  taken: "Sorry, that time was just taken. Please pick another time.",
  closed: "That time isn't available. Please pick another time.",
  bad_time: "That time isn't available. Please pick another time.",
  too_soon: "Please pick a time at least 1 hour from now.",
};

function refused(error: { hint?: string; code?: string }): FormState {
  if (!error.hint || !REFUSED[error.hint]) console.error("manage booking failed", error.code);
  return { error: REFUSED[error.hint ?? ""] ?? "Something went wrong. Please try again." };
}

export async function cancelMine(_: FormState, form: FormData): Promise<FormState> {
  const token = field(form, "id");
  if (!TOKEN.test(token)) return { error: REFUSED.invalid };
  const { error } = await createAdminClient().rpc("customer_cancel_booking", { token });
  if (error) return refused(error);
  revalidatePath(`/book/confirm/${token}`);
  return { message: "Your booking is cancelled. The salon can see this." };
}

export async function moveMine(_: FormState, form: FormData): Promise<FormState> {
  const token = field(form, "token");
  const date = field(form, "date");
  const time = field(form, "time");
  if (!TOKEN.test(token)) return { error: REFUSED.invalid };
  if (!TIME_SLOTS.includes(time) || !bookingDays().some((d) => d.date === date)) return { error: "Please pick a day and a time." };
  const { error } = await createAdminClient().rpc("customer_move_booking", { token, new_start: toUtc(date, time).toISOString() });
  if (error) return refused(error);
  revalidatePath(`/book/confirm/${token}`);
  return { message: `Done! Your booking is now on ${showDate(toUtc(date, time))} at ${formatTime(time)}.` };
}
