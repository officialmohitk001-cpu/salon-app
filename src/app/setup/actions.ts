"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/components/action-form";
import { requireUser } from "@/lib/salon";
import { field, parseSalonSetup } from "@/lib/validation";

export async function createSalon(_: FormState, form: FormData): Promise<FormState> {
  const input = parseSalonSetup({
    salonName: field(form, "salonName"),
    branchName: field(form, "branchName"),
    branchPhone: field(form, "branchPhone"),
  });
  if (!input.ok) return { error: input.error };

  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("create_salon", {
    salon_name: input.value.salonName,
    branch_name: input.value.branchName,
    branch_phone: input.value.branchPhone,
  });
  if (error && error.hint !== "already_has_salon") {
    console.error("create_salon failed", error.code);
    return { error: "Could not save your salon. Please try again." };
  }
  redirect("/services");
}
