import { SUPABASE_URL } from "./supabase/env";

// Public web address of a salon logo stored in the "logos" bucket.
export function logoUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/logos/${path}`;
}

export const LOGO_MAX_BYTES = 512 * 1024;
