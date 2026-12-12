import { ShieldCheck } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/gdna-ds/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";

const BADGES = ["ISO 27001", "GDPR", "SSL TLS", "CCPA", "OpenAI", "W3C"];

/** Admin-only icon next to Settings: the certifications that used to sit in the public footer. */
export function CertificationsButton() {
  const { user } = useAuth();
  const { t, lang } = useLang();
  if (!user?.isAdmin) return null;
  const title = lang === "ar" ? "الشواهد" : lang === "fr" ? "Certifications" : "Certifications";
  const items = [t("footer_gdpr_compliant"), "SSL/TLS 1.3", t("footer_ai_moderated"), t("footer_countries"), "ISO 27001"];
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" data-testid="nav-certifications" aria-label={title} title={title}>
          <ShieldCheck aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent dir={lang === "ar" ? "rtl" : "ltr"} data-testid="certifications-dialog">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-2">
          {BADGES.map(code => (
            <span key={code} className="rounded border border-primary/30 bg-primary/5 px-2 py-0.5 font-mono text-xs font-bold text-primary">✓ {code}</span>
          ))}
        </div>
        <ul className="space-y-1 text-sm text-muted-foreground">
          {items.map(item => <li key={item}>✓ {item}</li>)}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
