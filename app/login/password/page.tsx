import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { PasswordForm } from "./password-form";

export default function PasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">{t.login.setTitle}</h1>
      <PasswordForm />
      <Button asChild variant="ghost"><Link href="/login">{t.login.back}</Link></Button>
    </>
  );
}
