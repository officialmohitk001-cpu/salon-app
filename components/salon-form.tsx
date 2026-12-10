import { saveSalon } from "@/app/setup/actions";
import { ActionForm } from "@/components/action-form";
import { Choice, Field } from "@/components/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { STATES } from "@/lib/states";

export type SalonDetails = {
  name: string;
  address: string;
  state_code: string;
  tax_mode: "gst" | "none";
  gstin: string | null;
  prices_include_tax: boolean;
  invoice_prefix: string;
  opens_at: string;
  closes_at: string;
  weekly_offs: number[];
};

const states = Object.entries(STATES).sort((a, b) => a[1].localeCompare(b[1]));
const onlyForGst = "group-has-[input[value=none]:checked]/form:hidden";

/** Used for first-time setup (no salon yet) and for the settings page. */
export function SalonForm({ salon, submitLabel }: { salon?: SalonDetails; submitLabel: string }) {
  const gst = salon?.tax_mode !== "none";
  return (
    <ActionForm action={saveSalon} submitLabel={submitLabel}>
      {!salon && (
        <Field label={t.salon.ownerName} htmlFor="owner_name">
          <Input id="owner_name" name="owner_name" autoComplete="name" maxLength={80} required />
        </Field>
      )}
      <Field label={t.salon.name} htmlFor="name">
        <Input id="name" name="name" defaultValue={salon?.name} maxLength={120} required />
      </Field>
      <Field label={t.salon.address} htmlFor="address">
        <Textarea id="address" name="address" defaultValue={salon?.address} maxLength={500} required />
      </Field>
      <Field label={t.salon.state} htmlFor="state_code">
        <NativeSelect id="state_code" name="state_code" className="w-full" defaultValue={salon?.state_code ?? ""} required>
          <NativeSelectOption value="" disabled />
          {states.map(([code, name]) => (
            <NativeSelectOption key={code} value={code}>{name}</NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">{t.salon.tax}</legend>
        <Choice type="radio" name="tax_mode" value="gst" defaultChecked={gst} label={t.salon.gst} />
        <Choice type="radio" name="tax_mode" value="none" defaultChecked={!gst} label={t.salon.noGst} />
        <p className="hidden text-sm text-muted-foreground group-has-[input[value=none]:checked]/form:block">
          {t.salon.noGstHint}
        </p>
      </fieldset>
      <Field label={t.salon.gstin} htmlFor="gstin" className={onlyForGst}>
        <Input id="gstin" name="gstin" defaultValue={salon?.gstin ?? ""} maxLength={15} className="uppercase" autoComplete="off" />
      </Field>
      <fieldset className={`grid gap-2 ${onlyForGst}`}>
        <legend className="mb-2 font-medium">{t.salon.priceTax}</legend>
        <Choice type="radio" name="prices_include_tax" value="yes" defaultChecked={salon?.prices_include_tax ?? true} label={t.salon.included} />
        <Choice type="radio" name="prices_include_tax" value="no" defaultChecked={salon ? !salon.prices_include_tax : false} label={t.salon.excluded} />
      </fieldset>
      <Field label={t.salon.prefix} htmlFor="invoice_prefix" hint={t.salon.prefixHint}>
        <Input id="invoice_prefix" name="invoice_prefix" defaultValue={salon?.invoice_prefix ?? "INV"} maxLength={6} className="uppercase" required />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label={t.salon.opens} htmlFor="opens_at">
          <Input id="opens_at" name="opens_at" type="time" defaultValue={salon?.opens_at.slice(0, 5) ?? "10:00"} required />
        </Field>
        <Field label={t.salon.closes} htmlFor="closes_at">
          <Input id="closes_at" name="closes_at" type="time" defaultValue={salon?.closes_at.slice(0, 5) ?? "20:00"} required />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 font-medium">{t.salon.weeklyOff}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {t.days.map((day, index) => (
            <Choice key={day} type="checkbox" name="weekly_offs" value={index} defaultChecked={salon?.weekly_offs.includes(index)} label={day} />
          ))}
        </div>
      </fieldset>
    </ActionForm>
  );
}
