import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Loader2 } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Input } from "@workspace/gdna-ds/components/ui/input";
import { Label } from "@workspace/gdna-ds/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";

const T = {
  ar: { signupTitle: "إنشاء حساب", loginTitle: "تسجيل الدخول", name: "الاسم الكامل", email: "البريد الإلكتروني", password: "كلمة السر", identifier: "البريد الإلكتروني أو الاسم", create: "إنشاء حسابي", login: "دخول", haveAccount: "لديك حساب؟", noAccount: "ليس لديك حساب؟", pw8: "8 أحرف على الأقل", nameShort: "اكتب اسمك الكامل (3 أحرف على الأقل)", pwShort: "كلمة السر 8 أحرف على الأقل", fail: "حدث خطأ، حاول مرة أخرى" },
  fr: { signupTitle: "Créer un compte", loginTitle: "Connexion", name: "Nom complet", email: "E-mail", password: "Mot de passe", identifier: "E-mail ou nom", create: "Créer mon compte", login: "Se connecter", haveAccount: "Déjà un compte ?", noAccount: "Pas encore de compte ?", pw8: "8 caractères minimum", nameShort: "Écrivez votre nom complet (3 caractères minimum)", pwShort: "Le mot de passe doit faire 8 caractères minimum", fail: "Une erreur est survenue, réessayez" },
  en: { signupTitle: "Create an account", loginTitle: "Log in", name: "Full name", email: "Email", password: "Password", identifier: "Email or name", create: "Create my account", login: "Log in", haveAccount: "Already have an account?", noAccount: "No account yet?", pw8: "At least 8 characters", nameShort: "Enter your full name (3 characters minimum)", pwShort: "Password must be at least 8 characters", fail: "Something went wrong, try again" },
} as const;

function useCopy() {
  const { lang } = useLang();
  return T[(lang as keyof typeof T) in T ? (lang as keyof typeof T) : "en"];
}

function useSubmit(action: () => Promise<void>, onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = useCopy();
  const run = async (validate: () => string | null) => {
    const problem = validate();
    if (problem) { setError(problem); return; }
    setError(""); setBusy(true);
    try { await action(); onDone(); }
    catch (e) { setError(e instanceof Error && e.message ? e.message : copy.fail); setBusy(false); }
  };
  return { busy, error, run };
}

/** The one sign-up: full name, e-mail, password. Signed in as soon as the account exists. */
export function SignupForm({ onDone }: { onDone: () => void }) {
  const { register } = useAuth();
  const copy = useCopy();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useSubmit(() => register(name, email, password), onDone);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => name.trim().length < 3 ? copy.nameShort : password.length < 8 ? copy.pwShort : null);
  };
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="signup-form" noValidate>
      <h2 className="text-center text-xl font-bold">{copy.signupTitle}</h2>
      <div className="space-y-1.5">
        <Label htmlFor="signup-name">{copy.name}</Label>
        <Input id="signup-name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" maxLength={40} data-testid="signup-name" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="signup-email">{copy.email}</Label>
        <Input id="signup-email" type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" inputMode="email" data-testid="signup-email" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="signup-password">{copy.password}</Label>
        <Input id="signup-password" type="password" dir="ltr" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" placeholder={copy.pw8} data-testid="signup-password" />
      </div>
      <p role="alert" className="min-h-5 text-sm text-destructive" data-testid="signup-error">{error}</p>
      <Button type="submit" className="w-full" disabled={busy} data-testid="signup-submit">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : copy.create}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {copy.haveAccount} <Link href="/login" className="font-semibold text-primary">{copy.login}</Link>
      </p>
    </form>
  );
}

/** Log in with the e-mail (or name) and password given at sign-up. */
export function LoginForm({ onDone }: { onDone: () => void }) {
  const { login } = useAuth();
  const copy = useCopy();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useSubmit(() => login(identifier, password, true), onDone);
  const submit = (e: FormEvent) => { e.preventDefault(); void run(() => (identifier.trim() && password ? null : copy.fail)); };
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="login-form" noValidate>
      <h2 className="text-center text-xl font-bold">{copy.loginTitle}</h2>
      <div className="space-y-1.5">
        <Label htmlFor="login-id">{copy.identifier}</Label>
        <Input id="login-id" value={identifier} onChange={e => setIdentifier(e.target.value)} autoComplete="username" data-testid="login-identifier" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="login-password">{copy.password}</Label>
        <Input id="login-password" type="password" dir="ltr" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" data-testid="login-password" />
      </div>
      <p role="alert" className="min-h-5 text-sm text-destructive" data-testid="login-error">{error}</p>
      <Button type="submit" className="w-full" disabled={busy} data-testid="login-submit">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : copy.login}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {copy.noAccount} <Link href="/register" className="font-semibold text-primary">{copy.create}</Link>
      </p>
    </form>
  );
}
