const KEY = "gdna.display.showIndexOnOpen";
export const DISPLAY_SAVED_EVENT = "gdna:display-saved";

/** Default OFF. Stored in localStorage only. */
export function getShowIndexOnOpen(): boolean {
  try { const v = localStorage.getItem(KEY);
    return v === "1" || v === "true"; } catch { return false; }
}

export function setShowIndexOnOpen(value: boolean) {
  try { localStorage.setItem(KEY, value ? "1" : "0"); } catch { /* storage blocked */ }
  const message = value ? "تم تشغيل إظهار الفهرس" : "تم إيقاف إظهار الفهرس - الصفحة ستبقى واضحة";
  window.dispatchEvent(new CustomEvent<string>(DISPLAY_SAVED_EVENT, { detail: message }));
}
