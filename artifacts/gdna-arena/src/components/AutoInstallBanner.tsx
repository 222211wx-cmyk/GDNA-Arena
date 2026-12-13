import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { getInstallLang } from "@/lib/section-install";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Chrome fires beforeinstallprompt once, often before React mounts. Capture it at
// module load so the banner can still offer a one-tap install later.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const acceptedListeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", event => {
    // Sections (clips / messages) own their install flow via section-pwa.js.
    const section = window.__gdnaSectionInstall?.current() ?? "default";
    if (section !== "default") return;
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => { deferred = null; notify(); });
}

const TEXT = {
  ar: { install: "تثبيت", ios: "في Safari: اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية»", other: "افتح قائمة المتصفح ثم اختر «تثبيت التطبيق»", notify: "🔔 فعّل تنبيهات المكالمات", open: "مفتوح في التطبيق", close: "إغلاق" },
  en: { install: "Install", ios: "In Safari tap Share, then “Add to Home Screen”", other: "Open the browser menu and choose “Install app”", notify: "🔔 Turn on call alerts", open: "Open in app", close: "Close" },
  fr: { install: "Installer", ios: "Dans Safari : Partager puis « Sur l’écran d’accueil »", other: "Ouvrez le menu du navigateur puis « Installer l’application »", notify: "🔔 Activer les alertes d’appel", open: "Ouvert dans l’app", close: "Fermer" },
} as const;

function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function useInstallTick() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force(n => n + 1);
    listeners.add(fn);
    const media = window.matchMedia?.("(display-mode: standalone)");
    media?.addEventListener?.("change", fn);
    return () => { listeners.delete(fn); media?.removeEventListener?.("change", fn); };
  }, []);
}

function pickText() {
  return { lang: "ar" as const, t: TEXT.ar };
}

/**
 * "Install" button for the site header: same size and shape as the Log in button.
 * Click opens the browser install dialog directly; where the browser has none (iOS,
 * in-app browsers) a one-line hint shows for 6 seconds. Gone once installed.
 */
export function InstallHeaderButton() {
  useInstallTick();
  const { t } = pickText();
  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(null), 6000);
    return () => clearTimeout(timer);
  }, [hint]);

  const install = useCallback(async () => {
    const event = deferred;
    if (!event) { setHint(/iPad|iPhone|iPod/i.test(navigator.userAgent) ? t.ios : t.other); return; }
    deferred = null;
    notify();
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === "accepted") acceptedListeners.forEach(fn => fn());
    } catch { setHint(t.other); }
  }, [t]);

  if (isStandalone() || (window.__gdnaSectionInstall?.current() ?? "default") !== "default") return null;
  return (
    <span className="relative inline-flex">
      <Button type="button" size="sm" data-testid="header-install" aria-label={t.install}
        className="bg-gradient-to-br from-orange-500 to-yellow-400 text-black hover:opacity-90" onClick={() => void install()}>
        <Download aria-hidden="true" />{t.install}
      </Button>
      {hint && (
        <span role="status" data-testid="header-install-hint"
          className="absolute end-0 top-full z-50 mt-2 w-64 rounded-md border border-primary bg-background p-2 text-xs leading-snug text-foreground shadow-lg">
          {hint}
        </span>
      )}
    </span>
  );
}

/**
 * Mounted once in CallContext. After an install is accepted it asks for call alerts
 * (one phone permission prompt). Inside the installed app it shows a single small
 * "call alerts" button while the permission is undecided. No floating install icon.
 */
export function AutoInstallBanner({ signedIn, enableCallNotifications }: {
  signedIn: boolean;
  enableCallNotifications?: () => Promise<unknown> | unknown;
}) {
  useInstallTick();
  const { lang, t } = pickText();
  useEffect(() => {
    const fn = () => { if (signedIn) void enableCallNotifications?.(); };
    acceptedListeners.add(fn);
    return () => { acceptedListeners.delete(fn); };
  }, [signedIn, enableCallNotifications]);

  // Ask once, automatically, on the first tap after sign-in; the choice is remembered.
  useEffect(() => {
    if (!signedIn || typeof Notification === "undefined") return;
    let asked = false;
    try { asked = localStorage.getItem("ga.callAlerts.asked") === "1"; } catch { /* private mode */ }
    if (asked || Notification.permission !== "default") return;
    const once = () => {
      try { localStorage.setItem("ga.callAlerts.asked", "1"); } catch { /* ignore */ }
      void enableCallNotifications?.();
    };
    window.addEventListener("pointerdown", once, { once: true });
    return () => window.removeEventListener("pointerdown", once);
  }, [signedIn, enableCallNotifications]);

  const permission = typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  if (!isStandalone() || !signedIn || permission !== "default") return null;
  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} style={{ position: "fixed", bottom: "calc(86px + env(safe-area-inset-bottom))", zIndex: 60, ...(lang === "ar" ? { left: 14 } : { right: 14 }) }}>
      <button type="button" data-testid="enable-call-alerts-button" onClick={() => void enableCallNotifications?.()}
        style={{ minHeight: 44, padding: "0 16px", borderRadius: 14, border: 0, background: "#C9A84C", color: "#000", fontWeight: 800, boxShadow: "0 6px 20px rgba(0,0,0,.5)" }}>
        {t.notify}
      </button>
    </div>
  );
}

export default AutoInstallBanner;
