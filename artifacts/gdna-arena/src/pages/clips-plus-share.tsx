import { createPortal } from "react-dom";
import { useParams } from "wouter";

// /c/:id - shared Clips Plus link; opens that clip inside the Clips Plus app (served at /api/clips-plus/c/:id).
export default function ClipsPlusSharePage() {
  const { id = "" } = useParams<{ id: string }>();
  return createPortal(
    <iframe
      title="Clips Plus"
      src={`/api/clips-plus/c/${encodeURIComponent(id)}`}
      allow="clipboard-write; fullscreen; autoplay"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#000", zIndex: 2147483000 }}
    />,
    document.body,
  );
}
