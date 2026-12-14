"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { parseHours } from "@/lib/hours";
import { requireSalon } from "@/lib/salon";
import { field, parseProfile } from "@/lib/validation";

export async function saveHours(_: FormState, form: FormData): Promise<FormState> {
  const hours = parseHours((name) => field(form, name));
  if (!hours.ok) return { error: hours.error };

  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return { error: "Your salon has no branch yet. Please ask for help." };

  if (hours.value.length) {
    const { error } = await supabase
      .from("branch_hours")
      .upsert(hours.value.map((d) => ({ account_id: salon.id, branch_id: branch.id, ...d })), { onConflict: "branch_id,weekday" });
    if (error) {
      console.error("saveHours upsert failed", error.code);
      return { error: "Could not save opening hours. Please try again." };
    }
  }
  // Days not ticked are closed: remove their rows.
  let closed = supabase.from("branch_hours").delete().eq("branch_id", branch.id);
  if (hours.value.length) closed = closed.not("weekday", "in", `(${hours.value.map((d) => d.weekday).join(",")})`);
  const { error } = await closed;
  if (error) {
    console.error("saveHours delete failed", error.code);
    return { error: "Could not save opening hours. Please try again." };
  }

  revalidatePath("/settings");
  return { message: "Opening hours saved." };
}

// Salon name (whole salon) plus address and phone (its branch). The booking link stays the same.
export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const input = parseProfile({ salonName: field(form, "salonName"), address: field(form, "address"), phone: field(form, "phone") });
  if (!input.ok) return { error: input.error };
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return { error: "Your salon has no branch yet. Please ask for help." };

  const [account, branchUpdate] = await Promise.all([
    supabase.from("accounts").update({ name: input.value.salonName }).eq("id", salon.id).select("id"),
    supabase.from("branches").update({ address: input.value.address, phone: input.value.phone }).eq("id", branch.id).select("id"),
  ]);
  if (account.error || branchUpdate.error || !account.data?.length || !branchUpdate.data?.length) {
    console.error("saveProfile failed", account.error?.code, branchUpdate.error?.code);
    return { error: "Could not save the profile. Please try again." };
  }
  revalidatePath("/", "layout");
  return { message: "Profile saved." };
}