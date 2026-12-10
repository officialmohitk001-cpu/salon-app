"use server";

import { redirect } from "next/navigation";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { codeSchema, loginSchema } from "@/lib/validation";

export type LoginState = { mobile?: string; error?: string };

/** First submit sends the code; the second one checks it. */
export async function logIn(_state: LoginState, form: FormData): Promise<LoginState> {
  const supabase = await createClient();

  if (!form.has("code")) {
    const input = loginSchema.safeParse(Object.fromEntries(form));
    if (!input.success) return { error: input.error.issues[0].message };
    const { error } = await supabase.auth.signInWithOtp({ phone: input.data.mobile });
    return error ? { error: t.errors.sendFailed } : { mobile: input.data.mobile };
  }

  const input = codeSchema.safeParse(Object.fromEntries(form));
  const mobile = String(form.get("mobile"));
  if (!input.success) return { mobile, error: input.error.issues[0].message };
  const { error } = await supabase.auth.verifyOtp({ phone: input.data.mobile, token: input.data.code, type: "sms" });
  if (error) return { mobile, error: t.errors.wrongCode };

  const claim = await supabase.rpc("claim_staff_invite");
  if (claim.error) throw claim.error;
  redirect("/");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
