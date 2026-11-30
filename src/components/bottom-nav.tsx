"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Dumbbell, House, TrendingUp, UserRound } from "lucide-react";
import { t } from "@/i18n";

// Maskinkatalog og Tips nås fra Hjem og Profil
const items = [
  { href: "/hjem", label: t.nav.home, icon: House },
  { href: "/program", label: t.nav.program, icon: ClipboardList },
  { href: "/fremgang", label: t.nav.progress, icon: TrendingUp },
  { href: "/center", label: t.nav.center, icon: Dumbbell },
  { href: "/profil", label: t.nav.profile, icon: UserRound },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Hovedmenu"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href} className="flex-1 px-1 py-1.5">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors ${
                  active ? "bg-accent/10 text-accent-text" : "text-muted hover:text-foreground"
                }`}
              >
                {/* Orange markering over det aktive punkt */}
                {active && <span aria-hidden className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-accent" />}
                <Icon aria-hidden size={24} strokeWidth={active ? 2.5 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
