import { Link, useLocation } from "wouter";

// New entry point on the original Clips page. It sits above the page without changing any of its controls.
export default function ClipsPlusButton() {
  const [location] = useLocation();
  if (location !== "/clips" && location !== "/clip") return null;
  return (
    <Link
      href="/clips/plus"
      data-testid="clips-plus-open"
      style={{ position: "fixed", right: 12, top: "calc(env(safe-area-inset-top) + 64px)", zIndex: 45, padding: "6px 12px", borderRadius: 999, background: "rgba(0,0,0,.65)", color: "#facc15", border: "1px solid rgba(250,204,21,.5)", fontSize: 12, fontWeight: 700 }}
    >
      Clips Plus
    </Link>
  );
}
