"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { parseWhen, toUtc } from "@/lib/booking";
import { clashWarning } from "@/lib/clash";
import { requireSalon } from "@/lib/salon";
import { field } from "@/lib/validation";

// The booking, if it belongs to this salon (privacy rules) and is still active.
async function activeBooking(form: FormData) {
  const { supabase } = await requireSalon();
  const { data } = await supabase
    .from("bookings")
    .select("id, branch_id")
    .eq("id", field(form, "id"))
    .eq("status", "booked")
    .maybeSingle();
  return { supabase, booking: data };
}

export async function moveBooking(_: FormState, form: FormData): Promise<FormState> {
  const when = parseWhen({
    date: field(form, "date"),
    time: field(form, "time"),
    lengthMinutes: field(form, "lengthMinutes"),
    note: field(form, "note"),
  });
  if (!when.ok) return { error: when.error };

  const { supabase, booking } = await activeBooking(form);
  if (!booking) return { error: "This booking can't be changed (it may be cancelled). Please go back to the list." };

  const start = toUtc(when.value.date, when.value.time);
  const end = new Date(start.getTime() + when.value.lengthMinutes * 60_000);
  if (field(form, "confirm") !== "yes") {
    const check = await clashWarning(supabase, booking.branch_id, start, end, booking.id);
    if ("error" in check) return check;
    if (check.warning) return { warning: check.warning };
  }

  // The database records the old time in booking history automatically.
  const { data, error } = await supabase
    .from("bookings")
    .update({ starts_at: start.toISOString(), ends_at: end.toISOString(), note: when.value.note })
    .eq("id", booking.id)
    .eq("status", "booked")
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("moveBooking failed", error.code);
    return { error: "Could not save the change. Please try again." };
  }
  revalidatePath("/");
  revalidatePath(`/bookings/${booking.id}`);
  return { message: "Saved." };
}

export async function cancelBooking(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, booking } = await activeBooking(form);
  if (!booking) return { error: "This booking is already cancelled or can't be found." };
  const { data, error } = await supabase
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("id", booking.id)
    .eq("status", "booked")
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("cancelBooking failed", error.code);
    return { error: "Could not cancel. Please try again." };
  }
  revalidatePath("/");
  revalidatePath(`/bookings/${booking.id}`);
  return { message: "Booking cancelled." };
}

const VISIT_MARKS: Record<string, string> = { done: "Marked as came.", no_show: "Marked as didn't come.", booked: "Mark removed." };

// Came / didn't come, or undo. Only once the booking time has started, and never for cancelled bookings.
export async function markVisit(_: FormState, form: FormData): Promise<FormState> {
  const status = field(form, "status");
  if (!(status in VISIT_MARKS)) return { error: "Please try again." };
  const { supabase } = await requireSalon();
  const { data, error } = await supabase
    .from("bookings")
    .update({ status })
    .eq("id", field(form, "id"))
    .in("status", ["booked", "done", "no_show"])
    .lte("starts_at", new Date().toISOString())
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("markVisit failed", error.code);
    return { error: "Could not save. The booking may not have started yet, or it was cancelled." };
  }
  revalidatePath("/");
  revalidatePath(`/bookings/${data[0].id}`);
  return { message: VISIT_MARKS[status] };
}
