"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { requireOwner } from "@/lib/auth";
import { saveError } from "@/lib/save-error";
import { createClient } from "@/lib/supabase/server";
import { readHours, staffSchema } from "@/lib/validation";

export async function saveStaff(id: string | null, _state: ActionState, form: FormData): Promise<ActionState> {
  await requireOwner();
  const input = staffSchema.safeParse({
    ...Object.fromEntries(form),
    active: form.has("active"),
    hours: readHours(form),
  });
  if (!input.success) return { error: input.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_staff", {
    p_id: id,
    ...Object.fromEntries(Object.entries(input.data).map(([key, value]) => [`p_${key}`, value])),
  });
  if (error) return saveError(error);

  revalidatePath("/", "layout");
  redirect("/staff");
}
