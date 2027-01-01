import type { ReactNode } from "react";
import { Link } from "wouter";
import { cn } from "@workspace/gdna-ds/lib/utils";
import { CITIZEN_LIGHT_CLASS } from "@/lib/citizen";
import { allowedOnZenith, isZenith } from "@/lib/site-context";
import { useCt, type CitizenKey } from "@/i18n/citizen-copy";

interface CitizenShellProps {
  children: ReactNode;
  className?: string;
  /** Full-page profile: no tab bar, no padding, edge-to-edge. */
  bare?: boolean;
  activeTab?: "discover" | "market" | "services" | "map" | "profile";
}

const TABS: { key: NonNullable<CitizenShellProps["activeTab"]>; label: CitizenKey; href: string }[] = [
  { key: "discover", label: "tab_discover", href: "/citizens" },
  { key: "market", label: "tab_market", href: "/market" },
  { key: "services", label: "tab_services", href: "/services" },
  { key: "map", label: "tab_map", href: "/map" },
  { key: "profile", label: "tab_profile", href: "/u/me" },
];

/**
 * Outer wrapper that scopes citizen social surfaces into the clean light theme
 * (social-style white cards), separate from the imperial dark main theme.
 */
export function CitizenShell({ children, className, activeTab, bare }: CitizenShellProps) {
  const ct = useCt();
  return (
    <div className={cn(CITIZEN_LIGHT_CLASS, "min-h-[100dvh] bg-background text-foreground")}>
      {!bare && <div className="sticky top-0 z-10 border-b border-border bg-card/95 backdrop-blur">
        <nav className="mx-auto flex max-w-3xl items-center gap-1 overflow-x-auto px-3 py-2 scrollbar-hide">
          {TABS.filter((tab) => !isZenith || allowedOnZenith(tab.href)).map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                activeTab === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
              data-testid={`tab-citizen-${tab.key}`}
            >
              {ct(tab.label)}
            </Link>
          ))}
        </nav>
      </div>}
      <div className={cn("mx-auto", !bare && "max-w-3xl", bare ? "" : "px-3 py-4 md:py-6", className)}>{children}</div>
    </div>
  );
}
