"use server";

import type { FormState } from "@/components/action-form";
import { showDate, showTime } from "@/lib/booking";
import { createClient } from "@/lib/supabase/server";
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
    message: `Booking confirmed! ${result.service} at ${result.salon} on ${showDate(result.starts_at!)} at ${showTime(result.starts_at!)}. See you then.`,
  };
}
