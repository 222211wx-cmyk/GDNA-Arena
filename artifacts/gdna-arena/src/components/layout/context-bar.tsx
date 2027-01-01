import { Link, useLocation } from "wouter";
import { useLang } from "@/contexts/LangContext";
import { depth, isZenith, returnPath } from "@/lib/site-context";

const BACK: Record<string, string> = { ar: "رجوع", en: "Back", fr: "Retour", es: "Volver", de: "Zurück" };
// zenith-royal.net lists the four shared tabs in this order.
const TABS = [["/u/me", "Profil"], ["/messages", "C&M"], ["/services", "SRV"], ["/shop", "STR"]] as const;
// zenith stores its own language under "lang"; its back button follows it, French by default.
const zenithBack = () => { try { return BACK[localStorage.getItem("lang") ?? "fr"] ?? BACK.fr; } catch { return BACK.fr; } };

/** One row on the shared tabs: back (on zenith one step at a time, then to its page), then the zenith tabs. */
export function ContextBar({ children }: { children?: React.ReactNode }) {
  const { lang } = useLang();
  const [location] = useLocation();
  const pill = `shrink-0 rounded-full py-2 text-sm font-extrabold ${isZenith ? "px-2" : "px-3"}`;
  return (
    <div className={`flex items-center border-b border-border bg-background py-2 ${isZenith ? "gap-1 px-1.5" : "gap-2 px-3"}`} data-testid="context-bar">
      {/* A plain link with no referrer: zenith's server then treats it as a visit to its own page. */}
      <a href={returnPath()} dir={isZenith ? "ltr" : undefined} referrerPolicy="no-referrer" rel="noreferrer" data-testid="context-back"
        onClick={(event) => { if (isZenith && depth() > 0) { event.preventDefault(); window.history.back(); } }}
        className={`${pill} bg-primary text-primary-foreground`}>
        ↩ {isZenith ? zenithBack() : BACK[lang] ?? BACK.ar}
      </a>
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
