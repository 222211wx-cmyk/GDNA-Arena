import { Link, useLocation } from "wouter";
import { useLang } from "@/contexts/LangContext";
import { isZenith, returnPath } from "@/lib/site-context";

const BACK: Record<string, string> = { ar: "رجوع", en: "Back", fr: "Retour", es: "Volver", de: "Zurück" };
const TABS = [["/services", "SRV"], ["/shop", "STR"], ["/messages", "C&M"]] as const;

/** One row on the shared tabs: back to the page of this same site, then (on zenith) SRV / STR / C&M. */
export function ContextBar({ children }: { children?: React.ReactNode }) {
  const { lang } = useLang();
  const [location] = useLocation();
  const pill = "shrink-0 rounded-full px-3 py-2 text-sm font-extrabold";
  return (
    <div className="flex items-center gap-2 border-b border-border bg-background px-3 py-2" data-testid="context-bar">
      {/* A plain link with no referrer: zenith's server then treats it as a visit to its own page. */}
      <a href={returnPath()} referrerPolicy="no-referrer" rel="noreferrer" data-testid="context-back"
        className={`${pill} bg-primary text-primary-foreground`}>
        ↩ {BACK[lang] ?? BACK.ar}
      </a>
      {isZenith && (
        <nav className="flex min-w-0 gap-2" dir="ltr">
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
