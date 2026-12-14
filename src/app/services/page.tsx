import Link from "next/link";
import { ActionForm, Field } from "@/components/action-form";
import { requireSalon } from "@/lib/salon";
import { formatRupees } from "@/lib/validation";
import { addService, setServiceActive, updateService } from "./actions";

function priceInput(paise: number | null): string {
  return paise === null ? "" : String(paise / 100);
}

export default async function ServicesPage() {
  const { supabase } = await requireSalon();
  const { data: services, error } = await supabase
    .from("services")
    .select("id, name, length_minutes, price_paise, active")
    .order("active", { ascending: false })
    .order("name");
  if (error) throw new Error("Could not load services.", { cause: error });

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <Link href="/settings" className="inline-flex min-h-12 items-center text-zinc-700 underline">
        ← Settings
      </Link>
      <h1 className="text-2xl font-semibold">Services</h1>

      <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Add a service</h2>
        <ActionForm action={addService} submitLabel="Add service" pendingLabel="Adding…" clearOnSuccess>
          <Field label="Name" name="name" placeholder="Haircut" maxLength={100} required />
          <Field label="Length (minutes)" name="lengthMinutes" type="number" inputMode="numeric" min={5} max={600} defaultValue={30} required />
          <Field label="Price in ₹ (optional)" name="price" inputMode="decimal" placeholder="250" />
        </ActionForm>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Your services</h2>
        {services.length === 0 && <p className="text-zinc-600">No services yet. Add your first one above.</p>}
        {services.map((s) => (
          <details key={s.id} className="rounded-xl border border-zinc-200 bg-white p-4">
            <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2">
              <span className={s.active ? "font-medium" : "font-medium text-zinc-500 line-through"}>{s.name}</span>
              <span className="text-zinc-700">
                {s.length_minutes} min{s.price_paise !== null && ` · ${formatRupees(s.price_paise)}`}
                {!s.active && " · Off"}
              </span>
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <ActionForm action={updateService} submitLabel="Save changes">
                <input type="hidden" name="id" value={s.id} />
                <Field label="Name" name="name" defaultValue={s.name} maxLength={100} required />
                <Field label="Length (minutes)" name="lengthMinutes" type="number" inputMode="numeric" min={5} max={600} defaultValue={s.length_minutes} required />
                <Field label="Price in ₹ (optional)" name="price" inputMode="decimal" defaultValue={priceInput(s.price_paise)} />
              </ActionForm>
              <ActionForm
                action={setServiceActive}
                variant="secondary"
                submitLabel={s.active ? "Turn off (no longer offered)" : "Turn back on"}
              >
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="active" value={String(!s.active)} />
              </ActionForm>
            </div>
          </details>
        ))}
      </section>
    </main>
  );
}
