import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/gdna-ds/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";
import { PasswordInput } from "@/components/ui-password-input";
import { apiPath } from "@/lib/network";

const COPY = {
  ar: { title: "الشواهد", prompt: "أدخل كلمة السر ديالك باش تشوف الشواهد", password: "كلمة السر", open: "عرض الشواهد", wrong: "كلمة السر غالطة", many: "محاولات كثيرة، عاود من بعد 10 دقائق", fail: "تعذر التحقق، عاود المحاولة" },
  fr: { title: "Certifications", prompt: "Saisissez votre mot de passe pour voir les certifications", password: "Mot de passe", open: "Afficher", wrong: "Mot de passe incorrect", many: "Trop de tentatives, réessayez dans 10 minutes", fail: "Vérification impossible, réessayez" },
  en: { title: "Certifications", prompt: "Enter your password to view the certifications", password: "Password", open: "View", wrong: "Wrong password", many: "Too many attempts, try again in 10 minutes", fail: "Could not verify, try again" },
} as const;

/** Admin-only shield next to Settings. The list is fetched from the server only after the admin re-enters their own password. */
export function CertificationsButton() {
  const { user } = useAuth();
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [items, setItems] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user?.isAdmin) return null;
  const c = COPY[lang === "ar" || lang === "fr" ? lang : "en"];

  const reset = (next: boolean) => {
    setOpen(next);
    if (!next) { setPassword(""); setItems(null); setError(null); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(apiPath("/api/admin/certifications/unlock"), {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      if (res.ok) {
        const data = await res.json() as { certifications?: string[] };
        setItems(Array.isArray(data.certifications) ? data.certifications : []);
        setPassword("");
      } else setError(res.status === 401 ? c.wrong : res.status === 429 ? c.many : c.fail);
    } catch { setError(c.fail); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" data-testid="nav-certifications" aria-label={c.title} title={c.title}>
          <ShieldCheck aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent dir={lang === "ar" ? "rtl" : "ltr"} data-testid="certifications-dialog">
        <DialogHeader><DialogTitle>{c.title}</DialogTitle></DialogHeader>
        {items ? (
          <ul className="space-y-1 text-sm" data-testid="certifications-list">
            {items.map(item => <li key={item} className="font-mono text-primary">✓ {item}</li>)}
          </ul>
        ) : (
          <form onSubmit={e => void submit(e)} className="space-y-3">
            <p className="text-sm text-muted-foreground">{c.prompt}</p>
            <PasswordInput id="certifications-password" aria-label={c.password} placeholder={c.password} autoComplete="current-password"
              value={password} onChange={e => setPassword(e.target.value)} disabled={busy} data-testid="certifications-password" />
            {error && <p role="alert" className="text-sm text-destructive" data-testid="certifications-error">{error}</p>}
            <Button type="submit" disabled={busy || !password} data-testid="certifications-submit">{c.open}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
