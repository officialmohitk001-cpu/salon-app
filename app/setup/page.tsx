import { redirect } from "next/navigation";
import { logOut } from "@/app/login/actions";
import { SalonForm } from "@/components/salon-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getMe } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/validation";
import { acceptInvite } from "./actions";

export default async function SetupPage() {
  if (await getMe()) redirect("/");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_invites");
  if (error) throw error;
  const invites = data as { id: string; salon_name: string; role: Role }[];
  return (
    <main className="mx-auto grid max-w-xl gap-4 p-4 py-8">
      {invites.map((invite) => (
        <Card key={invite.id}>
          <CardContent className="grid gap-3 text-base">
            <p>
              <strong>{invite.salon_name}</strong> {t.setup.inviteText} <strong>{t.roles[invite.role]}</strong>.
            </p>
            <form action={acceptInvite.bind(null, invite.id)}>
              <Button type="submit" className="w-full">{t.setup.join} {invite.salon_name}</Button>
            </form>
            <p className="text-sm text-muted-foreground">{t.setup.inviteHint}</p>
          </CardContent>
        </Card>
      ))}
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
