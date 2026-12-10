import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireMe } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export default async function ServicesPage() {
  const isOwner = (await requireMe()).role === "owner";
  const supabase = await createClient();
  const { data: services, error } = await supabase
    .from("services")
    .select("id, name, category, price_paise, duration_min, active")
    .order("active", { ascending: false })
    .order("category")
    .order("name");
  if (error) throw error;

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t.services.title}</h1>
        {isOwner && <Button asChild><Link href="/services/new">{t.services.add}</Link></Button>}
      </div>
      {services.length === 0 && <p className="rounded-lg bg-muted p-4">{t.services.empty}</p>}
      <ul className="grid gap-2">
        {services.map((service) => {
          const row = (
            <>
              <span className="min-w-0">
                <span className="block truncate font-medium">{service.name}</span>
                <span className="text-sm text-muted-foreground">
                  {[service.category, `${service.duration_min} ${t.common.min}`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {!service.active && <Badge variant="outline">{t.common.inactive}</Badge>}
                {formatPaise(service.price_paise)}
              </span>
            </>
          );
          const box = "flex min-h-16 items-center justify-between gap-4 rounded-lg border px-4 py-2";
          return (
            <li key={service.id}>
              {isOwner ? (
                <Link href={`/services/${service.id}`} className={`${box} hover:border-primary`}>{row}</Link>
              ) : (
                <div className={box}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
      {isOwner && services.length > 0 && (
        <Button asChild variant="outline"><Link href="/staff">{t.services.next}</Link></Button>
      )}
    </>
  );
}
