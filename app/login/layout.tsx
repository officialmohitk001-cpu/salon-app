import { Card, CardContent } from "@/components/ui/card";
import { t } from "@/lib/i18n";

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid max-w-sm gap-4 p-4 pt-16">
      <p className="text-center text-lg font-semibold text-primary">{t.appName}</p>
      <Card>
        <CardContent className="grid gap-5">{children}</CardContent>
      </Card>
      {process.env.NODE_ENV === "development" && (
        <p className="text-center text-sm text-muted-foreground">{t.login.devHint}</p>
      )}
    </main>
  );
}
