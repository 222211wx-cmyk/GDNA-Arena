import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { getInstallLang } from "@/lib/section-install";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Chrome fires beforeinstallprompt once, often before React mounts. Capture it at
// module load so the banner can still offer a one-tap install later.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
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
  ar: { install: "تثبيت GDNA-Arena", ios: "في Safari: اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية»", other: "افتح قائمة المتصفح ثم اختر «تثبيت التطبيق»", notify: "🔔 فعّل تنبيهات المكالمات", open: "مفتوح في التطبيق", close: "إغلاق" },
  en: { install: "Install GDNA-Arena", ios: "In Safari tap Share, then “Add to Home Screen”", other: "Open the browser menu and choose “Install app”", notify: "🔔 Turn on call alerts", open: "Open in app", close: "Close" },
  fr: { install: "Installer GDNA-Arena", ios: "Dans Safari : Partager puis « Sur l’écran d’accueil »", other: "Ouvrez le menu du navigateur puis « Installer l’application »", notify: "🔔 Activer les alertes d’appel", open: "Ouvert dans l’app", close: "Fermer" },
} as const;

function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * Small fixed "GA" install button (bottom corner, always visible until installed).
 * Tap: the browser's install dialog opens right away; if the browser offers none
 * (iOS, in-app browsers) a one-line hint appears instead. Installed: the button is
 * gone, and a single "call alerts" button shows only while the phone permission is
 * still undecided. Nothing else is asked of the user.
 */
export function AutoInstallBanner({ signedIn, enableCallNotifications }: {
  signedIn: boolean;
  enableCallNotifications?: () => Promise<unknown> | unknown;
}) {
  const lang = getInstallLang();
  const t = TEXT[lang === "ar" || lang === "fr" ? lang : "en"];
  const [, force] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => {
    const fn = () => force(n => n + 1);
    listeners.add(fn);
    const media = window.matchMedia?.("(display-mode: standalone)");
    media?.addEventListener?.("change", fn);
    return () => { listeners.delete(fn); media?.removeEventListener?.("change", fn); };
  }, []);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(null), 6000);
    return () => clearTimeout(timer);
  }, [hint]);

  const section = window.__gdnaSectionInstall?.current() ?? "default";
  const standalone = isStandalone();
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent);
  const permission = typeof Notification === "undefined" ? "unsupported" : Notification.permission;

  const install = useCallback(async () => {
    const event = deferred;
    if (!event) { setHint(ios ? t.ios : t.other); return; }
    deferred = null;
    notify();
    try {
      await event.prompt();
      const choice = await event.userChoice;
      // Push is enabled as part of installing: one permission prompt, no setup.
      if (choice.outcome === "accepted" && signedIn) void enableCallNotifications?.();
    } catch { setHint(t.other); }
  }, [signedIn, enableCallNotifications, ios, t]);

  const side: CSSProperties = lang === "ar" ? { left: 14 } : { right: 14 };
  const base: CSSProperties = {
    position: "fixed", bottom: "calc(86px + env(safe-area-inset-bottom))", zIndex: 60, ...side,
    display: "flex", flexDirection: "column", alignItems: lang === "ar" ? "flex-start" : "flex-end", gap: 8, pointerEvents: "none",
  };

  if (standalone) {
    if (!signedIn || permission !== "default") return null;
    return (
      <div style={base}>
        <button type="button" data-testid="enable-call-alerts-button" onClick={() => void enableCallNotifications?.()}
          style={{ pointerEvents: "auto", minHeight: 44, padding: "0 16px", borderRadius: 14, border: 0, background: "#C9A84C", color: "#000", fontWeight: 800, boxShadow: "0 6px 20px rgba(0,0,0,.5)" }}>
          {t.notify}
        </button>
      </div>
    );
  }
  // Sections (clips / messages) own their install flow.
  if (section !== "default") return null;

  return (
    <div data-testid="auto-install-banner" dir={lang === "ar" ? "rtl" : "ltr"} style={base}>
      {hint && (
        <div role="status" style={{ pointerEvents: "auto", maxWidth: 260, padding: "10px 12px", borderRadius: 12, background: "rgba(10,10,10,.95)", border: "1px solid #C9A84C", color: "#fff", fontSize: 13, lineHeight: 1.4 }}>
          {hint}
        </div>
      )}
      <button
        type="button" data-testid="install-app-button" aria-label={t.install} title={t.install} onClick={() => void install()}
        style={{
          pointerEvents: "auto", width: 52, height: 52, minHeight: 0, padding: 0, borderRadius: 16, border: "1px solid rgba(255,255,255,.25)",
          background: "linear-gradient(135deg,#FF7A00,#FFD23F)", color: "#fff", fontWeight: 900, fontSize: 21, letterSpacing: 0.5,
          fontFamily: "Inter, Arial, sans-serif", textShadow: "0 1px 2px rgba(0,0,0,.45)", cursor: "pointer",
          boxShadow: "0 6px 20px rgba(0,0,0,.55)",
        }}
      >GA</button>
    </div>
  );
}

export default AutoInstallBanner;
