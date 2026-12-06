import { createPortal } from "react-dom";
// /clips/plus - the copied arene-gdna-clips app (uploader, editor, music, extract...), served by the API at /api/clips-plus/app/.
export default function ClipsPlusPage() {
  return createPortal(
    <iframe
      title="Clips Plus"
      src="/api/clips-plus/app/"
      allow="camera; microphone; clipboard-write; fullscreen; autoplay"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#000", zIndex: 2147483000 }}
    />,
    document.body,
  );
}
