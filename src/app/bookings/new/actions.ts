"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/components/action-form";
import { clashes, parseBooking, showTime, toUtc } from "@/lib/booking";
import { searchCustomers } from "@/lib/customers";
import { requireSalon } from "@/lib/salon";
import { field, parseCustomer } from "@/lib/validation";

const MAX_LENGTH_MS = 600 * 60_000;

export async function findCustomers(typed: string) {
  const { supabase } = await requireSalon();
  const { customers } = await searchCustomers(supabase, typed, 6);
  return customers.map(({ id, name, phone }) => ({ id, name, phone }));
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
    : parseCustomer({ name: input.newCustomerName, phone: field(form, "newCustomerPhone"), note: "" });
  if (newCustomer && !newCustomer.ok) return { error: newCustomer.error };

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
    // Look back by the longest possible booking so the starts_at index is used; then apply the clash rule.
    const { data: nearby, error } = await supabase
      .from("bookings")
      .select("starts_at, ends_at, customers(name)")
      .eq("branch_id", branch.id)
      .eq("status", "booked")
      .lt("starts_at", end.toISOString())
      .gt("starts_at", new Date(start.getTime() - MAX_LENGTH_MS).toISOString())
      .order("starts_at");
    if (error) {
      console.error("clash check failed", error.code);
      return { error: "Could not check for clashes. Please try again." };
    }
    const clashing = nearby.filter((b) => clashes(start, end, new Date(b.starts_at), new Date(b.ends_at)));
    if (clashing.length) {
      const list = clashing
        .slice(0, 3)
        .map((b) => `${(b.customers as unknown as { name: string } | null)?.name ?? "a customer"}, ${showTime(b.starts_at)}–${showTime(b.ends_at)}`)
        .join("; ");
      return { warning: `This clashes with ${list}.` };
    }
  }

  let customerId = input.customerId;
  if (newCustomer?.ok) {
    const { data, error } = await supabase
      .from("customers")
      .insert({ account_id: salon.id, ...newCustomer.value })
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
