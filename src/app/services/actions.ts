"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { requireSalon } from "@/lib/salon";
import { field, parseService } from "@/lib/validation";

function readService(form: FormData) {
  return parseService({
    name: field(form, "name"),
    lengthMinutes: field(form, "lengthMinutes"),
    price: field(form, "price"),
  });
}

export async function addService(_: FormState, form: FormData): Promise<FormState> {
  const input = readService(form);
  if (!input.ok) return { error: input.error };
  const { supabase, salon } = await requireSalon();
  const { error } = await supabase.from("services").insert({
    account_id: salon.id,
    name: input.value.name,
    length_minutes: input.value.lengthMinutes,
    price_paise: input.value.pricePaise,
  });
  if (error) {
    console.error("addService failed", error.code);
    return { error: "Could not add the service. Please try again." };
  }
  revalidatePath("/services");
  return { message: `Added ${input.value.name}.` };
}

export async function updateService(_: FormState, form: FormData): Promise<FormState> {
  const input = readService(form);
  if (!input.ok) return { error: input.error };
  const { supabase } = await requireSalon();
  // Privacy rules make this match nothing if the service belongs to another salon.
  const { data, error } = await supabase
    .from("services")
    .update({ name: input.value.name, length_minutes: input.value.lengthMinutes, price_paise: input.value.pricePaise })
    .eq("id", field(form, "id"))
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("updateService failed", error.code);
    return { error: "Could not save the change. Please try again." };
  }
  revalidatePath("/services");
  return { message: "Saved." };
}

export async function setServiceActive(_: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireSalon();
  const active = field(form, "active") === "true";
  const { data, error } = await supabase
    .from("services")
    .update({ active })
    .eq("id", field(form, "id"))
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("setServiceActive failed", error.code);
    return { error: "Could not save the change. Please try again." };
  }
  revalidatePath("/services");
  return undefined;
}
