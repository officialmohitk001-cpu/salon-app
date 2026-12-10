"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { requireFrontDesk } from "@/lib/auth";
import { findClients } from "@/lib/clients";
import { t } from "@/lib/i18n";
import { saveError } from "@/lib/save-error";
import { createClient } from "@/lib/supabase/server";
import { clientSchema } from "@/lib/validation";

/** Not a ?q= web address: names and numbers would end up in server logs and browser history. */
export async function searchClients(query: string) {
  await requireFrontDesk();
  return findClients(String(query).slice(0, 100));
}

export async function saveClient(id: string | null, _state: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireFrontDesk();
  const input = clientSchema.safeParse({ ...Object.fromEntries(form), message_consent: form.has("message_consent") });
  if (!input.success) return { error: input.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("clients").update(input.data).eq("id", id).select("id")
    : await supabase.from("clients").insert({ ...input.data, salon_id: me.salon_id }).select("id");
  if (error) return saveError(error);
  if (data.length === 0) return { error: t.errors.generic };

  revalidatePath("/clients");
  redirect("/clients");
}
