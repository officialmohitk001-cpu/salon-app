import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireOwner } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/validation";

type Row = { id: string; name: string; role: Role; active: boolean; user_id: string | null; staff_hours: unknown[] };

export default async function StaffPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff")
    .select("id, name, role, active, user_id, staff_hours (id)")
    .order("active", { ascending: false })
    .order("name");
  if (error) throw error;
  const staff = data as Row[];

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t.staff.title}</h1>
        <Button asChild><Link href="/staff/new">{t.staff.add}</Link></Button>
      </div>
      <ul className="grid gap-2">
        {staff.map((person) => (
          <li key={person.id}>
            <Link href={`/staff/${person.id}`} className="flex min-h-16 items-center justify-between gap-4 rounded-lg border px-4 py-2 hover:border-primary">
              <span className="min-w-0">
                <span className="block truncate font-medium">{person.name}</span>
                <span className="text-sm text-muted-foreground">
                  {[
                    t.roles[person.role],
                    person.staff_hours.length === 0 && t.staff.noHours,
                    person.active && !person.user_id && t.staff.waiting,
                  ].filter(Boolean).join(" · ")}
                </span>
              </span>
              {!person.active && <Badge variant="outline">{t.common.inactive}</Badge>}
            </Link>
          </li>
        ))}
      </ul>
      {staff.length > 1 && <Button asChild variant="outline"><Link href="/">{t.staff.finish}</Link></Button>}
    </>
  );
}
