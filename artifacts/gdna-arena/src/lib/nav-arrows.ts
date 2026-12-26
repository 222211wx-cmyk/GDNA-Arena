// ‹ › on every screen, as in Arena-Clips: one fixed pair on the page body, above
// every screen, sheet and overlay, driven by the browser's own history.
import { closeBackLayer, hasBackLayer, hasForwardStep, navigateForward, clearForwardSteps } from "./navigation-layers";

const ID = "arena-arrows";
const CSS = `
#${ID}{position:fixed;top:0;left:0;right:0;height:0;z-index:2147483647;direction:ltr}
#${ID} button{position:fixed;top:calc(env(safe-area-inset-top,0px) + 6px);width:32px;height:32px;min-width:0;min-height:0;margin:0;padding:0;border:1px solid rgba(255,255,255,.25);border-radius:50%;background:rgba(0,0,0,.65);color:#fff;display:grid;place-items:center;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent}
#${ID} button:first-child{left:8px}
#${ID} button:last-child{right:8px}
#${ID} button[aria-disabled=true]{opacity:.4;cursor:default}
body[data-clips-theme=light] #${ID} button{background:rgba(255,255,255,.92);color:#111;border-color:#d4d4d8}
body[data-own-arrows] #${ID}{display:none}
/* A page wider than the phone would widen the viewport and carry the arrows off screen. */
#root{overflow-x:clip}
`;
const LABELS: Record<string, [string, string]> = {
  ar: ["رجوع", "أمام"], en: ["Back", "Forward"], fr: ["Retour", "Suivant"], es: ["Volver", "Adelante"], de: ["Zurück", "Vorwärts"],
};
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
const chevron = (points: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${points}"/></svg>`;

export function mountNavArrows(): void {
  if (document.getElementById(ID)) return;
  let lang = "ar";
  try { lang = localStorage.getItem("gdna_lang") || "ar"; } catch { /* private mode */ }
  const [backLabel, forwardLabel] = LABELS[lang] ?? LABELS.ar!;
  const style = document.createElement("style");
  style.textContent = CSS;
  const nav = document.createElement("nav");
  nav.id = ID;
  nav.setAttribute("aria-label", `${backLabel} / ${forwardLabel}`);
  const make = (testid: string, label: string, points: string) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.testid = testid;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = chevron(points);
    nav.append(button);
    return button;
  };
  const back = make("nav-back", backLabel, "15 18 9 12 15 6");
  const forward = make("nav-forward", forwardLabel, "9 18 15 12 9 6");

  const canBack = () => browserNavigation()?.canGoBack ?? history.length > 1;
  // Older iPhones have no Navigation API: count the steps taken back, so › is lit only when there is one.
  const AHEAD = "arena_steps_ahead";
  const ahead = (change?: (n: number) => number) => {
    try {
      const n = Number(sessionStorage.getItem(AHEAD)) || 0;
      if (change) sessionStorage.setItem(AHEAD, String(Math.max(0, change(n))));
      return n;
    } catch { return 0; }
  };
  if ((performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "navigate") ahead(() => 0);
  const push = history.pushState;
  history.pushState = function (...args) { ahead(() => 0); push.apply(history, args); };
  /** A modal dialog or element full screen hides the page body: the arrows go inside it. */
  const place = () => {
    const full = document.fullscreenElement;
    const host = modal()
      ?? (full && full !== document.documentElement && full.tagName !== "VIDEO" && full.tagName !== "IFRAME" ? full : document.body);
    if (nav.parentElement !== host) host.append(nav);
  };
  const paint = () => {
    place();
    const api = browserNavigation();
    back.setAttribute("aria-disabled", String(!(hasBackLayer() || openDialog() || canBack())));
    forward.setAttribute("aria-disabled", String(!(hasForwardStep() || (api?.canGoForward ?? ahead() > 0))));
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
    if (canBack()) { ahead(n => n + 1); history.back(); }
  });
  forward.addEventListener("click", () => {
    if (!hasForwardStep()) ahead(n => n - 1);
    navigateForward();
    later();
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
