import { clashes, showTime } from "@/lib/booking";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;
const MAX_LENGTH_MS = 600 * 60_000;

// A warning listing bookings at the branch that overlap start-end, or null if none. exceptId skips the booking being moved.
export async function clashWarning(
  supabase: Db,
  branchId: string,
  start: Date,
  end: Date,
  exceptId?: string,
): Promise<{ warning: string | null } | { error: string }> {
  // Look back by the longest possible booking so the starts_at index is used; then apply the clash rule.
  let query = supabase
    .from("bookings")
    .select("id, starts_at, ends_at, customers(name)")
    .eq("branch_id", branchId)
    .in("status", ["booked", "done"]) // "came" can be marked mid-appointment; the time is still taken
    .lt("starts_at", end.toISOString())
    .gt("starts_at", new Date(start.getTime() - MAX_LENGTH_MS).toISOString())
    .order("starts_at");
  if (exceptId) query = query.neq("id", exceptId);
  const { data, error } = await query;
  if (error) {
    console.error("clash check failed", error.code);
    return { error: "Could not check for clashes. Please try again." };
  }
  // Times held by online requests waiting for email (no names are shared for those).
  const held = await supabase.rpc("held_times", { from_time: new Date(start.getTime() - MAX_LENGTH_MS).toISOString(), to_time: end.toISOString() });
  if (held.error) {
    console.error("held_times failed", held.error.code);
    return { error: "Could not check for clashes. Please try again." };
  }
  const heldClash = (held.data as { starts_at: string; ends_at: string; branch_id: string }[]).filter(
    (h) => h.branch_id === branchId && clashes(start, end, new Date(h.starts_at), new Date(h.ends_at)),
  );
  const clashing = data.filter((b) => clashes(start, end, new Date(b.starts_at), new Date(b.ends_at)));
  if (!clashing.length && !heldClash.length) return { warning: null };
  const list = clashing
    .slice(0, 3)
    .map((b) => {
      const name = (b.customers as unknown as { name: string } | null)?.name ?? "a customer";
      return `${name}, ${showTime(b.starts_at)}–${showTime(b.ends_at)}`;
    })
    .concat(heldClash.slice(0, 3).map((h) => `an online request waiting for email, ${showTime(h.starts_at)}–${showTime(h.ends_at)}`))
    .join("; ");
  return { warning: `This clashes with ${list}.` };
}
