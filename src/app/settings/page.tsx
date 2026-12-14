import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm, Field } from "@/components/action-form";
import { dayLabel, formatTime, istDate } from "@/lib/booking";
import { logoUrl } from "@/lib/logo";
import { CLOSING_TIMES, DEFAULT_HOURS, OPENING_TIMES, WEEKDAYS, type DayHours } from "@/lib/hours";
import { requireSalon } from "@/lib/salon";
import { siteUrl } from "@/lib/site";
import { formatPhone } from "@/lib/validation";
import { signOut } from "../login/actions";
import { addClosedDate, removeClosedDate, saveHours, saveProfile } from "./actions";
import { CopyLink } from "./copy-link";
import { LogoUpload } from "./logo-upload";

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

  const today = istDate(0);
  const { data: daysOff, error: daysOffError } = await supabase
    .from("closed_dates")
    .select("day, note")
    .eq("branch_id", branch?.id ?? "")
    .gte("day", today)
    .order("day");
  if (daysOffError) throw new Error("Could not load days off.", { cause: daysOffError });
  const breakStart = branch?.break_start?.slice(0, 5) ?? null;
  const breakEnd = branch?.break_end?.slice(0, 5) ?? null;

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
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 font-medium">On your customer booking page</legend>
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="showAddress" defaultChecked={salon.show_address} className="h-6 w-6" />
              Show address
            </label>
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="showPhone" defaultChecked={salon.show_phone} className="h-6 w-6" />
              Show Call button
            </label>
          </fieldset>
          <p className="text-sm text-zinc-600">Changing the name doesn&apos;t change your booking link, so links you&apos;ve shared keep working.</p>
        </ActionForm>
        <div className="border-t border-zinc-100 pt-4">
          <LogoUpload currentUrl={salon.logo_path ? logoUrl(salon.logo_path) : null} salonName={salon.name} />
        </div>
      </Section>

      <Section title="Opening hours" summary={saved ? `${rows.length} day${rows.length === 1 ? "" : "s"} open${breakStart ? ` · break ${formatTime(breakStart)}` : ""}` : "Not saved yet"} warn={!saved}>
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
          <fieldset className="flex flex-col gap-2 border-t border-zinc-100 pt-3">
            <label className="flex min-h-12 items-center gap-2 font-medium">
              <input type="checkbox" name="breakOn" defaultChecked={Boolean(breakStart)} className="h-6 w-6" />
              Daily break
            </label>
            <div className="flex items-center gap-2">
              <select name="breakStart" defaultValue={breakStart ?? "13:00"} aria-label="Break starts" className={selectClass}>
                {OPENING_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {formatTime(t)}
                  </option>
                ))}
              </select>
              <span aria-hidden="true">–</span>
              <select name="breakEnd" defaultValue={breakEnd ?? "14:00"} aria-label="Break ends" className={selectClass}>
                {CLOSING_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {formatTime(t)}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-zinc-600">Customers can&apos;t book online during the break. It applies to every open day.</p>
          </fieldset>
        </ActionForm>
      </Section>

      <Section title="Holidays and days off" summary={daysOff.length ? `${daysOff.length} coming up` : "None coming up"}>
        {daysOff.length > 0 && (
          <ul className="flex flex-col gap-2">
            {daysOff.map((d) => (
              <li key={d.day} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2">
                <span>
                  <span className="block font-medium">{dayLabel(d.day, today, istDate(1))}</span>
                  {d.note && <span className="text-sm text-zinc-600">{d.note}</span>}
                </span>
                <ActionForm action={removeClosedDate} submitLabel="Remove" pendingLabel="Removing…" variant="secondary">
                  <input type="hidden" name="day" value={d.day} />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addClosedDate} submitLabel="Add day off" clearOnSuccess>
          <Field label="Date" name="day" type="date" min={today} required />
          <Field label="Note (optional, only you see it)" name="note" maxLength={100} placeholder="Diwali" autoComplete="off" />
        </ActionForm>
        <p className="text-sm text-zinc-600">On these days customers can&apos;t book online. You can still add bookings yourself.</p>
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
    // suppressHydrationWarning: tapping a row open before the page finishes loading is fine; it just stays open.
    <details className="group rounded-xl border border-zinc-200 bg-white" suppressHydrationWarning>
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
