import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { logIn } from "./actions";

export default async function LoginPage() {
  const supabase = await createClient();
  if ((await supabase.auth.getClaims()).data) redirect("/");
  return (
    <>
      <h1 className="text-xl font-semibold">{t.login.title}</h1>
      <ActionForm action={logIn} submitLabel={t.login.title}>
        <Field label={t.login.email} htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="username" required />
        </Field>
        <Field label={t.login.password} htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
      </ActionForm>
      <Button asChild variant="ghost"><Link href="/login/password">{t.login.firstTime}</Link></Button>
    </>
  );
}
