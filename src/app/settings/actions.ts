"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { parseHours } from "@/lib/hours";
import { requireSalon } from "@/lib/salon";
import { field } from "@/lib/validation";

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
