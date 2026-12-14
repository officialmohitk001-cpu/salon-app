"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { istDate } from "@/lib/booking";
import { parseBreak, parseHours } from "@/lib/hours";
import { LOGO_MAX_BYTES } from "@/lib/logo";
import { requireSalon } from "@/lib/salon";
import { field, parseProfile } from "@/lib/validation";

export async function saveHours(_: FormState, form: FormData): Promise<FormState> {
  const hours = parseHours((name) => field(form, name));
  if (!hours.ok) return { error: hours.error };
  const breakTime = parseBreak((name) => field(form, name));
  if (!breakTime.ok) return { error: breakTime.error };

  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return { error: "Your salon has no branch yet. Please ask for help." };

  if (hours.value.length) {
    const { error } = await supabase
      .from("branch_hours")
      .upsert(hours.value.map((d) => ({ account_id: salon.id, branch_id: branch.id, ...d })), { onConflict: "branch_id,weekday" });
    if (error) {
      console.error("saveHours upsert failed", error.code);
      return { error: "Could not save opening hours. Please try again." };
    }
  }
  // Days not ticked are closed: remove their rows.
  let closed = supabase.from("branch_hours").delete().eq("branch_id", branch.id);
  if (hours.value.length) closed = closed.not("weekday", "in", `(${hours.value.map((d) => d.weekday).join(",")})`);
  const { error } = await closed;
  if (error) {
    console.error("saveHours delete failed", error.code);
    return { error: "Could not save opening hours. Please try again." };
  }

  const { data: saved, error: breakError } = await supabase
    .from("branches")
    .update({ break_start: breakTime.value?.start ?? null, break_end: breakTime.value?.end ?? null })
    .eq("id", branch.id)
    .select("id");
  if (breakError || !saved?.length) {
    if (breakError) console.error("saveHours break failed", breakError.code);
    return { error: "Could not save the break. Please try again." };
  }

  revalidatePath("/settings");
  return { message: "Opening hours saved." };
}

// Salon name (whole salon) plus address and phone (its branch). The booking link stays the same.
export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const input = parseProfile({ salonName: field(form, "salonName"), address: field(form, "address"), phone: field(form, "phone") });
  if (!input.ok) return { error: input.error };
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return { error: "Your salon has no branch yet. Please ask for help." };

  const [account, branchUpdate] = await Promise.all([
    supabase
      .from("accounts")
      .update({ name: input.value.salonName, show_address: field(form, "showAddress") === "on", show_phone: field(form, "showPhone") === "on" })
      .eq("id", salon.id)
      .select("id"),
    supabase.from("branches").update({ address: input.value.address, phone: input.value.phone }).eq("id", branch.id).select("id"),
  ]);
  if (account.error || branchUpdate.error || !account.data?.length || !branchUpdate.data?.length) {
    console.error("saveProfile failed", account.error?.code, branchUpdate.error?.code);
    return { error: "Could not save the profile. Please try again." };
  }
  revalidatePath("/", "layout");
  return { message: "Profile saved." };
}
// The phone shrinks the logo to a small WebP square before sending; the server and storage check it again.
export async function uploadLogo(_: FormState, form: FormData): Promise<FormState> {
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Please choose a picture first." };
  if (file.type !== "image/webp" || file.size > LOGO_MAX_BYTES) return { error: "That picture couldn't be used. Please try another one." };

  const { supabase, salon } = await requireSalon();
  const path = `${salon.id}/logo-${Date.now()}.webp`;
  const { error: uploadError } = await supabase.storage.from("logos").upload(path, file, { contentType: "image/webp", upsert: false });
  if (uploadError) {
    console.error("logo upload failed", uploadError.message);
    return { error: "Could not upload the logo. Please try again." };
  }
  const { error } = await supabase.from("accounts").update({ logo_path: path }).eq("id", salon.id);
  if (error) {
    console.error("logo save failed", error.code);
    await supabase.storage.from("logos").remove([path]);
    return { error: "Could not save the logo. Please try again." };
  }
  if (salon.logo_path) await supabase.storage.from("logos").remove([salon.logo_path]); // old logo no longer needed
  revalidatePath("/", "layout");
  return { message: "Logo saved." };
}

export async function removeLogo(): Promise<FormState> {
  const { supabase, salon } = await requireSalon();
  if (!salon.logo_path) return { message: "No logo to remove." };
  const { error } = await supabase.from("accounts").update({ logo_path: null }).eq("id", salon.id);
  if (error) {
    console.error("logo remove failed", error.code);
    return { error: "Could not remove the logo. Please try again." };
  }
  await supabase.storage.from("logos").remove([salon.logo_path]);
  revalidatePath("/", "layout");
  return { message: "Logo removed." };
}

export async function addClosedDate(_: FormState, form: FormData): Promise<FormState> {
  const day = field(form, "day");
  const note = field(form, "note");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < istDate(0) || day > istDate(366)) {
    return { error: "Please pick a date from today up to a year ahead." };
  }
  if (note.length > 100) return { error: "The note is too long (100 letters at most)." };
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  if (!branch) return { error: "Your salon has no branch yet. Please ask for help." };
  const { error } = await supabase
    .from("closed_dates")
    .upsert({ account_id: salon.id, branch_id: branch.id, day, note: note || null }, { onConflict: "branch_id,day" });
  if (error) {
    console.error("addClosedDate failed", error.code);
    return { error: "Could not save the day off. Please try again." };
  }
  revalidatePath("/settings");
  return { message: "Day off saved." };
}

export async function removeClosedDate(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];
  const { error } = await supabase.from("closed_dates").delete().eq("branch_id", branch?.id ?? "").eq("day", field(form, "day"));
  if (error) {
    console.error("removeClosedDate failed", error.code);
    return { error: "Could not remove the day off. Please try again." };
  }
  revalidatePath("/settings");
  return undefined;
}
