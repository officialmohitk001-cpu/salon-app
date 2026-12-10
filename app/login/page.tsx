import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const supabase = await createClient();
  if ((await supabase.auth.getClaims()).data) redirect("/");
  return (
    <main className="mx-auto grid max-w-sm gap-4 p-4 pt-16">
      <p className="text-center text-lg font-semibold text-primary">{t.appName}</p>
      <Card>
        <CardHeader>
          <h1 className="text-xl font-semibold">{t.login.title}</h1>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
      {process.env.NODE_ENV === "development" && (
        <p className="text-center text-sm text-muted-foreground">{t.login.devHint}</p>
      )}
    </main>
  );
}
