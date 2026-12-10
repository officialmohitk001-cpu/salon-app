"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { emailSchema, loginSchema, newPasswordSchema } from "@/lib/validation";

export async function logIn(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = loginSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);
  if (error) {
    const wrong = error.code === "invalid_credentials" || error.code === "email_not_confirmed";
    return { error: wrong ? t.errors.wrongLogin : t.errors.loginFailed };
  }
  redirect("/");
}

export type PasswordState = { email?: string; error?: string };

/** For new people and forgotten passwords. First submit emails a code; the second checks it and saves the password. */
export async function setPassword(_state: PasswordState, form: FormData): Promise<PasswordState> {
  const supabase = await createClient();

  if (!form.has("code")) {
    const input = emailSchema.safeParse(Object.fromEntries(form));
    if (!input.success) return { error: input.error.issues[0].message };
    const { error } = await supabase.auth.signInWithOtp({ email: input.data.email });
    return error ? { error: t.errors.sendFailed } : { email: input.data.email };
  }

  const input = newPasswordSchema.safeParse(Object.fromEntries(form));
  const email = String(form.get("email"));
  if (!input.success) return { email, error: input.error.issues[0].message };
  const { error } = await supabase.auth.verifyOtp({ email: input.data.email, token: input.data.code, type: "email" });
  if (error) return { email, error: t.errors.wrongCode };

  const update = await supabase.auth.updateUser({ password: input.data.password });
  if (update.error && update.error.code !== "same_password") {
    // The code is used up, so start again instead of leaving them logged in without a known password.
    await supabase.auth.signOut({ scope: "local" });
    return { error: t.errors.passwordFailed };
  }
  redirect("/");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
