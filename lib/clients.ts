import "server-only";
import { createClient } from "@/lib/supabase/server";
import { clientFilter } from "@/lib/validation";

export const CLIENTS_SHOWN = 50;

export type ClientRow = { id: string; name: string; mobile: string; tags: string[] };

/** The first matches by name. Empty text lists everyone, up to the limit. */
export async function findClients(query: string): Promise<ClientRow[]> {
  const supabase = await createClient();
  let request = supabase.from("clients").select("id, name, mobile, tags").order("name").limit(CLIENTS_SHOWN);
  const filter = clientFilter(query);
  if (filter) request = request.ilike(filter.column, filter.pattern);
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
