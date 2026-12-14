import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { logoUrl } from "@/lib/logo";
import { bookingDays } from "@/lib/slots";
import { formatPhone } from "@/lib/validation";
import { loadPage } from "./actions";
import { BookingRequestForm } from "./booking-request-form";

export const metadata: Metadata = { title: "Book an appointment" };

// Public page: no sign-in. Shows only what the database's public actions return.
export default async function PublicBookingPage({ params }: PageProps<"/book/[slug]">) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) notFound();

  const openDays = new Set(page.hours.map((h) => h.weekday));
  const days = bookingDays().map((d) => ({ ...d, open: openDays.has(d.weekday) && !page.closed.includes(d.date) }));
  const ready = page.services.length > 0 && openDays.size > 0;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          {page.logo_path ? (
            // eslint-disable-next-line @next/next/no-img-element -- tiny logo from our own storage; no resizing needed
            <img src={logoUrl(page.logo_path)} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full border border-zinc-200 object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand text-xl font-semibold text-white">
              {page.name.trim().charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold">{page.name}</h1>
            <p className="text-zinc-600">Book an appointment</p>
          </div>
        </div>
        {(page.address || page.phone) && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-3">
            {page.address ? <p className="text-sm text-zinc-700">{page.address}</p> : <span />}
            {page.phone && (
              <a
                href={`tel:${page.phone}`}
                aria-label={`Call ${page.name}, ${formatPhone(page.phone)}`}
                className="flex min-h-12 shrink-0 items-center rounded-lg border border-brand px-4 font-medium text-brand"
              >
                Call
              </a>
            )}
          </div>
        )}
      </header>
      {ready ? (
        <BookingRequestForm slug={slug} salonName={page.name} services={page.services} days={days} />
      ) : (
        <p className="text-zinc-600">This salon isn&apos;t taking online bookings yet. Please call the salon.</p>
      )}
    </main>
  );
}
