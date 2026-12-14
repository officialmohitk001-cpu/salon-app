import Link from "next/link";
import { istDate, showDate, showTime } from "@/lib/booking";
import { requireSalon } from "@/lib/salon";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { BookingForm } from "./booking-form";

export default async function NewBookingPage({ searchParams }: PageProps<"/bookings/new">) {
  const { done } = await searchParams;
  const { supabase, salon } = await requireSalon();

  const { data: services, error } = await supabase
    .from("services")
    .select("id, name, length_minutes")
    .eq("active", true)
    .order("name");
  if (error) throw new Error("Could not load services.", { cause: error });

  // Read the saved booking back, so "Booked" is shown only if it really is in the database.
  const { data: booked } =
    typeof done === "string"
      ? await supabase.from("bookings").select("starts_at, customers(name, phone), services(name)").eq("id", done).maybeSingle()
      : { data: null };
  const bookedCustomer = booked?.customers as unknown as { name: string; phone: string | null } | null;
  const bookedName = bookedCustomer?.name;
  const bookedService = (booked?.services as unknown as { name: string } | null)?.name;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <Link href="/" className="text-zinc-700 underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">New booking</h1>
      {booked && (
        <div className="flex flex-col gap-3">
          <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">
            Booked {bookedName} for {bookedService} on {showDate(booked.starts_at)} at {showTime(booked.starts_at)}.
          </p>
          {bookedCustomer && (
            <WhatsAppButton
              customerName={bookedCustomer.name}
              phone={bookedCustomer.phone}
              service={bookedService ?? "appointment"}
              salon={salon.name}
              startsAt={booked.starts_at}
            />
          )}
        </div>
      )}
      {services.length === 0 ? (
        <p className="text-zinc-600">
          Add a service first.{" "}
          <Link href="/services" className="font-medium underline">
            Go to Services
          </Link>
        </p>
      ) : (
        <BookingForm key={typeof done === "string" ? done : "new"} services={services} today={istDate(0)} tomorrow={istDate(1)} />
      )}
    </main>
  );
}
