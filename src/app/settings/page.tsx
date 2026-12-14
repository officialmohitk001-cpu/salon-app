import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { formatTime } from "@/lib/booking";
import { CLOSING_TIMES, DEFAULT_HOURS, OPENING_TIMES, WEEKDAYS, type DayHours } from "@/lib/hours";
import { requireSalon } from "@/lib/salon";
import { siteUrl } from "@/lib/site";
import { signOut } from "../login/actions";
import { saveHours } from "./actions";
import { CopyLink } from "./copy-link";

const selectClass = "h-12 rounded-lg border border-zinc-400 bg-white px-2 text-base text-zinc-900";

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Link
        href="/services"
        className="flex min-h-14 items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 font-medium"
      >
        <span>Services and prices</span>
        <span aria-hidden="true">›</span>
      </Link>

      <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Opening hours</h2>
        {!saved && (
          <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
            Not saved yet. These are suggested hours. Customers can book online only after you save.
          </p>
        )}
        <ActionForm action={saveHours} submitLabel="Save opening hours">
          {order.map((weekday) => {
            const day = hours.find((d) => d.weekday === weekday);
            return (
              <fieldset key={weekday} className="flex flex-col gap-2 border-b border-zinc-100 pb-3">
                <label className="flex min-h-12 items-center gap-3 font-medium">
                  <input type="checkbox" name={`open-${weekday}`} defaultChecked={Boolean(day)} className="h-6 w-6" />
                  {WEEKDAYS[weekday]}
                </label>
                <div className="flex items-center gap-2">
                  <select name={`opens-${weekday}`} defaultValue={day?.opens ?? "10:00"} aria-label={`${WEEKDAYS[weekday]} opens`} className={selectClass}>
                    {OPENING_TIMES.map((t) => (
                      <option key={t} value={t}>
                        {formatTime(t)}
                      </option>
                    ))}
                  </select>
                  <span>to</span>
                  <select name={`closes-${weekday}`} defaultValue={day?.closes ?? "20:00"} aria-label={`${WEEKDAYS[weekday]} closes`} className={selectClass}>
                    {CLOSING_TIMES.map((t) => (
                      <option key={t} value={t}>
                        {formatTime(t)}
                      </option>
                    ))}
                  </select>
                </div>
              </fieldset>
            );
          })}
          <p className="text-sm text-zinc-600">Untick a day to mark it closed.</p>
        </ActionForm>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Your online booking link</h2>
        <p className="text-zinc-600">Share this with customers so they can book online themselves.</p>
        <CopyLink url={bookingUrl} />
      </section>

      <form action={signOut}>
        <button type="submit" className="h-12 w-full rounded-lg border border-zinc-300 bg-white font-medium">
          Sign out
        </button>
      </form>
    </main>
  );
}
