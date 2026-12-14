"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Field } from "@/components/action-form";
import { formatDate, formatTime, timeGroups } from "@/lib/booking";
import { formatRupees } from "@/lib/validation";
import { getFreeTimes, requestBooking, type PublicService } from "./actions";

const chip = "flex min-h-12 items-center justify-center rounded-lg border px-3 font-medium";
const chipOn = `${chip} border-brand bg-brand text-white`;
const chipOff = `${chip} border-zinc-300 bg-white text-zinc-900`;

type Day = { date: string; weekday: number; open: boolean };
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function BookingRequestForm({ slug, salonName, services, days }: { slug: string; salonName: string; services: PublicService[]; days: Day[] }) {
  const [state, formAction, pending] = useActionState(requestBooking, undefined);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [times, setTimes] = useState<string[] | null | "loading" | "error">(null);
  const latest = useRef("");

  async function load(nextService: string, nextDate: string) {
    setTime("");
    if (!nextService || !nextDate) return setTimes(null);
    const key = `${nextService}|${nextDate}`;
    latest.current = key;
    setTimes("loading");
    try {
      const found = await getFreeTimes(slug, nextService, nextDate);
      if (latest.current === key) setTimes(found ?? "error");
    } catch {
      if (latest.current === key) setTimes("error");
    }
  }

  const service = services.find((s) => s.id === serviceId);

  if (state?.message) {
    return (
      <section role="status" className="flex flex-col gap-3 rounded-xl bg-green-50 p-4 text-green-900">
        <h2 className="text-xl font-semibold">Almost done!</h2>
        <p>
          We&apos;ve saved your request for {service?.name} at {salonName} on {state.message}.
        </p>
        <p className="font-medium">Check your email and tap &quot;Confirm my booking&quot; within 30 minutes, or the time will be released.</p>
      </section>
    );
  }

  return (
    <form method="post"
      className="flex flex-col gap-6"
      // Sent this way so React keeps what was typed when there's an error.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <input type="hidden" name="slug" value={slug} />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">1. Service</legend>
        {services.map((s) => (
          <label key={s.id} className={`${serviceId === s.id ? chipOn : chipOff} !justify-between gap-3`}>
            <input
              type="radio"
              name="serviceId"
              value={s.id}
              aria-label={s.name}
              className="sr-only"
              required
              checked={serviceId === s.id}
              onChange={() => {
                setServiceId(s.id);
                load(s.id, date);
              }}
            />
            <span>{s.name}</span>
            <span className="font-normal">
              {s.length_minutes} min{s.price_paise !== null && ` · ${formatRupees(s.price_paise)}`}
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">2. Day</legend>
        <input type="hidden" name="date" value={date} />
        <div className="grid grid-cols-4 gap-2">
          {days.map((d) => (
            <button
              key={d.date}
              type="button"
              disabled={!d.open}
              onClick={() => {
                setDate(d.date);
                load(serviceId, d.date);
              }}
              className={`${date === d.date ? chipOn : chipOff} flex-col py-1 text-sm disabled:opacity-40`}
              aria-label={`${SHORT_DAYS[d.weekday]} ${formatDate(d.date)}${d.open ? "" : ", closed"}`}
            >
              <span>{SHORT_DAYS[d.weekday]}</span>
              <span className="font-normal">{d.open ? formatDate(d.date).slice(0, 5) : "Closed"}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">3. Time</legend>
        <input type="hidden" name="time" value={time} />
        {times === null && <p className="text-zinc-600">Pick a service and a day to see free times.</p>}
        {times === "loading" && <p className="text-zinc-600">Finding free times…</p>}
        {times === "error" && <p className="text-red-800">Couldn&apos;t load free times. Please check your internet and pick the day again.</p>}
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
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">4. Your details</legend>
        <Field label="Your name" name="name" autoComplete="name" maxLength={100} required />
        <Field label="Mobile number" name="phone" type="tel" inputMode="tel" autoComplete="tel" required hint="10-digit mobile number." />
        <Field label="Email" name="email" type="email" autoComplete="email" required hint="We'll send a link to confirm your booking." />
        {/* Bot trap: hidden from people and screen readers. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="consent" required className="mt-1 h-6 w-6 shrink-0" />
          <span>
            I agree that {salonName} stores my name, mobile number and email to manage my bookings. I can ask the salon to delete
            them at any time.
          </span>
        </label>
      </fieldset>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
          {state.error}
        </p>
      )}
      {/* Fixed at the bottom: what's chosen so far, and the Book button always in reach. */}
      <div className="sticky bottom-0 -mx-6 flex flex-col gap-2 border-t border-zinc-200 bg-white/95 px-6 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <p className="text-sm text-zinc-700" aria-live="polite">
          {[service?.name, date && formatDate(date).slice(0, 5), time && formatTime(time)].filter(Boolean).join(" · ") ||
            "Pick a service, day and time"}
        </p>
        <button
          type="submit"
          disabled={pending || !time}
          className="h-12 rounded-lg bg-brand px-4 font-medium text-white disabled:opacity-60"
        >
          {pending ? "Sending…" : time ? "Book" : "Pick a time to book"}
        </button>
      </div>
    </form>
  );
}
