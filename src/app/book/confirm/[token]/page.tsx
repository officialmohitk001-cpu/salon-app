import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { showDate, showTime } from "@/lib/booking";
import { createClient } from "@/lib/supabase/server";
import { confirmRequest } from "./actions";

export const metadata: Metadata = { title: "Confirm your booking", robots: { index: false } };

// Opening the link only shows the details. Some email apps open links by themselves to scan them,
// so the booking is confirmed only when the customer taps the button.
export default async function ConfirmPage({ params }: PageProps<"/book/confirm/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f]{64}$/.test(token) ? await supabase.rpc("request_details", { token }) : { data: null };
  const details = data as { salon: string; service: string; starts_at: string; name: string } | null;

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
