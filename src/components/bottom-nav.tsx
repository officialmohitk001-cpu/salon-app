"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Simple line icons drawn here (no icon library). Hidden from screen readers; each item has a text label.
const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
);

const ITEMS = [
  {
    href: "/",
    label: "Bookings",
    icon: icon(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    active: (p: string) => p === "/" || (p.startsWith("/bookings/") && p !== "/bookings/new"),
  },
  {
    href: "/bookings/new",
    label: "New",
    icon: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>),
    active: (p: string) => p === "/bookings/new",
  },
  {
    href: "/customers",
    label: "Customers",
    icon: icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></>),
    active: (p: string) => p.startsWith("/customers"),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: icon(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" /></>),
    active: (p: string) => p.startsWith("/settings") || p.startsWith("/services"),
  },
];

// Owner pages only: not on sign-in, salon setup or the customers' public booking pages.
const HIDDEN = [/^\/login/, /^\/signup/, /^\/setup/, /^\/book\//];

export function BottomNav() {
  const path = usePathname();
  if (HIDDEN.some((r) => r.test(path))) return null;
  return (
    <>
      {/* Space so the fixed bar never covers the end of a page. */}
      <div className="h-20 shrink-0" aria-hidden="true" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {ITEMS.map((item) => {
            const active = item.active(path);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${
                    active ? "text-brand" : "text-zinc-600"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
