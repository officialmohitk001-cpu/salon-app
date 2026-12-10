import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Choice, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { requireOwner } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { ROLES, type Role } from "@/lib/validation";
import { saveStaff } from "../actions";

type Person = {
  name: string;
  email: string | null;
  mobile: string | null;
  role: Role;
  active: boolean;
  staff_commissions: { commission_bps: number }[]; // at most one row, but the database API returns a list
  staff_hours: { weekday: number; starts_at: string; ends_at: string }[];
};

/** /staff/new adds a person; /staff/<id> edits one. */
export default async function StaffMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireOwner();
  const { id } = await params;
  const isNew = id === "new";
  const isSelf = id === me.id;
  const supabase = await createClient();

  let person: Person | null = null;
  if (!isNew) {
    const { data } = await supabase
      .from("staff")
      .select("name, email, mobile, role, active, staff_commissions (commission_bps), staff_hours (weekday, starts_at, ends_at)")
      .eq("id", id)
      .maybeSingle();
    if (!data) notFound();
    person = data as unknown as Person;
  }
  const { data: salonHours, error } = await supabase.from("locations").select("opens_at, closes_at, weekly_offs").single();
  if (error) throw error;

  return (
    <>
      <h1 className="text-2xl font-semibold">{isNew ? t.staff.add : t.staff.edit}</h1>
      <ActionForm action={saveStaff.bind(null, isNew ? null : id)} submitLabel={t.common.save}>
        <Field label={t.staff.name} htmlFor="name">
          <Input id="name" name="name" defaultValue={person?.name} maxLength={80} required />
        </Field>
        <Field label={t.staff.email} htmlFor="email" hint={isSelf ? t.staff.self : t.staff.emailHint}>
          <Input id="email" name="email" type="email" autoComplete="off" defaultValue={person?.email ?? ""} readOnly={isSelf} />
        </Field>
        <Field label={t.staff.mobile} htmlFor="mobile">
          <Input id="mobile" name="mobile" type="tel" defaultValue={person?.mobile ?? ""} required />
        </Field>
        {isSelf ? (
          <>
            <input type="hidden" name="role" value="owner" />
            <input type="hidden" name="active" value="on" />
          </>
        ) : (
          <Field label={t.staff.role} htmlFor="role">
            <NativeSelect id="role" name="role" className="w-full" defaultValue={person?.role ?? "stylist"}>
              {ROLES.map((role) => <NativeSelectOption key={role} value={role}>{t.roles[role]}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
        )}
        <Field label={t.staff.commission} htmlFor="commission_bps" hint={t.staff.commissionHint}>
          <Input id="commission_bps" name="commission_bps" inputMode="decimal" defaultValue={(person?.staff_commissions[0]?.commission_bps ?? 0) / 100} required />
        </Field>
        <fieldset>
          <legend className="mb-2 font-medium">{t.staff.hours}</legend>
          <div className="grid gap-2">
            {t.days.map((day, index) => {
              // shortcut: one shift per day here; the database already allows several, add when salons ask for split shifts
              const hours = person?.staff_hours.find((row) => row.weekday === index);
              const works = person ? Boolean(hours) : !salonHours.weekly_offs.includes(index);
              return (
                <div key={day} className="group/day grid items-center gap-2 sm:grid-cols-[10rem_1fr]">
                  <Choice type="checkbox" name={`works-${index}`} defaultChecked={works} label={day} />
                  <div className="hidden items-center gap-2 group-has-[input[type=checkbox]:checked]/day:flex">
                    <Input type="time" name={`start-${index}`} aria-label={`${day}, ${t.salon.opens}`} defaultValue={(hours?.starts_at ?? salonHours.opens_at).slice(0, 5)} />
                    {t.common.to}
                    <Input type="time" name={`end-${index}`} aria-label={`${day}, ${t.salon.closes}`} defaultValue={(hours?.ends_at ?? salonHours.closes_at).slice(0, 5)} />
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
        {!isSelf && <Choice type="checkbox" name="active" defaultChecked={person?.active ?? true} label={t.staff.active} />}
      </ActionForm>
      <Button asChild variant="ghost"><Link href="/staff">{t.common.cancel}</Link></Button>
    </>
  );
}
