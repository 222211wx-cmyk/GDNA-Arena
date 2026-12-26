import { Link } from "wouter";
import { BuildId } from "@/components/BuildId";
import { useLang } from "@/contexts/LangContext";
import { Crown, ExternalLink } from "lucide-react";

export function Footer() {
  const { t, lang } = useLang();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-primary/10 bg-background/95">
      {/* Main Footer */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-8 mb-8">

          {/* Brand */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-primary" />
              <span className="font-black text-lg uppercase tracking-tighter neon-text-glow">{lang === "ar" ? "أرينا" : "ARENA"}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{t("footer_tagline")}</p>
            <div className="flex flex-wrap gap-1">
              {["🇸🇦", "🇬🇧", "🇫🇷", "🇲🇦", "🌍"].map(f => (
                <span key={f} className="text-base">{f}</span>
              ))}
            </div>
          </div>

          {/* Platform */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-widest text-primary">{t("footer_platform")}</h4>
            <ul className="space-y-2">
              {[
                { label: t("hub"),         path: "/hub" },
                { label: t("games"),       path: "/games" },
                { label: "GlobalStar",     path: "/games/globalstar" },
                { label: t("leaderboard"), path: "/leaderboard" },
                { label: t("news"),        path: "/news" },
              ].map(l => (
                <li key={l.path}>
                  <Link href={l.path} className="text-xs text-muted-foreground hover:text-primary transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Empire */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-widest text-primary">{t("footer_empire")}</h4>
            <ul className="space-y-2">
              {[
                { label: t("empire_title"), path: "/empire" },
                { label: t("legal_tab_terms"),   path: "/legal" },
                { label: t("legal_tab_privacy"), path: "/legal" },
                { label: t("legal_tab_gdpr"),    path: "/legal" },
                { label: t("ai"),                path: "/chat" },
              ].map((l, i) => (
                <li key={i}>
                  <Link href={l.path} className="text-xs text-muted-foreground hover:text-primary transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-border/30 flex flex-col md:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground font-mono">
            © {year} <span className="text-primary font-bold">{lang === "ar" ? "أرينا" : "ARENA"}</span> — {t("footer_rights")}
          </p>
          <div className="flex items-center gap-4">
            <Link href="/legal" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              {t("legal_tab_terms")}
            </Link>
            <Link href="/legal" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              {t("legal_tab_privacy")}
            </Link>
            <Link href="/empire" className="text-xs text-primary hover:text-primary/80 font-bold uppercase tracking-wider transition-colors flex items-center gap-1">
              <Crown className="w-3 h-3" /> {t("empire_title")}
            </Link>
          </div>
        </div>
      </div>
      <BuildId />
    </footer>
  );
}
