import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/validation";

type Me = {
  id: string;
  name: string;
  role: Role;
  salon_id: string;
  salons: { name: string; tax_mode: "gst" | "none" };
};

/** The logged-in person's staff record, or null if they have no salon yet. */
export const getMe = cache(async (): Promise<Me | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) redirect("/login");
  const { data, error } = await supabase
    .from("staff")
    .select("id, name, role, salon_id, salons (name, tax_mode)")
    .eq("user_id", auth.claims.sub)
    .eq("active", true)
    .maybeSingle();
  if (error) throw error;
  return data as Me | null;
});

export async function requireMe() {
  return (await getMe()) ?? redirect("/setup");
}

/** Owner or receptionist. */
export async function requireFrontDesk() {
  const me = await requireMe();
  if (me.role === "stylist") redirect("/");
  return me;
}

export async function requireOwner() {
  const me = await requireMe();
  if (me.role !== "owner") redirect("/");
  return me;
}
