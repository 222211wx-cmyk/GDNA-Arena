import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
// /clips/plus - the copied arene-gdna-clips app (uploader, editor, music, extract...), served by the API at /api/clips-plus/app/.
// The back arrow (above the sound button) lives inside the iframe and asks this page to go back to /clips inside the SPA (no reload).
export default function ClipsPlusPage() {
  const [, navigate] = useLocation();
  // Clips Plus draws its own ‹ › inside the frame.
  useEffect(() => {
    document.body.dataset.ownArrows = "1";
    return () => { delete document.body.dataset.ownArrows; };
  }, []);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === "clips-plus-back") navigate("/clips"); };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [navigate]);
  return createPortal(
    <>
      <iframe
        title="Clips Plus"
        src="/api/clips-plus/app/"
        allow="camera; microphone; clipboard-write; fullscreen; autoplay"
        style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#000", zIndex: 2147483000 }}
      />
    </>,
    document.body,
  );
}
