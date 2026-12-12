import { useCallback, useEffect, useState } from "react";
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
  ar: { install: "📲 ثبّت GDNA-Arena", ios: "📲 ثبّت: اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية»", notify: "🔔 فعّل تنبيهات المكالمات", close: "إغلاق", open: "مفتوح في التطبيق" },
  en: { install: "📲 Install GDNA-Arena", ios: "📲 Install: tap Share, then “Add to Home Screen”", notify: "🔔 Turn on call alerts", close: "Close", open: "Open in app" },
  fr: { install: "📲 Installer GDNA-Arena", ios: "📲 Installer : touchez Partager puis « Sur l’écran d’accueil »", notify: "🔔 Activer les alertes d’appel", close: "Fermer", open: "Ouvert dans l’app" },
} as const;

function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
const DISMISS_KEY = "gdna_install_banner_dismissed";

/**
 * Automatic install + call-alert onboarding. Not installed: one big install button.
 * Installed: no install button; a single tap enables call notifications when the
 * phone permission has not been decided yet. Nothing else is asked of the user.
 */
export function AutoInstallBanner({ signedIn, enableCallNotifications }: {
  signedIn: boolean;
  enableCallNotifications?: () => Promise<unknown> | unknown;
}) {
  const lang = getInstallLang();
  const t = TEXT[lang === "ar" || lang === "fr" ? lang : "en"];
  const [, force] = useState(0);
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem(DISMISS_KEY) === "1"; } catch { return false; }
  });
  useEffect(() => {
    const fn = () => force(n => n + 1);
    listeners.add(fn);
    const media = window.matchMedia?.("(display-mode: standalone)");
    media?.addEventListener?.("change", fn);
    return () => { listeners.delete(fn); media?.removeEventListener?.("change", fn); };
  }, []);

  const section = window.__gdnaSectionInstall?.current() ?? "default";
  const standalone = isStandalone();
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) && !standalone;
  const permission = typeof Notification === "undefined" ? "unsupported" : Notification.permission;

  const install = useCallback(async () => {
    const event = deferred;
    if (!event) return;
    deferred = null;
    notify();
    try {
      await event.prompt();
      const choice = await event.userChoice;
      // Push is enabled as part of installing: one permission prompt, no setup.
      if (choice.outcome === "accepted" && signedIn) void enableCallNotifications?.();
    } catch { /* user can retry from the browser menu */ }
  }, [signedIn, enableCallNotifications]);

  const dismiss = () => {
    setDismissed(true);
    try { sessionStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ }
  };

  let action: { label: string; onClick?: () => void } | null = null;
  if (standalone) {
    if (signedIn && permission === "default") {
      action = { label: t.notify, onClick: () => void enableCallNotifications?.() };
    }
  } else if (section === "default" && deferred) {
    action = { label: t.install, onClick: () => void install() };
  } else if (section === "default" && ios) {
    action = { label: t.ios };
  }
  if (!action || dismissed) return null;

  return (
    <div
      data-testid="auto-install-banner"
      dir={lang === "ar" ? "rtl" : "ltr"}
      style={{
        position: "fixed", left: 12, right: 12, bottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: 60,
        display: "flex", gap: 8, alignItems: "center", justifyContent: "center", pointerEvents: "none",
      }}
    >
      <button
        type="button"
        data-testid={standalone ? "enable-call-alerts-button" : "install-app-button"}
        onClick={action.onClick}
        disabled={!action.onClick}
        style={{
          pointerEvents: "auto", flex: "0 1 420px", minHeight: 56, padding: "0 20px", borderRadius: 16, border: 0,
          background: "#C9A84C", color: "#000", fontWeight: 800, fontSize: 17, cursor: action.onClick ? "pointer" : "default",
          boxShadow: "0 8px 28px rgba(0,0,0,.55)",
        }}
      >
        {action.label}
      </button>
      <button
        type="button" aria-label={t.close} onClick={dismiss}
        style={{ pointerEvents: "auto", width: 40, height: 40, minHeight: 0, borderRadius: 999, border: 0, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 18, cursor: "pointer" }}
      >×</button>
    </div>
  );
}

export default AutoInstallBanner;
