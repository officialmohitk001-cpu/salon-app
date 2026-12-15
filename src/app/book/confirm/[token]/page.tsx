import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { showDate, showTime } from "@/lib/booking";
import { createClient } from "@/lib/supabase/server";
import { bookingDays } from "@/lib/slots";
import { loadPage } from "../../[slug]/actions";
import { confirmRequest, loadManage, type ManageDetails } from "./actions";
import { ManageBooking } from "./manage-booking";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

// Opening the link only shows the details. Some email apps open links by themselves to scan them,
// so the booking is confirmed only when the customer taps the button.
export default async function ConfirmPage({ params }: PageProps<"/book/confirm/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f]{64}$/.test(token) ? await supabase.rpc("request_details", { token }) : { data: null };
  const details = data as { salon: string; service: string; starts_at: string; name: string } | null;
  // Once confirmed, the same link manages the booking.
  const booking = details ? null : await loadManage(token);
  if (booking) return <Manage token={token} booking={booking} />;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      {details ? (
        <>
          <div>
            <p className="text-zinc-600">Confirm your booking at</p>
            <h1 className="text-2xl font-semibold">{details.salon}</h1>
          </div>
          <p className="text-lg">
            {details.name}: <strong>{details.service}</strong> on {showDate(details.starts_at)} at {showTime(details.starts_at)}
          </p>
          <ActionForm action={confirmRequest} submitLabel="Confirm my booking" pendingLabel="Confirming…" hideOnSuccess>
            <input type="hidden" name="token" value={token} />
          </ActionForm>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">This link has expired or was already used</h1>
          <p className="text-zinc-600">
            If you already confirmed, your booking is saved. Otherwise the time was released after 30 minutes. Please book again
            from the salon&apos;s booking link.
          </p>
        </>
      )}
    </main>
  );
}

async function Manage({ token, booking }: { token: string; booking: ManageDetails }) {
  const page = booking.can_change ? await loadPage(booking.slug) : null;
  const openDays = new Set(page?.hours.map((h) => h.weekday));
  const days = bookingDays().map((d) => ({ ...d, open: openDays.has(d.weekday) && !page?.closed.includes(d.date) }));
  const status =
    booking.status === "cancelled"
      ? { text: booking.cancelled_by_customer ? "You cancelled this booking." : "This booking was cancelled by the salon.", style: "bg-red-50 text-red-800" }
      : booking.status === "booked"
        ? { text: booking.moves_left < 2 ? "Confirmed · time changed" : "Confirmed", style: "bg-green-50 text-green-800" }
        : { text: "This visit is over. Thank you!", style: "bg-zinc-100 text-zinc-700" };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <div>
        <p className="text-zinc-600">Your booking at</p>
        <h1 className="text-2xl font-semibold">{booking.salon}</h1>
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-4">
        <p className="text-sm font-medium text-zinc-600">{showDate(booking.starts_at)}</p>
        <p className="text-2xl font-semibold">
          {showTime(booking.starts_at)} <span className="text-lg font-normal text-zinc-600">to {showTime(booking.ends_at)}</span>
        </p>
        <p className="text-lg">{booking.service}</p>
        <p className={`self-start rounded px-2 py-1 text-sm font-medium ${status.style}`}>{status.text}</p>
      </div>
      {booking.can_change && page ? (
        <ManageBooking key={booking.starts_at} token={token} days={days} movesLeft={booking.moves_left} />
      ) : (
        booking.status === "booked" && (
          <p className="text-zinc-600">It&apos;s less than 2 hours to your booking, so it can&apos;t be changed online. Please call the salon.</p>
        )
      )}
      <Link href={`/book/${booking.slug}`} className="text-center text-zinc-700 underline">
        Make another booking
      </Link>
    </main>
  );
}
