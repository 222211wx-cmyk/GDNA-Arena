import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import Home from "@/pages/home";

/**
 * "/" for visitors: full site name, one Register button, one Login button.
 * Signed-in citizens go straight to Home (the session cookie is shared by
 * gdnaarena.app and www.gdnaarena.app, so they are not asked again).
 */
export default function Gate() {
  const { user } = useAuth();
  if (user) return <Home />;
  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center gap-8 bg-background p-6 text-center text-foreground"
      data-testid="gate-landing"
    >
      <div>
        <h1 className="text-5xl font-extrabold tracking-wide text-primary">ARENA</h1>
        <p className="mt-1 text-xl font-semibold tracking-[0.3em]">QAISYPRO</p>
        <p className="mt-3 text-sm opacity-80">Play. Compete. Rise.</p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-3">
        <Link
          href="/register"
          className="rounded-md bg-orange-500 px-6 py-3 text-base font-semibold text-white"
          data-testid="gate-register"
        >
          إنشاء حساب · Créer un compte
        </Link>
        <Link
          href="/login?mode=login"
          className="rounded-md border border-primary px-6 py-3 text-base font-semibold"
          data-testid="gate-login"
        >
          تسجيل الدخول · Se connecter
        </Link>
      </div>
    </main>
  );
}
