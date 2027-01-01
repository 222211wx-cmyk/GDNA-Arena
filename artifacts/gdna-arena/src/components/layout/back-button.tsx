import { useEffect } from "react";
import { mountNavArrows } from "@/lib/nav-arrows";
import { trackAppHistory } from "@/lib/back-navigation";

/** The row that holds the ‹ › arrows (mounted once on the page body) and, on Messages, its tools. */
export function BackButton({ children }: { compact?: boolean; children?: React.ReactNode }) {
  useEffect(trackAppHistory, []);
  useEffect(mountNavArrows, []);
  return (
    <div className="flex h-11 shrink-0 items-center justify-end gap-1 border-b border-border bg-background px-12"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)", boxSizing: "content-box" }}>
      {/* Messages puts its search bar here, between the two arrows. */}
      <div id="top-bar-slot" className="min-w-0 flex-1 empty:hidden" />
      {children}
    </div>
  );
}
