// ↩ on every screen, as in Arena-Clips: one fixed button on the page body, above
// every screen, sheet and overlay, driven by the browser's own history.
import { depth, isZenith, returnPath } from "./site-context";
import { closeBackLayer, hasBackLayer, clearForwardSteps } from "./navigation-layers";

const ID = "arena-arrows";
const CSS = `
#${ID}{position:fixed;top:0;left:0;right:0;height:0;z-index:2147483647;direction:ltr}
#${ID} button{position:fixed;top:calc(env(safe-area-inset-top,0px) + 6px);width:32px;height:32px;min-width:0;min-height:0;margin:0;padding:0;border:1px solid rgba(255,255,255,.25);border-radius:50%;background:#FFD700;color:#000;display:grid;place-items:center;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent}
/* One gold ↩, top right. */
#${ID} button{right:8px}
#${ID} button[aria-disabled=true]{opacity:.4;cursor:default}
body[data-own-arrows] #${ID}{display:none}
/* A page wider than the phone would widen the viewport and carry the arrows off screen. */
#root{overflow-x:clip}
`;
const LABELS: Record<string, string> = { ar: "رجوع", en: "Back", fr: "Retour", es: "Volver", de: "Zurück" };
type BrowserNavigation = EventTarget & { canGoBack: boolean; canGoForward: boolean };
const browserNavigation = () => (window as unknown as { navigation?: BrowserNavigation }).navigation;
const modal = () => {
  try { return document.querySelector<HTMLDialogElement>("dialog:modal"); } catch { return null; }
};
// The clips screen's own sheets are navigation layers, not dialogs to dismiss from outside.
// A closed dialog can stay in the page under [hidden]; only a shown one counts.
const openDialog = () => modal() ?? [...document.querySelectorAll<HTMLElement>(
  '[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"],[aria-modal="true"]')]
  .find(node => !node.closest("[hidden]")) ?? null;
const ARROW = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`;

export function mountNavArrows(): void {
  if (document.getElementById(ID)) return;
  let lang = "ar";
  try { lang = localStorage.getItem("gdna_lang") || "ar"; } catch { /* private mode */ }
  const label = LABELS[lang] ?? LABELS.ar!;
  const style = document.createElement("style");
  style.textContent = CSS;
  const nav = document.createElement("nav");
  nav.id = ID;
  nav.setAttribute("aria-label", label);
  const back = document.createElement("button");
  back.type = "button";
  back.dataset.testid = "nav-back";
  back.setAttribute("aria-label", label);
  back.title = label;
  back.innerHTML = ARROW;
  nav.append(back);

  const canBack = () => browserNavigation()?.canGoBack ?? history.length > 1;
  /** A modal dialog or element full screen hides the page body: the arrows go inside it. */
  const place = () => {
    const full = document.fullscreenElement;
    const host = modal()
      ?? (full && full !== document.documentElement && full.tagName !== "VIDEO" && full.tagName !== "IFRAME" ? full : document.body);
    if (nav.parentElement !== host) host.append(nav);
  };
  const paint = () => {
    place();
    back.setAttribute("aria-disabled", String(!(isZenith || hasBackLayer() || openDialog() || canBack() || location.pathname !== "/")));
  };
  const later = () => window.setTimeout(paint, 60);

  // An open dialog is dismissed by the tap itself; that tap must not also leave the page.
  let dialogAtPress = false;
  back.addEventListener("pointerdown", () => { dialogAtPress = Boolean(openDialog()); });
  back.addEventListener("click", () => {
    const hadDialog = dialogAtPress || Boolean(openDialog());
    dialogAtPress = false;
    if (closeBackLayer()) { later(); return; }
    if (hadDialog) {
      const native = modal();
      if (native) native.close();
      else openDialog()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      later();
      return;
    }
    // Nothing left to step back to (on zenith: the shared tabs are walked back): return to the page before.
    if (isZenith ? depth() === 0 : !canBack()) {
      if (!isZenith && location.pathname === "/") return;
      // No referrer: zenith's server then treats it as a visit to its own page.
      const link = Object.assign(document.createElement("a"), { href: returnPath(), referrerPolicy: "no-referrer", rel: "noreferrer" });
      document.body.append(link);
      link.click();
      link.remove();
      return;
    }
    history.back();
  });
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => { queued = false; paint(); });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "data-state"] });
  document.addEventListener("fullscreenchange", paint);
  window.addEventListener("popstate", clearForwardSteps);
  for (const event of ["popstate", "pageshow", "click"]) window.addEventListener(event, later, true);
  browserNavigation()?.addEventListener("currententrychange", later);
  document.head.append(style);
  document.body.append(nav);
  paint();
}
