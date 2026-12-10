import { SalonForm, type SalonDetails } from "@/components/salon-form";
import { requireOwner } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  await requireOwner();
  const supabase = await createClient();
  const [salon, location] = await Promise.all([
    supabase.from("salons").select("name, state_code, tax_mode, gstin, prices_include_tax, invoice_prefix").single(),
    supabase.from("locations").select("address, opens_at, closes_at, weekly_offs").single(),
  ]);
  if (salon.error) throw salon.error;
  if (location.error) throw location.error;
  return (
    <>
      <h1 className="text-2xl font-semibold">{t.salon.title}</h1>
      <SalonForm salon={{ ...salon.data, ...location.data } as SalonDetails} submitLabel={t.common.save} />
    </>
  );
}
