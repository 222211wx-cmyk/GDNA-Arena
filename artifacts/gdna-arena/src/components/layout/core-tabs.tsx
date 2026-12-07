import { Link, useLocation } from "wouter";
import { Clapperboard, Gamepad2, MessageSquareText, ShoppingBag } from "lucide-react";

// The four linked core sections, Clips first. /clips is a standalone shell, so it is a full page load.
const TABS = [
  { key: "clips", label: "Clips", href: "/clips", icon: Clapperboard, hard: true, match: (p: string) => p === "/clips" || p === "/clip" },
  { key: "messages", label: "Appels et messages", href: "/messages", icon: MessageSquareText, hard: false, match: (p: string) => p === "/messages" || p.startsWith("/messages/") },
  { key: "games", label: "Arène", href: "/games", icon: Gamepad2, hard: false, match: (p: string) => p === "/games" || p.startsWith("/games/") },
  { key: "shop", label: "Boutique", href: "/shop", icon: ShoppingBag, hard: false, match: (p: string) => p === "/shop" || p.startsWith("/shop/") },
] as const;

export function isCoreTabsPath(path: string) {
  return TABS.some(t => t.match(path));
}

export function CoreTabs() {
  const [location] = useLocation();
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return (
    <>
      <div aria-hidden className="h-16" />
      <nav
        aria-label="Sections principales"
        data-testid="core-tabs"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="mx-auto flex h-16 max-w-2xl">
          {TABS.map(t => {
            const active = t.match(location);
            const Icon = t.icon;
            const cls = `flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${active ? "text-primary font-bold" : "text-muted-foreground"}`;
            return (
              <li key={t.key} className="flex-1">
                {t.hard ? (
                  <a href={`${base}${t.href}`} aria-current={active ? "page" : undefined} className={cls}><Icon className="h-6 w-6" />{t.label}</a>
                ) : (
                  <Link href={t.href} aria-current={active ? "page" : undefined} className={cls}><Icon className="h-6 w-6" />{t.label}</Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
