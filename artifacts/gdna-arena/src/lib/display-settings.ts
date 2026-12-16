const KEY = "gdna.display.showIndexOnOpen";
export const DISPLAY_SAVED_EVENT = "gdna:display-saved";

/** Default OFF. Stored in localStorage only. */
export function getShowIndexOnOpen(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function setShowIndexOnOpen(value: boolean) {
  try { localStorage.setItem(KEY, value ? "1" : "0"); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(DISPLAY_SAVED_EVENT));
}
