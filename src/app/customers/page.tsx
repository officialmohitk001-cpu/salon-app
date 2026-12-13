import Link from "next/link";
import { ActionForm, Field } from "@/components/action-form";
import { requireSalon } from "@/lib/salon";
import { containsPattern, formatPhone, parseSearch } from "@/lib/validation";
import { addCustomer, updateCustomer } from "./actions";
import { SearchBox } from "./search-box";

const LIMIT = 50;

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { q } = await searchParams;
  const typed = typeof q === "string" ? q : "";
  const search = parseSearch(typed);

  const { supabase } = await requireSalon();
  let query = supabase
    .from("customers")
    .select("id, name, phone, note")
    .is("erased_at", null)
    .order("name")
    .limit(LIMIT);
  if (search?.kind === "phone") query = query.like("phone", containsPattern(search.digits));
  if (search?.kind === "name") query = query.ilike("name", containsPattern(search.text));
  const { data: customers, error } = await query;
  if (error) throw new Error("Could not load customers.", { cause: error });

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <Link href="/" className="text-zinc-700 underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Customers</h1>

      <section className="flex flex-col gap-3">
        <SearchBox initial={typed} />
        {customers.length === 0 && (
          <p className="text-zinc-600">
            {search ? "No customer matches. Check the spelling, or add them below." : "No customers yet. Add your first one below."}
          </p>
        )}
        {customers.map((c) => (
          <details key={c.id} className="rounded-xl border border-zinc-200 p-4">
            <summary className="flex min-h-12 cursor-pointer flex-col justify-center">
              <span className="font-medium">{c.name}</span>
              {c.phone && <span className="text-zinc-700">{formatPhone(c.phone)}</span>}
              {c.note && <span className="text-sm text-zinc-600">{c.note}</span>}
            </summary>
            <div className="mt-4">
              <ActionForm action={updateCustomer} submitLabel="Save changes">
                <input type="hidden" name="id" value={c.id} />
                <Field label="Name" name="name" defaultValue={c.name} maxLength={100} required />
                <Field label="Mobile number (optional)" name="phone" type="tel" inputMode="tel" defaultValue={c.phone ?? ""} />
                <Field label="Note (optional)" name="note" defaultValue={c.note ?? ""} maxLength={500} />
              </ActionForm>
            </div>
          </details>
        ))}
        {customers.length === LIMIT && (
          <p className="text-sm text-zinc-600">Showing the first {LIMIT}. Type more to narrow the search.</p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4">
        <h2 className="text-lg font-semibold">Add a customer</h2>
        <ActionForm action={addCustomer} submitLabel="Add customer" clearOnSuccess>
          <Field label="Name" name="name" autoComplete="off" maxLength={100} required />
          <Field label="Mobile number (optional)" name="phone" type="tel" inputMode="tel" autoComplete="off" hint="10-digit mobile number." />
          <Field label="Note (optional)" name="note" autoComplete="off" maxLength={500} placeholder="Allergic to henna" />
        </ActionForm>
      </section>
    </main>
  );
}
