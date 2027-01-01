import { Link, useLocation } from "wouter";
import { isZenith } from "@/lib/site-context";

// zenith-royal.net lists the four shared tabs in this order.
const TABS = [["/u/me", "Profil"], ["/messages", "C&M"], ["/services", "SRV"], ["/shop", "STR"]] as const;
/** One row on the shared tabs: the zenith tabs and the tools. */
export function ContextBar({ children }: { children?: React.ReactNode }) {
  const [location] = useLocation();
  const pill = `shrink-0 rounded-full py-2 text-sm font-extrabold ${isZenith ? "px-2" : "px-3"}`;
  return (
    <div className={`flex items-center border-b border-border bg-background py-2 ${isZenith ? "gap-1 px-1.5" : "gap-2 px-3"}`} data-testid="context-bar">
      {isZenith && (
        <nav className="flex min-w-0 gap-1 overflow-x-auto" dir="ltr">
          {TABS.map(([path, label]) => (
            <Link key={path} href={path} className={`${pill} border ${location.startsWith(path) ? "border-primary text-primary" : "border-border"}`}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      <div className="ms-auto flex items-center gap-1">{children}</div>
    </div>
  );
}
