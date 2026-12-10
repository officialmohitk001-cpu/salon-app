import Link from "next/link";
import { logOut } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { requireMe } from "@/lib/auth";
import { t } from "@/lib/i18n";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const links = [
    ["/", t.nav.home],
    ...(me.role === "stylist" ? [] : [["/clients", t.nav.clients]]),
    ["/services", t.nav.services],
    ...(me.role === "owner" ? [["/staff", t.nav.staff], ["/settings", t.nav.settings]] : []),
  ];
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 pt-3">
          <p className="truncate font-semibold text-primary">{me.salons.name}</p>
          <form action={logOut}>
            <Button type="submit" variant="ghost" size="sm">{t.common.logOut}</Button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-3xl overflow-x-auto px-1">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="flex min-h-11 items-center px-3 hover:text-primary">{label}</Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto grid max-w-3xl gap-4 p-4 pb-16">{children}</main>
    </>
  );
}
