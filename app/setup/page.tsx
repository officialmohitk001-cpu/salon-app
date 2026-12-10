import { redirect } from "next/navigation";
import { logOut } from "@/app/login/actions";
import { SalonForm } from "@/components/salon-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getMe } from "@/lib/auth";
import { t } from "@/lib/i18n";

export default async function SetupPage() {
  if (await getMe()) redirect("/");
  return (
    <main className="mx-auto grid max-w-xl gap-4 p-4 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.setup.title}</h1>
          <p className="text-muted-foreground">{t.setup.intro}</p>
        </div>
        <form action={logOut}>
          <Button type="submit" variant="ghost">{t.common.logOut}</Button>
        </form>
      </div>
      <Card>
        <CardContent>
          <SalonForm submitLabel={t.setup.submit} />
        </CardContent>
      </Card>
    </main>
  );
}
