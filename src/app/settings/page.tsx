import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm, Field } from "@/components/action-form";
import { formatTime } from "@/lib/booking";
import { CLOSING_TIMES, DEFAULT_HOURS, OPENING_TIMES, WEEKDAYS, type DayHours } from "@/lib/hours";
import { requireSalon } from "@/lib/salon";
import { siteUrl } from "@/lib/site";
import { formatPhone } from "@/lib/validation";
import { signOut } from "../login/actions";
import { saveHours, saveProfile } from "./actions";
import { CopyLink } from "./copy-link";

const selectClass = "h-12 min-w-0 flex-1 rounded-lg border border-zinc-400 bg-white px-1 text-sm text-zinc-900";
const rowClass = "flex min-h-14 items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 font-medium";

export default async function SettingsPage() {
  const { supabase, salon } = await requireSalon();
  const branch = salon.branches[0];

  const { data: rows, error } = await supabase
    .from("branch_hours")
    .select("weekday, opens, closes")
    .eq("branch_id", branch?.id ?? "")
    .order("weekday");
  if (error) throw new Error("Could not load opening hours.", { cause: error });
  const saved = rows.length > 0;
  const hours: DayHours[] = saved
    ? rows.map((r) => ({ weekday: r.weekday, opens: r.opens.slice(0, 5), closes: r.closes.slice(0, 5) }))
    : DEFAULT_HOURS;

  const bookingUrl = `${siteUrl() ?? ""}/book/${salon.slug}`;

  // Monday first, Sunday last, like a paper diary.
  const order = [1, 2, 3, 4, 5, 6, 0];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 p-6">
      <h1 className="mb-3 text-2xl font-semibold">Settings</h1>

      <Section title="Salon profile" summary={salon.name}>
        <ActionForm action={saveProfile} submitLabel="Save profile">
          <Field label="Salon name" name="salonName" defaultValue={salon.name} maxLength={100} required />
          <Field label="Address (optional)" name="address" defaultValue={branch?.address ?? ""} maxLength={300} autoComplete="street-address" />
          <Field
            label="Salon phone (optional)"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={branch?.phone ? formatPhone(branch.phone) : ""}
            hint="10-digit mobile number."
          />
          <p className="text-sm text-zinc-600">Changing the name doesn&apos;t change your booking link, so links you&apos;ve shared keep working.</p>
        </ActionForm>
      </Section>

      <Section title="Opening hours" summary={saved ? `${rows.length} day${rows.length === 1 ? "" : "s"} open` : "Not saved yet"} warn={!saved}>
        {!saved && (
          <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
            These are suggested hours. Customers can book online only after you save.
          </p>
        )}
        <ActionForm action={saveHours} submitLabel="Save opening hours">
          {order.map((weekday) => {
            const day = hours.find((d) => d.weekday === weekday);
            return (
              <fieldset key={weekday} className="flex items-center gap-2">
                <label className="flex min-h-12 w-16 shrink-0 items-center gap-2 font-medium">
                  <input type="checkbox" name={`open-${weekday}`} defaultChecked={Boolean(day)} className="h-6 w-6" />
                  {WEEKDAYS[weekday].slice(0, 3)}
                </label>
                <select name={`opens-${weekday}`} defaultValue={day?.opens ?? "10:00"} aria-label={`${WEEKDAYS[weekday]} opens`} className={selectClass}>
                  {OPENING_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true">–</span>
                <select name={`closes-${weekday}`} defaultValue={day?.closes ?? "20:00"} aria-label={`${WEEKDAYS[weekday]} closes`} className={selectClass}>
                  {CLOSING_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
              </fieldset>
            );
          })}
          <p className="text-sm text-zinc-600">Untick a day to mark it closed.</p>
        </ActionForm>
      </Section>

      <Link href="/services" className={rowClass}>
        <span>Services and prices</span>
        <span aria-hidden="true">›</span>
      </Link>

      <Section title="Online booking link" summary="Share with customers">
        <CopyLink url={bookingUrl} />
      </Section>

      <form action={signOut} className="mt-3">
        <button type="submit" className="h-12 w-full rounded-lg border border-zinc-300 bg-white font-medium">
          Sign out
        </button>
      </form>
    </main>
  );
}

// A row that opens on tap to show its settings, so the page stays short.
function Section({ title, summary, warn = false, children }: { title: string; summary: string; warn?: boolean; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-zinc-200 bg-white">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col">
          <span className="font-medium">{title}</span>
          <span className={`text-sm ${warn ? "text-amber-800" : "text-zinc-600"}`}>{summary}</span>
        </span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="flex flex-col gap-3 border-t border-zinc-100 p-4">{children}</div>
    </details>
  );
}
