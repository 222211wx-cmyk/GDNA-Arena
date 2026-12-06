import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Input } from "@workspace/gdna-ds/components/ui/input";
import { Label } from "@workspace/gdna-ds/components/ui/label";
import { AuthApiError, useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";
import { authCopy, authErrorText } from "@/i18n/auth-v2-copy";

const T = {
  ar: { name: "الاسم الكامل", email: "البريد الإلكتروني", password: "كلمة السر", pw8: "8 أحرف على الأقل", create: "إنشاء حسابي", show: "إظهار كلمة السر", hide: "إخفاء كلمة السر", nameShort: "اكتب اسمك الكامل (3 أحرف على الأقل)", pwShort: "كلمة السر 8 أحرف على الأقل", emailBad: "أدخل بريداً إلكترونياً صحيحاً" },
  fr: { name: "Nom complet", email: "E-mail", password: "Mot de passe", pw8: "8 caractères minimum", create: "Créer mon compte", show: "Afficher le mot de passe", hide: "Masquer le mot de passe", nameShort: "Écrivez votre nom complet (3 caractères minimum)", pwShort: "Le mot de passe doit faire 8 caractères minimum", emailBad: "Saisissez une adresse e-mail valide" },
  en: { name: "Full name", email: "Email", password: "Password", pw8: "At least 8 characters", create: "Create my account", show: "Show password", hide: "Hide password", nameShort: "Enter your full name (3 characters minimum)", pwShort: "Password must be at least 8 characters", emailBad: "Enter a valid email address" },
} as const;

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The only sign-up: full name, e-mail, password. No code, no phone, no Google. Signed in as soon as the account exists. */
export function SignupForm({ onDone }: { onDone: () => void }) {
  const { lang } = useLang();
  const { authV2 } = useAuth();
  const t = T[(lang as keyof typeof T) in T ? (lang as keyof typeof T) : "en"];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) { setError(t.nameShort); return; }
    if (!EMAIL_SHAPE.test(email.trim())) { setError(t.emailBad); return; }
    if (password.length < 8) { setError(t.pwShort); return; }
    setError(""); setBusy(true);
    try {
      await authV2("register", { name: name.trim(), email: email.trim(), password });
      onDone();
    } catch (err) {
      setError(authErrorText(authCopy(lang), err instanceof AuthApiError ? err.code : "SERVER_ERROR"));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={e => void submit(e)} className="space-y-4" data-testid="signup-form" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="signup-name">{t.name}</Label>
        <Input id="signup-name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" maxLength={40} data-testid="signup-name" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="signup-email">{t.email}</Label>
        <Input id="signup-email" type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" inputMode="email" data-testid="signup-email" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="signup-password">{t.password}</Label>
        <div className="flex items-center gap-2">
          <Input id="signup-password" type={shown ? "text" : "password"} dir="ltr" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" placeholder={t.pw8} data-testid="signup-password" className="min-w-0 flex-1" />
          <button type="button" onClick={() => setShown(v => !v)} aria-label={shown ? t.hide : t.show} aria-pressed={shown} data-testid="signup-password-eye" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {shown ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <p role="alert" className="min-h-5 text-sm text-destructive" data-testid="signup-error">{error}</p>
      <Button type="submit" className="w-full" disabled={busy} data-testid="signup-submit">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t.create}
      </Button>
    </form>
  );
}
