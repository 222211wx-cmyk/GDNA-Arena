import type { Lang } from "@/contexts/LangContext";

/** Labels for the header sign-in controls and the auth dialog, one complete set per language. */
export interface AuthCopy {
  login: string; signup: string; logout: string; language: string; account: string; dashboard: string; loginTitle: string;
}

const en: AuthCopy = {
  login: "Log in", signup: "Sign up", logout: "Log out", language: "Language", account: "Account", dashboard: "Dashboard", loginTitle: "Welcome back",
};

const ar: AuthCopy = {
  login: "تسجيل الدخول", signup: "إنشاء حساب", logout: "تسجيل الخروج", language: "اللغة", account: "الحساب", dashboard: "لوحة التحكم", loginTitle: "مرحباً بعودتك",
};

const fr: AuthCopy = {
  login: "Se connecter", signup: "S'inscrire", logout: "Se déconnecter", language: "Langue", account: "Compte", dashboard: "Tableau de bord", loginTitle: "Bon retour",
};

const es: AuthCopy = {
  login: "Iniciar sesión", signup: "Registrarse", logout: "Cerrar sesión", language: "Idioma", account: "Cuenta", dashboard: "Panel", loginTitle: "Te damos la bienvenida",
};

const de: AuthCopy = {
  login: "Anmelden", signup: "Registrieren", logout: "Abmelden", language: "Sprache", account: "Konto", dashboard: "Dashboard", loginTitle: "Willkommen zurück",
};

const ALL: Record<Lang, AuthCopy> = { ar, en, fr, es, de };
export const authCopy = (lang: Lang): AuthCopy => ALL[lang] ?? en;
