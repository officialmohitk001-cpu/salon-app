"use server";

import { revalidatePath } from "next/cache";
import { requireFrontDesk } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { MAX_BYTES, MAX_ROWS, parseClients, type ParsedClients } from "@/lib/import-clients";
import { saveError } from "@/lib/save-error";
import { createClient } from "@/lib/supabase/server";

export type Preview = {
  newCount: number;
  knownCount: number;
  sample: { name: string; mobile: string; known: boolean }[];
} & Pick<ParsedClients, "skipped" | "ignored">;

function read(text: string) {
  if (typeof text !== "string" || Buffer.byteLength(text) > MAX_BYTES) return { error: t.import.tooBig };
  const parsed = parseClients(text);
  if (parsed.clients.length > MAX_ROWS) return { error: t.import.tooBig };
  return parsed;
}

export async function previewImport(text: string): Promise<Preview | { error: string }> {
  await requireFrontDesk();
  const parsed = read(text);
  if ("error" in parsed) return parsed;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("known_mobiles", { p_mobiles: parsed.clients.map((client) => client.mobile) });
  if (error) return saveError(error);
  const known = new Set(data as string[]);
  return {
    newCount: parsed.clients.length - known.size,
    knownCount: known.size,
    sample: parsed.clients.slice(0, 10).map(({ name, mobile }) => ({ name, mobile, known: known.has(mobile) })),
    skipped: parsed.skipped,
    ignored: parsed.ignored,
  };
}

/** Reads the same text again, so what is saved is always checked on the server. */
export async function runImport(text: string): Promise<{ added: number; updated: number } | { error: string }> {
  await requireFrontDesk();
  const parsed = read(text);
  if ("error" in parsed) return parsed;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_clients", { p_rows: parsed.clients });
  if (error) return saveError(error);
  revalidatePath("/clients");
  return data;
}
