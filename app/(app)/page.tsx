import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { requireMe } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const me = await requireMe();
  const supabase = await createClient();
  const [services, staff] = await Promise.all([
    supabase.from("services").select("id").eq("active", true),
    supabase.from("staff").select("id").eq("active", true),
  ]);
  if (services.error) throw services.error;
  if (staff.error) throw staff.error;

  const steps = [
    { href: "/settings", label: t.home.salonStep, done: true },
    { href: "/services", label: `${t.home.servicesStep} (${services.data.length})`, done: services.data.length > 0 },
    { href: "/staff", label: `${t.home.staffStep} (${staff.data.length})`, done: staff.data.length > 1 },
  ];
  const isOwner = me.role === "owner";
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">{t.home.hello}, {me.name}</h1>
        <p className="text-muted-foreground">{t.roles[me.role]}</p>
      </div>
      {isOwner && (
        <section className="grid gap-2">
          <h2 className="font-medium">{t.home.setupTitle}</h2>
          {steps.map((step) => (
            <Link key={step.href} href={step.href} className="flex min-h-14 items-center justify-between rounded-lg border px-4 hover:border-primary">
              {step.label}
              <Badge variant={step.done ? "secondary" : "default"}>{step.done ? t.home.done : t.home.toDo}</Badge>
            </Link>
          ))}
        </section>
      )}
      {(!isOwner || steps.every((step) => step.done)) && (
        <p className="rounded-lg bg-muted p-4">{isOwner && `${t.home.allSet} `}{t.home.next}</p>
      )}
    </>
  );
}
