"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/components/action-form";
import { createClient } from "@/lib/supabase/server";
import { field, parseCredentials } from "@/lib/validation";

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "Wrong email or password.",
  user_already_exists: "An account with this email already exists. Sign in instead.",
  email_exists: "An account with this email already exists. Sign in instead.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  over_request_rate_limit: "Too many tries. Please wait a few minutes.",
  email_not_confirmed: "This account isn't confirmed yet. Ask for help.",
};

function friendly(code: string | undefined): string {
  return (code && AUTH_ERRORS[code]) || "Something went wrong. Please try again.";
}

function credentials(form: FormData) {
  return parseCredentials(field(form, "email"), String(form.get("password") ?? ""));
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const input = credentials(form);
  if (!input.ok) return { error: input.error };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.value);
  if (error) {
    if (error.code !== "invalid_credentials") console.error("signIn failed", error.code);
    return { error: friendly(error.code) };
  }
  redirect("/");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const input = credentials(form);
  if (!input.ok) return { error: input.error };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp(input.value);
  if (error) {
    console.error("signUp failed", error.code);
    return { error: friendly(error.code) };
  }
  // With "Confirm email" off, sign-up signs the person in straight away.
  if (!data.session) return { error: "Account created, but sign-in needs email confirmation. Ask for help." };
  redirect("/setup");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
