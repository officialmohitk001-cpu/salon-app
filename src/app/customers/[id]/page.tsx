import Link from "next/link";
import { notFound } from "next/navigation";
import { showDate, showTime, visitLabel, visitSummary } from "@/lib/booking";
import { requireSalon } from "@/lib/salon";
import { formatPhone } from "@/lib/validation";

const LIMIT = 200;

const LABEL_STYLE: Record<ReturnType<typeof visitLabel>, string> = {
  Came: "bg-green-50 text-green-800",
  "Didn't come": "bg-red-50 text-red-800",
  Cancelled: "bg-zinc-100 text-zinc-700",
  Upcoming: "bg-purple-50 text-brand",
  "Not marked": "bg-amber-50 text-amber-900",
};

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  const { supabase } = await requireSalon();

  // Privacy rules return nothing for another salon's customer, so it shows as "not found".
  const { data: customer, error } = await supabase
    .from("customers")
    .select("id, name, phone, email, note")
    .eq("id", id)
    .is("erased_at", null)
    .maybeSingle();
  if (error && error.code !== "22P02") throw new Error("Could not load the customer.", { cause: error });
  if (!customer) notFound();

  const { data: rows, error: bookingsError } = await supabase
    .from("bookings")
    .select("id, starts_at, ends_at, status, source, services(name)")
    .eq("customer_id", id)
    .in("status", ["booked", "done", "no_show", "cancelled"])
    .order("starts_at", { ascending: false })
    .limit(LIMIT);
  if (bookingsError) throw new Error("Could not load the visit history.", { cause: bookingsError });
  const bookings = rows as unknown as { id: string; starts_at: string; ends_at: string; status: string; source: string; services: { name: string } | null }[];
  const now = Date.parse(new Date().toISOString()); // read once so labels and totals agree
  const sum = visitSummary(bookings, now);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <Link href="/customers" className="inline-flex min-h-12 items-center text-zinc-700 underline">
        ← Customers
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{customer.name}</h1>
        {customer.phone && (
          <a href={`tel:${customer.phone}`} className="block text-zinc-700 underline">
            {formatPhone(customer.phone)}
          </a>
        )}
        {customer.email && <p className="break-all text-zinc-700">{customer.email}</p>}
        {customer.note && <p className="mt-1 text-zinc-600">{customer.note}</p>}
        <p className="mt-2 text-zinc-700">{sum.lastVisit ? `Last visit ${showDate(sum.lastVisit)}` : "No visits marked yet"}</p>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Came" value={sum.came} className="text-green-800" />
        <Stat label="Didn't come" value={sum.noShow} className="text-red-800" />
        <Stat label="Upcoming" value={sum.upcoming} className="text-brand" />
      </dl>

      <Link href={`/bookings/new?customer=${customer.id}`} className="flex h-12 items-center justify-center rounded-lg bg-brand px-4 font-medium text-white">
        + New booking for {customer.name}
      </Link>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Visit history</h2>
        {bookings.length === 0 && <p className="rounded-xl border border-zinc-200 bg-white p-4 text-zinc-600">No bookings yet.</p>}
        <ul className="flex flex-col gap-2">
          {bookings.map((b) => {
            const label = visitLabel(b, now);
            return (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-3">
                  <div className="min-w-0">
                    <p className="font-medium">{showDate(b.starts_at)}, {showTime(b.starts_at)}</p>
                    <p className="text-zinc-700">
                      {b.services?.name ?? "Service"}
                      {b.source === "online" && <span className="text-sm text-blue-900"> · Online</span>}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded px-2 py-1 text-sm font-medium ${LABEL_STYLE[label]}`}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {bookings.length === LIMIT && <p className="text-sm text-zinc-600">Showing the latest {LIMIT} bookings.</p>}
      </section>
    </main>
  );
}

function Stat({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3">
      <dd className={`text-2xl font-semibold ${className}`}>{value}</dd>
      <dt className="text-sm text-zinc-600">{label}</dt>
    </div>
  );
}
