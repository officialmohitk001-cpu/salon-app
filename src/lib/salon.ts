import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// The signed-in person's id, or send them to the sign-in page.
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  return { supabase, userId };
}

// The signed-in owner's salon, or send them to set one up.
// Privacy rules in the database return only salons this person belongs to.
export async function requireSalon() {
  const { supabase, userId } = await requireUser();
  const { data: salon, error } = await supabase
    .from("accounts")
    .select("id, name, slug, branches(id, name, phone, address)")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load your salon.", { cause: error });
  if (!salon) redirect("/setup");
  return { supabase, userId, salon };
}
