import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Choice, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { requireFrontDesk } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { formatMobile } from "@/lib/mobile";
import { createClient } from "@/lib/supabase/server";
import { GENDERS } from "@/lib/validation";
import { saveClient } from "../actions";

type Client = {
  name: string;
  mobile: string;
  email: string | null;
  gender: string | null;
  birthday: string | null;
  anniversary: string | null;
  notes: string;
  tags: string[];
  message_consent: boolean;
  message_consent_at: string | null;
};

const indiaDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

/** /clients/new adds a client; /clients/<id> edits one. */
export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireFrontDesk();
  const { id } = await params;
  const isNew = id === "new";

  let client: Client | null = null;
  if (!isNew) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("clients")
      .select("name, mobile, email, gender, birthday, anniversary, notes, tags, message_consent, message_consent_at")
      .eq("id", id)
      .maybeSingle();
    if (!data) notFound();
    client = data;
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">{isNew ? t.clients.add : t.clients.edit}</h1>
      <ActionForm action={saveClient.bind(null, isNew ? null : id)} submitLabel={t.common.save}>
        <Field label={t.clients.name} htmlFor="name">
          <Input id="name" name="name" autoComplete="off" defaultValue={client?.name} maxLength={120} required />
        </Field>
        <Field label={t.clients.mobile} htmlFor="mobile">
          <Input id="mobile" name="mobile" type="tel" autoComplete="off" defaultValue={client ? formatMobile(client.mobile) : ""} required />
        </Field>
        <Field label={t.clients.email} htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="off" defaultValue={client?.email ?? ""} />
        </Field>
        <Choice type="checkbox" name="message_consent" defaultChecked={client?.message_consent} label={t.clients.consent} />
        {client?.message_consent_at && (
          <p className="-mt-3 text-sm text-muted-foreground">
            {client.message_consent ? t.clients.agreedOn : t.clients.withdrawnOn} {indiaDate.format(new Date(client.message_consent_at))}
          </p>
        )}
        <Field label={t.clients.gender} htmlFor="gender">
          <NativeSelect id="gender" name="gender" className="w-full" defaultValue={client?.gender ?? ""}>
            <NativeSelectOption value="">{t.clients.notSaid}</NativeSelectOption>
            {GENDERS.map((gender) => <NativeSelectOption key={gender} value={gender}>{t.clients.genders[gender]}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.clients.birthday} htmlFor="birthday">
            <Input id="birthday" name="birthday" type="date" defaultValue={client?.birthday ?? ""} />
          </Field>
          <Field label={t.clients.anniversary} htmlFor="anniversary">
            <Input id="anniversary" name="anniversary" type="date" defaultValue={client?.anniversary ?? ""} />
          </Field>
        </div>
        <Field label={t.clients.tags} htmlFor="tags" hint={t.clients.tagsHint}>
          <Input id="tags" name="tags" autoComplete="off" defaultValue={client?.tags.join(", ")} maxLength={300} />
        </Field>
        <Field label={t.clients.notes} htmlFor="notes" hint={t.clients.notesHint}>
          <Textarea id="notes" name="notes" defaultValue={client?.notes} maxLength={2000} />
        </Field>
      </ActionForm>
      <Button asChild variant="ghost"><Link href="/clients">{t.common.cancel}</Link></Button>
    </>
  );
}
