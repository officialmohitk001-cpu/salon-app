"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/components/action-form";
import { parseBooking, toUtc } from "@/lib/booking";
import { clashWarning } from "@/lib/clash";
import { searchCustomers } from "@/lib/customers";
import { requireSalon } from "@/lib/salon";
import { CONSENT_PURPOSE, CONSENT_REQUIRED, field, parseCustomer } from "@/lib/validation";

export async function findCustomers(typed: string) {
  const { supabase } = await requireSalon();
  const { customers } = await searchCustomers(supabase, typed, 6);
  return customers.map(({ id, name, phone }) => ({ id, name, phone }));
}

export type DayInfo = {
  busy: { starts_at: string; ends_at: string }[];
  breakTime: { start: string; end: string } | null;
  closedNote: string | null; // null = open; "" = day off without a note
};

// For the time buttons on one Indian day: busy times (confirmed bookings and online requests waiting for email),
// the daily break, and whether it's a day off.
export async function dayInfo(date: string): Promise<DayInfo> {
  const empty: DayInfo = { busy: [], breakTime: null, closedNote: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return empty;
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return empty;
  const breakTime = branch.break_start && branch.break_end ? { start: branch.break_start.slice(0, 5), end: branch.break_end.slice(0, 5) } : null;
  // Look back by the longest possible booking, so one that started the evening before is included.
  const from = new Date(toUtc(date, "00:00").getTime() - 600 * 60_000).toISOString();
  const to = toUtc(date, "23:59").toISOString();
  const [booked, held, dayOff] = await Promise.all([
    supabase.from("bookings").select("starts_at, ends_at").eq("branch_id", branch.id).in("status", ["booked", "done"]).gt("starts_at", from).lt("starts_at", to),
    supabase.rpc("held_times", { from_time: from, to_time: to }),
    supabase.from("closed_dates").select("note").eq("branch_id", branch.id).eq("day", date).maybeSingle(),
  ]);
  if (booked.error || held.error) return { ...empty, breakTime };
  const heldHere = (held.data as { starts_at: string; ends_at: string; branch_id: string }[]).filter((h) => h.branch_id === branch.id);
  return {
    busy: [...booked.data, ...heldHere.map(({ starts_at, ends_at }) => ({ starts_at, ends_at }))],
    breakTime,
    closedNote: dayOff.data ? (dayOff.data.note ?? "") : null,
  };
}

export async function createBooking(_: FormState, form: FormData): Promise<FormState> {
  const parsed = parseBooking({
    customerId: field(form, "customerId"),
    newCustomerName: field(form, "newCustomerName"),
    serviceId: field(form, "serviceId"),
    date: field(form, "date"),
    time: field(form, "time"),
    lengthMinutes: field(form, "lengthMinutes"),
    note: field(form, "note"),
  });
  if (!parsed.ok) return { error: parsed.error };
  const input = parsed.value;

  const newCustomer = input.customerId
    ? null
    : parseCustomer({ name: input.newCustomerName, phone: field(form, "newCustomerPhone"), email: field(form, "newCustomerEmail"), note: "" });
  if (newCustomer && !newCustomer.ok) return { error: newCustomer.error };
  if (newCustomer && field(form, "newCustomerConsent") !== "on") return { error: CONSENT_REQUIRED };

  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return { error: "Your salon has no branch yet. Please ask for help." };

  // Privacy rules return nothing if the service belongs to another salon; the database also checks the customer link.
  const { data: service } = await supabase
    .from("services")
    .select("id")
    .eq("id", input.serviceId)
    .eq("active", true)
    .maybeSingle();
  if (!service) return { error: "That service is no longer offered. Please pick another." };

  const start = toUtc(input.date, input.time);
  const end = new Date(start.getTime() + input.lengthMinutes * 60_000);

  if (field(form, "confirm") !== "yes") {
    const check = await clashWarning(supabase, branch.id, start, end);
    if ("error" in check) return check;
    if (check.warning) return { warning: check.warning };
  }

  let customerId = input.customerId;
  if (newCustomer?.ok) {
    const { data, error } = await supabase
      .from("customers")
      .insert({ account_id: salon.id, ...newCustomer.value, consent_at: new Date().toISOString(), consent_purpose: CONSENT_PURPOSE })
      .select("id")
      .single();
    if (error) {
      console.error("new customer failed", error.code);
      return { error: "Could not save the new customer. Please try again." };
    }
    customerId = data.id;
  }

  const { data: booking, error } = await supabase
    .from("bookings")
    .insert({
      account_id: salon.id,
      branch_id: branch.id,
      customer_id: customerId,
      service_id: input.serviceId,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      note: input.note,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createBooking failed", error.code);
    return { error: "Could not save the booking. Please try again." };
  }
  redirect(`/bookings/new?done=${booking.id}`);
}
