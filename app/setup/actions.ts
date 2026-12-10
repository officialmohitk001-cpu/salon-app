"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { getMe } from "@/lib/auth";
import { saveError } from "@/lib/save-error";
import { createClient } from "@/lib/supabase/server";
import { ownerNameSchema, salonSchema } from "@/lib/validation";

export async function acceptInvite(staffId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invite", { p_staff_id: staffId });
  if (error) throw error;
  revalidatePath("/", "layout");
  redirect("/");
}

export async function saveSalon(_state: ActionState, form: FormData): Promise<ActionState> {
  const me = await getMe();
  if (me && me.role !== "owner") redirect("/");

  const fields = { ...Object.fromEntries(form), weekly_offs: form.getAll("weekly_offs") };
  const salon = salonSchema.safeParse(fields);
  if (!salon.success) return { error: salon.error.issues[0].message };
  const owner = me ? null : ownerNameSchema.safeParse(fields);
  if (owner && !owner.success) return { error: owner.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_salon", {
    ...Object.fromEntries(Object.entries(salon.data).map(([key, value]) => [`p_${key}`, value])),
    p_owner_name: owner?.data.owner_name ?? null,
  });
  if (error) return saveError(error);

  revalidatePath("/", "layout");
  if (!me) redirect("/services");
  return { saved: true };
}
