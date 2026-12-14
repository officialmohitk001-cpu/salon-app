"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Field } from "@/components/action-form";
import { TIME_SLOTS, formatDate, formatTime } from "@/lib/booking";
import { formatPhone } from "@/lib/validation";
import { createBooking, findCustomers } from "./actions";

type Service = { id: string; name: string; length_minutes: number };
type Customer = { id: string; name: string; phone: string | null };

const chip = "flex min-h-12 items-center rounded-lg border px-4 font-medium";
const chipOn = `${chip} border-zinc-900 bg-zinc-900 text-white`;
const chipOff = `${chip} border-zinc-300 bg-white text-zinc-900`;

export function BookingForm({ services, today, tomorrow }: { services: Service[]; today: string; tomorrow: string }) {
  const [state, formAction, pending] = useActionState(createBooking, undefined);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [newCustomer, setNewCustomer] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Customer[] | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [length, setLength] = useState("");
  const [date, setDate] = useState(today);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef("");

  function search(typed: string) {
    setQuery(typed);
    clearTimeout(timer.current);
    latest.current = typed;
    if (!typed.trim()) return setResults(null);
    timer.current = setTimeout(async () => {
      try {
        const found = await findCustomers(typed);
        if (latest.current === typed) setResults(found); // ignore answers to older typing
      } catch {
        if (latest.current === typed) setResults([]);
      }
    }, 250);
  }

  return (
    <form
      className="flex flex-col gap-6"
      // Sent this way so React keeps what was typed when there's an error or a clash warning.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">Customer</legend>
        {customer ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-300 p-3">
            <input type="hidden" name="customerId" value={customer.id} />
            <span>
              <span className="block font-medium">{customer.name}</span>
              {customer.phone && <span className="text-zinc-700">{formatPhone(customer.phone)}</span>}
            </span>
            <button type="button" className="min-h-12 px-3 underline" onClick={() => setCustomer(null)}>
              Change
            </button>
          </div>
        ) : newCustomer ? (
          <>
            <Field label="New customer's name" name="newCustomerName" defaultValue={/\d/.test(query) ? "" : query} maxLength={100} required autoComplete="off" />
            <Field label="Mobile number (optional)" name="newCustomerPhone" type="tel" inputMode="tel" defaultValue={/\d/.test(query) ? query : ""} autoComplete="off" />
            <label className="flex items-start gap-3">
              <input type="checkbox" name="newCustomerConsent" required className="mt-1 h-6 w-6 shrink-0" />
              <span>The customer agreed that the salon stores their name and mobile number to manage bookings.</span>
            </label>
            <button type="button" className="min-h-12 self-start underline" onClick={() => setNewCustomer(false)}>
              Pick a saved customer instead
            </button>
          </>
        ) : (
          <>
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Type name or phone"
              aria-label="Search customer by name or phone"
              autoComplete="off"
              className="h-12 rounded-lg border border-zinc-400 bg-white px-3 text-base text-zinc-900"
            />
            {results?.length === 0 && <p className="text-zinc-600">No saved customer matches.</p>}
            {results?.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCustomer(c)}
                className="flex min-h-12 flex-col justify-center rounded-lg border border-zinc-300 px-3 py-2 text-left"
              >
                <span className="font-medium">{c.name}</span>
                {c.phone && <span className="text-zinc-700">{formatPhone(c.phone)}</span>}
              </button>
            ))}
            <button type="button" className={chipOff} onClick={() => setNewCustomer(true)}>
              + New customer
            </button>
          </>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">Service</legend>
        <div className="flex flex-wrap gap-2">
          {services.map((s) => (
            <label key={s.id} className={serviceId === s.id ? chipOn : chipOff}>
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
                  setLength(String(s.length_minutes));
                }}
              />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">Date</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={date === today ? chipOn : chipOff} onClick={() => setDate(today)}>
            Today
          </button>
          <button type="button" className={date === tomorrow ? chipOn : chipOff} onClick={() => setDate(tomorrow)}>
            Tomorrow
          </button>
          <input
            type="date"
            name="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            aria-label="Other date"
            className="h-12 rounded-lg border border-zinc-400 bg-white px-3 text-base text-zinc-900"
          />
        </div>
        {date && <p className="text-zinc-700">{formatDate(date)}</p>}
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className="text-lg font-semibold">Time</span>
        <select name="time" required defaultValue="" className="h-12 rounded-lg border border-zinc-400 bg-white px-3 text-base text-zinc-900">
          <option value="" disabled>
            Pick a time
          </option>
          {TIME_SLOTS.map((t) => (
            <option key={t} value={t}>
              {formatTime(t)}
            </option>
          ))}
        </select>
      </label>

      <Field
        label="Length (minutes)"
        name="lengthMinutes"
        type="number"
        inputMode="numeric"
        min={5}
        max={600}
        value={length}
        onChange={(e) => setLength(e.target.value)}
        required
      />
      <Field label="Note (optional)" name="note" maxLength={500} autoComplete="off" />

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
          {state.error}
        </p>
      )}
      {state?.warning && !pending && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg bg-amber-50 p-3 text-amber-900">
          <p>{state.warning}</p>
          <button
            type="submit"
            name="confirm"
            value="yes"
            className="h-12 rounded-lg border border-amber-900 font-medium"
          >
            Book anyway
          </button>
        </div>
      )}
      <button type="submit" disabled={pending} className="h-12 rounded-lg bg-zinc-900 px-4 font-medium text-white disabled:opacity-60">
        {pending ? "Booking…" : "Book"}
      </button>
    </form>
  );
}
