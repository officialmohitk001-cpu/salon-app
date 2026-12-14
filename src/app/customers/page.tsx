import Link from "next/link";
import { ActionForm, Field } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { showDate } from "@/lib/booking";
import { requireSalon } from "@/lib/salon";
import { searchCustomers } from "@/lib/customers";
import { formatPhone } from "@/lib/validation";
import { addCustomer, eraseCustomer, updateCustomer } from "./actions";
import { SearchBox } from "./search-box";

const LIMIT = 50;

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { q } = await searchParams;
  const typed = typeof q === "string" ? q : "";
  const { supabase } = await requireSalon();
  const { customers, searched: search } = await searchCustomers(supabase, typed, LIMIT);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Customers</h1>

      <section className="flex flex-col gap-3">
        <SearchBox initial={typed} />
        {customers.length === 0 && (
          <p className="text-zinc-600">
            {search ? "No customer matches. Check the spelling, or add them below." : "No customers yet. Add your first one below."}
          </p>
        )}
        {customers.map((c) => (
          <details key={c.id} className="rounded-xl border border-zinc-200 bg-white p-4">
            <summary className="flex min-h-12 cursor-pointer flex-col justify-center">
              <span className="font-medium">{c.name}</span>
              {c.phone && <span className="text-zinc-700">{formatPhone(c.phone)}</span>}
              {c.email && <span className="break-all text-zinc-700">{c.email}</span>}
              {c.note && <span className="text-sm text-zinc-600">{c.note}</span>}
              <span className={c.consent_at ? "text-sm text-zinc-600" : "text-sm text-amber-800"}>
                {c.consent_at ? `Consent given ${showDate(c.consent_at)}` : "No consent recorded"}
              </span>
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <Link href={`/customers/${c.id}`} className="flex h-12 items-center justify-center rounded-lg border border-brand font-medium text-brand">
                Visit history
              </Link>
              <ActionForm action={updateCustomer} submitLabel="Save changes">
                <input type="hidden" name="id" value={c.id} />
                <Field label="Name" name="name" defaultValue={c.name} maxLength={100} required />
                <Field label="Mobile number (optional)" name="phone" type="tel" inputMode="tel" defaultValue={c.phone ?? ""} />
                <Field label="Email (optional)" name="email" type="email" inputMode="email" defaultValue={c.email ?? ""} maxLength={254} />
                <Field label="Note (optional)" name="note" defaultValue={c.note ?? ""} maxLength={500} />
                {!c.consent_at && <ConsentBox />}
              </ActionForm>
              <ConfirmButton
                id={c.id}
                action={eraseCustomer}
                label="Erase personal details"
                question={`Erase ${c.name}'s name, mobile, email and note? This can't be undone. Their bookings stay, without these details.`}
                yesLabel="Yes, erase"
                pendingLabel="Erasing…"
                noLabel="No, keep them"
              />
            </div>
          </details>
        ))}
        {customers.length === LIMIT && (
          <p className="text-sm text-zinc-600">Showing the first {LIMIT}. Type more to narrow the search.</p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Add a customer</h2>
        <ActionForm action={addCustomer} submitLabel="Add customer" clearOnSuccess>
          <Field label="Name" name="name" autoComplete="off" maxLength={100} required />
          <Field label="Mobile number (optional)" name="phone" type="tel" inputMode="tel" autoComplete="off" hint="10-digit mobile number." />
          <Field label="Email (optional)" name="email" type="email" inputMode="email" autoComplete="off" maxLength={254} />
          <Field label="Note (optional)" name="note" autoComplete="off" maxLength={500} placeholder="Allergic to henna" />
          <ConsentBox required />
        </ActionForm>
      </section>
    </main>
  );
}

function ConsentBox({ required = false }: { required?: boolean }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" name="consent" required={required} className="mt-1 h-6 w-6 shrink-0" />
      <span>The customer agreed that the salon stores their name, mobile number and email to manage bookings.</span>
    </label>
  );
}
