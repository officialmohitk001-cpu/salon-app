"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { cancelBooking } from "./actions";

// Asks once more before cancelling, so one wrong tap can't cancel a booking.
export function CancelButton({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="h-12 rounded-lg border border-red-700 font-medium text-red-800">
        Cancel booking
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-red-200 p-4">
      <p className="font-medium">Cancel this booking?</p>
      <ActionForm action={cancelBooking} submitLabel="Yes, cancel" pendingLabel="Cancelling…">
        <input type="hidden" name="id" value={id} />
      </ActionForm>
      <button type="button" onClick={() => setAsking(false)} className="h-12 rounded-lg border border-zinc-300 font-medium">
        No, keep it
      </button>
    </div>
  );
}
