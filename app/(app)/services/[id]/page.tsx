import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Choice, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireOwner } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { saveService } from "../actions";

type Service = {
  name: string;
  category: string;
  price_paise: number | null;
  duration_min: number;
  buffer_min: number;
  gst_bps: number;
  sac: string;
  return_interval_days: number | null;
  active: boolean;
};

const newService: Service = {
  name: "", category: "", price_paise: null, duration_min: 30, buffer_min: 0,
  gst_bps: 500, sac: "999721", return_interval_days: 30, active: true,
};

/** /services/new adds a service; /services/<id> edits one. */
export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireOwner();
  const { id } = await params;
  const isNew = id === "new";

  let service = newService;
  if (!isNew) {
    const supabase = await createClient();
    const { data } = await supabase.from("services").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    service = data;
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">{isNew ? t.services.add : t.services.edit}</h1>
      <ActionForm action={saveService.bind(null, isNew ? null : id)} submitLabel={t.common.save}>
        <Field label={t.services.name} htmlFor="name">
          <Input id="name" name="name" defaultValue={service.name} maxLength={120} required />
        </Field>
        <Field label={t.services.category} htmlFor="category" hint={t.services.categoryHint}>
          <Input id="category" name="category" defaultValue={service.category} maxLength={60} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.services.price} htmlFor="price_paise">
            <Input id="price_paise" name="price_paise" inputMode="decimal" defaultValue={service.price_paise === null ? "" : service.price_paise / 100} required />
          </Field>
          <Field label={t.services.duration} htmlFor="duration_min">
            <Input id="duration_min" name="duration_min" type="number" min={5} max={720} defaultValue={service.duration_min} required />
          </Field>
          <Field label={t.services.buffer} htmlFor="buffer_min">
            <Input id="buffer_min" name="buffer_min" type="number" min={0} max={240} defaultValue={service.buffer_min} required />
          </Field>
          <Field label={t.services.returnDays} htmlFor="return_interval_days">
            <Input id="return_interval_days" name="return_interval_days" type="number" min={1} max={730} defaultValue={service.return_interval_days ?? ""} />
          </Field>
        </div>
        {/* Hidden but still saved in No GST mode, so the values are ready if the salon registers later. */}
        <div className={me.salons.tax_mode === "none" ? "hidden" : "grid gap-5 sm:grid-cols-2"}>
          <Field label={t.services.gst} htmlFor="gst_bps">
            <Input id="gst_bps" name="gst_bps" inputMode="decimal" defaultValue={service.gst_bps / 100} required />
          </Field>
          <Field label={t.services.sac} htmlFor="sac" hint={t.services.sacHint}>
            <Input id="sac" name="sac" inputMode="numeric" maxLength={8} defaultValue={service.sac} required />
          </Field>
        </div>
        <Choice type="checkbox" name="active" defaultChecked={service.active} label={t.services.active} />
      </ActionForm>
      <Button asChild variant="ghost"><Link href="/services">{t.common.cancel}</Link></Button>
    </>
  );
}
