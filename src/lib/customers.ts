import type { createClient } from "@/lib/supabase/server";
import { containsPattern, parseSearch } from "@/lib/validation";

type Db = Awaited<ReturnType<typeof createClient>>;

// Customers matching typed name or phone digits. Privacy rules limit this to the signed-in owner's salon.
export async function searchCustomers(supabase: Db, typed: string, limit: number) {
  const search = parseSearch(typed);
  let query = supabase
    .from("customers")
    .select("id, name, phone, email, note, consent_at")
    .is("erased_at", null)
    .order("name")
    .limit(limit);
  if (search?.kind === "phone") query = query.like("phone", containsPattern(search.digits));
  if (search?.kind === "email") query = query.ilike("email", containsPattern(search.text));
  if (search?.kind === "name") query = query.ilike("name", containsPattern(search.text));
  const { data, error } = await query;
  if (error) throw new Error("Could not load customers.", { cause: error });
  return { customers: data, searched: search !== null };
}
