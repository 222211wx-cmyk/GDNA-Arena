import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { clipsBackLabel } from "@/components/clips/clipsPlusBackLabel";
import { getInstallLang } from "@/lib/section-install";
// /clips/plus - the copied arene-gdna-clips app (uploader, editor, music, extract...), served by the API at /api/clips-plus/app/.
// The fixed back button lives outside the iframe and moves inside the SPA (no reload, no leaving the site).
export default function ClipsPlusPage() {
  const [, navigate] = useLocation();
  const lang = getInstallLang();
  return createPortal(
    <>
      <iframe
        title="Clips Plus"
        src="/api/clips-plus/app/"
        allow="camera; microphone; clipboard-write; fullscreen; autoplay"
        style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#000", zIndex: 2147483000 }}
      />
      <button
        type="button"
        data-testid="clips-plus-back"
        dir={lang === "ar" ? "rtl" : "ltr"}
        onClick={() => navigate("/clips")}
        style={{ position: "fixed", left: 12, bottom: "calc(env(safe-area-inset-bottom) + 84px)", zIndex: 2147483001, padding: "8px 14px", borderRadius: 999, background: "rgba(0,0,0,.8)", color: "#facc15", border: "1px solid rgba(250,204,21,.6)", font: "700 13px system-ui,sans-serif", cursor: "pointer" }}
      >
        {lang === "ar" ? "→ " : "← "}{clipsBackLabel(lang)}
      </button>
    </>,
    document.body,
  );
}
