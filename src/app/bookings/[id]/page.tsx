import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/action-form";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { TIME_SLOTS, formatTime, hasStarted, historyText, istDay, showDate, showTime, type HistoryRow } from "@/lib/booking";
import { requireSalon } from "@/lib/salon";
import { formatPhone } from "@/lib/validation";
import { cancelBooking, markVisit, moveBooking } from "./actions";
import { ConfirmButton } from "@/components/confirm-button";

export default async function BookingPage({ params }: PageProps<"/bookings/[id]">) {
  const { id } = await params;
  const { supabase, salon } = await requireSalon();

  // Privacy rules return nothing for another salon's booking, so it shows as "not found".
  const { data: booking, error } = await supabase
    .from("bookings")
    .select("id, starts_at, ends_at, note, status, source, customers(name, phone, email, erased_at), services(name)")
    .eq("id", id)
    .maybeSingle();
  if (error && error.code !== "22P02") throw new Error("Could not load the booking.", { cause: error });
  if (!booking) notFound();

  const { data: history } = await supabase
    .from("booking_history")
    .select("changed_at, old_starts_at, new_starts_at, old_ends_at, new_ends_at, old_status, new_status")
    .eq("booking_id", id)
    .order("changed_at");

  const customer = booking.customers as unknown as { name: string; phone: string | null; email: string | null; erased_at: string | null } | null;
  const service = booking.services as unknown as { name: string } | null;
  const cancelled = booking.status === "cancelled";
  const active = booking.status === "booked";
  const started = hasStarted(booking.starts_at);
  const marked = booking.status === "done" || booking.status === "no_show";
  const startHhmm = new Date(booking.starts_at).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
  const length = (new Date(booking.ends_at).getTime() - new Date(booking.starts_at).getTime()) / 60_000;
  // Keep the booking's current time in the list even if it isn't on a 30-minute step (older bookings).
  const slots = TIME_SLOTS.includes(startHhmm) ? TIME_SLOTS : [...TIME_SLOTS, startHhmm].sort();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <Link href="/" className="inline-flex min-h-12 items-center text-zinc-700 underline">
        ← Bookings
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{customer?.name ?? "Customer"}</h1>
        {customer?.phone && <p className="text-zinc-700">{formatPhone(customer.phone)}</p>}
        {customer?.email && <p className="text-zinc-700">{customer.email}</p>}
        <p className="mt-2">
          {service?.name ?? "Service"} · {showDate(booking.starts_at)}, {showTime(booking.starts_at)}–{showTime(booking.ends_at)}
        </p>
        {booking.note && <p className="text-zinc-600">{booking.note}</p>}
        {cancelled && <p className="mt-2 inline-block rounded bg-red-50 px-2 py-1 font-medium text-red-800">Cancelled</p>}
        {booking.status === "done" && <p className="mt-2 inline-block rounded bg-green-50 px-2 py-1 font-medium text-green-800">✓ Came</p>}
        {booking.status === "no_show" && <p className="mt-2 inline-block rounded bg-red-50 px-2 py-1 font-medium text-red-800">✗ Didn&apos;t come</p>}
        {booking.source === "online" && <p className="mt-2 inline-block rounded bg-blue-50 px-2 py-1 text-blue-900">Booked online</p>}
      </div>

      {(active || marked) && started && (
        <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="text-lg font-semibold">{marked ? "Visit marked" : "Did they come?"}</h2>
          {marked ? (
            <ActionForm action={markVisit} submitLabel="Undo mark" variant="secondary">
              <input type="hidden" name="id" value={booking.id} />
              <input type="hidden" name="status" value="booked" />
            </ActionForm>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <ActionForm action={markVisit} submitLabel="✓ Came">
                <input type="hidden" name="id" value={booking.id} />
                <input type="hidden" name="status" value="done" />
              </ActionForm>
              <ActionForm action={markVisit} submitLabel="✗ Didn't come" variant="secondary">
                <input type="hidden" name="id" value={booking.id} />
                <input type="hidden" name="status" value="no_show" />
              </ActionForm>
            </div>
          )}
        </section>
      )}

      {active && customer && !customer.erased_at && (
        <WhatsAppButton customerName={customer.name} phone={customer.phone} service={service?.name ?? "appointment"} salon={salon.name} startsAt={booking.starts_at} />
      )}

      {active && (
        <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="text-lg font-semibold">Move or change</h2>
          <ActionForm action={moveBooking} submitLabel="Save changes">
            <input type="hidden" name="id" value={booking.id} />
            <Field label="Date" name="date" type="date" defaultValue={istDay(booking.starts_at)} required />
            <label className="flex flex-col gap-1">
              <span className="font-medium">Time</span>
              <select
                name="time"
                defaultValue={startHhmm}
                required
                className="h-12 rounded-lg border border-zinc-400 bg-white px-3 text-base text-zinc-900"
              >
                {slots.map((t) => (
                  <option key={t} value={t}>
                    {formatTime(t)}
                  </option>
                ))}
              </select>
            </label>
            <Field label="Length (minutes)" name="lengthMinutes" type="number" inputMode="numeric" min={5} max={600} defaultValue={length} required />
            <Field label="Note (optional)" name="note" maxLength={500} defaultValue={booking.note ?? ""} />
          </ActionForm>
        </section>
      )}
      {active && <ConfirmButton id={booking.id} action={cancelBooking} label="Cancel booking" question="Cancel this booking?" yesLabel="Yes, cancel" pendingLabel="Cancelling…" noLabel="No, keep it" />}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">History</h2>
        <ol className="flex flex-col gap-2">
          {(history as HistoryRow[] | null)?.map((h, i) => (
            <li key={i} className="border-l-2 border-zinc-300 pl-3">
              <p>{historyText(h)}</p>
              <p className="text-sm text-zinc-600">
                {showDate(h.changed_at)}, {showTime(h.changed_at)}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
