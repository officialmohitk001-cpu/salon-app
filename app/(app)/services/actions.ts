"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { requireOwner } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { saveError } from "@/lib/save-error";
import { createClient } from "@/lib/supabase/server";
import { serviceSchema } from "@/lib/validation";

export async function saveService(id: string | null, _state: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireOwner();
  const input = serviceSchema.safeParse({ ...Object.fromEntries(form), active: form.has("active") });
  if (!input.success) return { error: input.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("services").update(input.data).eq("id", id).select("id")
    : await supabase.from("services").insert({ ...input.data, salon_id: me.salon_id }).select("id");
  if (error) return saveError(error);
  if (data.length === 0) return { error: t.errors.generic };

  revalidatePath("/", "layout");
  redirect("/services");
}
