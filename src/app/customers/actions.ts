"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { requireSalon } from "@/lib/salon";
import { field, formatPhone, parseCustomer } from "@/lib/validation";

function readCustomer(form: FormData) {
  return parseCustomer({ name: field(form, "name"), phone: field(form, "phone"), note: field(form, "note") });
}

type Db = Awaited<ReturnType<typeof requireSalon>>["supabase"];

// Families often share one phone, so a repeat number is only a warning.
async function sharedPhoneNote(supabase: Db, phone: string | null, exceptId?: string): Promise<string> {
  if (!phone) return "";
  let query = supabase.from("customers").select("name").eq("phone", phone).is("erased_at", null).limit(3);
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query;
  if (!data?.length) return "";
  return ` Note: ${data.map((c) => c.name).join(", ")} also ${data.length === 1 ? "has" : "have"} ${formatPhone(phone)}.`;
}

export async function addCustomer(_: FormState, form: FormData): Promise<FormState> {
  const input = readCustomer(form);
  if (!input.ok) return { error: input.error };
  const { supabase, salon } = await requireSalon();
  const shared = await sharedPhoneNote(supabase, input.value.phone);
  const { error } = await supabase.from("customers").insert({ account_id: salon.id, ...input.value });
  if (error) {
    console.error("addCustomer failed", error.code);
    return { error: "Could not save the customer. Please try again." };
  }
  revalidatePath("/customers");
  return { message: `Saved ${input.value.name}.${shared}` };
}

export async function updateCustomer(_: FormState, form: FormData): Promise<FormState> {
  const input = readCustomer(form);
  if (!input.ok) return { error: input.error };
  const id = field(form, "id");
  const { supabase } = await requireSalon();
  const shared = await sharedPhoneNote(supabase, input.value.phone, id);
  // Privacy rules make this match nothing if the customer belongs to another salon.
  const { data, error } = await supabase
    .from("customers")
    .update(input.value)
    .eq("id", id)
    .is("erased_at", null)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("updateCustomer failed", error.code);
    return { error: "Could not save the change. Please try again." };
  }
  revalidatePath("/customers");
  return { message: `Saved.${shared}` };
}
