"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { formatTime, timeGroups } from "@/lib/booking";
import { cancelMine, getMoveTimes, moveMine } from "./actions";

const chip = "flex min-h-12 items-center justify-center rounded-lg border px-3 font-medium";
const chipOn = `${chip} border-brand bg-brand text-white`;
const chipOff = `${chip} border-zinc-300 bg-white text-zinc-900`;
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Day = { date: string; weekday: number; open: boolean };

// Change time (same day and time buttons as the booking page) or cancel, for the customer's own booking.
export function ManageBooking({ token, days, movesLeft }: { token: string; days: Day[]; movesLeft: number }) {
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [times, setTimes] = useState<string[] | "loading" | "error" | null>(null);

  async function pickDay(next: string) {
    setDate(next);
    setTime("");
    setTimes("loading");
    try {
      setTimes((await getMoveTimes(token, next)) ?? "error");
    } catch {
      setTimes("error");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {movesLeft > 0 &&
        (moving ? (
          <section className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4">
            <h2 className="text-lg font-semibold">Pick a new time</h2>
            <div className="grid grid-cols-4 gap-2">
              {days.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  disabled={!d.open}
                  onClick={() => pickDay(d.date)}
                  aria-label={d.open ? undefined : `${d.date}, closed`}
                  className={`${date === d.date ? chipOn : chipOff} flex-col py-1 leading-tight disabled:opacity-40`}
                >
                  <span>{SHORT_DAYS[d.weekday]}</span>
                  <span className="text-sm font-normal">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
                </button>
              ))}
            </div>
            {times === "loading" && <p className="text-zinc-600">Finding free times…</p>}
            {times === "error" && <p className="text-red-800">Couldn&apos;t load free times. Please pick the day again.</p>}
            {Array.isArray(times) && times.length === 0 && <p className="text-zinc-600">No free times on this day. Please try another day.</p>}
            {Array.isArray(times) &&
              timeGroups(times).map((group) => (
                <div key={group.label} className="flex flex-col gap-2">
                  <p className="text-sm font-medium text-zinc-600">{group.label}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {group.times.map((t) => (
                      <button key={t} type="button" onClick={() => setTime(t)} className={time === t ? chipOn : chipOff}>
                        {formatTime(t)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            {time && (
              <ActionForm action={moveMine} submitLabel={`Move to ${formatTime(time)}, ${date.slice(8)}/${date.slice(5, 7)}`} pendingLabel="Moving…" hideOnSuccess>
                <input type="hidden" name="token" value={token} />
                <input type="hidden" name="date" value={date} />
                <input type="hidden" name="time" value={time} />
              </ActionForm>
            )}
            <button type="button" onClick={() => setMoving(false)} className="h-12 rounded-lg border border-zinc-300 font-medium">
              Keep my current time
            </button>
          </section>
        ) : (
          <button type="button" onClick={() => setMoving(true)} className="h-12 rounded-lg bg-brand px-4 font-medium text-white">
            Change time
          </button>
        ))}
      {movesLeft > 0 && <p className="-mt-2 text-sm text-zinc-600">You can change the time {movesLeft === 1 ? "1 more time" : "up to 2 times"}.</p>}
      <ConfirmButton
        id={token}
        action={cancelMine}
        label="Cancel booking"
        question="Cancel this booking? The time will be given to someone else."
        yesLabel="Yes, cancel"
        pendingLabel="Cancelling…"
        noLabel="No, keep it"
      />
    </div>
  );
}
