import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireFrontDesk } from "@/lib/auth";
import { CLIENTS_SHOWN, findClients } from "@/lib/clients";
import { t } from "@/lib/i18n";
import { ClientList } from "./client-list";

export default async function ClientsPage() {
  await requireFrontDesk();
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t.clients.title}</h1>
        <Button asChild><Link href="/clients/new">{t.clients.add}</Link></Button>
      </div>
      <ClientList initial={await findClients("")} limit={CLIENTS_SHOWN} />
    </>
  );
}
