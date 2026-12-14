import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bookingDays } from "@/lib/slots";
import { loadPage } from "./actions";
import { BookingRequestForm } from "./booking-request-form";

export const metadata: Metadata = { title: "Book an appointment" };

// Public page: no sign-in. Shows only what the database's public actions return.
export default async function PublicBookingPage({ params }: PageProps<"/book/[slug]">) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) notFound();

  const openDays = new Set(page.hours.map((h) => h.weekday));
  const days = bookingDays().map((d) => ({ ...d, open: openDays.has(d.weekday) }));
  const ready = page.services.length > 0 && openDays.size > 0;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <div>
        <p className="text-zinc-600">Book an appointment at</p>
        <h1 className="text-2xl font-semibold">{page.name}</h1>
      </div>
      {ready ? (
        <BookingRequestForm slug={slug} salonName={page.name} services={page.services} days={days} />
      ) : (
        <p className="text-zinc-600">This salon isn&apos;t taking online bookings yet. Please call the salon.</p>
      )}
    </main>
  );
}
