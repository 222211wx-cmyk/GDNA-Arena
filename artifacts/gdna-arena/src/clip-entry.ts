import { tokens } from "@workspace/gdna-ds/tokens";
import { createLightweightCallBoundary } from "./lib/lightweight-call-boundary";
import { markGuideSeen } from "./components/clips/guide";
import { mountPage } from "./components/clips/clipsPages";
import { mountClipsSearchBar, clipsSearchBarCss } from "./components/clips/clipsSearchBar";
import { studioCardCss } from "./components/clips/studioCardStyles";
import { mountStudio } from "./components/clips/studio";
import { clipOverlayCss } from "./components/clips/clipOverlayStyles";
import { clipsShellCss } from "./components/clips/clipsStyles";
import { mountClips, type ClipsController } from "./components/clips/clipsFeed";
import { registerNavigationLayer } from "./lib/navigation-layers";

// ── شروط النشر ديال المواطن ──
const BASE = import.meta.env.BASE_URL;
const MAX_CLIPS_PER_PUBLISH = 3; // 3 كليبات
const FEED_AD_EVERY = 3; // كل 3 كليبات = إشهار واحد
const CLIP_TERMS_VERSION = "v3";
const CLIP_BLACK_BOX_ENABLED = true;
const CLIP_ALLOW_SHARE = true;
const CLIP_ALLOW_ALL_FEATURES = true;

const root = document.getElementById("root");
if (!root) throw new Error("Clip root is missing");
const palette = tokens.color.dark;
const space = tokens.spacing;
const style = document.createElement("style");
style.textContent = ` :root{color-scheme:dark;font-family:${tokens.fontFamily.sans.join(",")};background:${palette.background};color:${palette.foreground}} *{box-sizing:border-box}body{margin:0;background:${palette.background};color:${palette.foreground}} main{padding:calc(${space} * 4);margin:auto;max-width:48rem}header{display:flex;align-items:center;justify-content:space-between} section,form{display:grid;gap:calc(${space} * 3);padding:calc(${space} * 4);margin-block:calc(${space} * 4);background:${palette.card};border:1px solid ${palette.border};border-radius:${tokens.radius}} h1,h2,p{margin-block:calc(${space} * 2)}label{display:grid;gap:calc(${space} * 2)} input,select,button{font:inherit;color:inherit;background:${palette.secondary};border:1px solid ${palette.input};border-radius:${tokens.radius};padding:calc(${space} * 3)} input[type=checkbox],input[type=radio]{inline-size:auto}button{cursor:pointer;background:${palette.primary};color:${palette.primaryForeground};font-weight:700} button.secondary{background:${palette.secondary};color:${palette.secondaryForeground}}button:disabled{opacity:.55;cursor:not-allowed} fieldset{display:grid;gap:calc(${space} * 3);border:1px solid ${palette.border};border-radius:${tokens.radius}} fieldset label{display:flex;align-items:center;gap:calc(${space} * 2)} progress{inline-size:100%;accent-color:${palette.primary}}video,audio{inline-size:100%;max-block-size:60vh;background:${palette.background};display:block} .clip-media-frame{overflow:hidden;position:relative;border-radius:${tokens.radius}} ${clipOverlayCss(palette, space)} .comment-form,.title-edit{display:flex;gap:calc(${space} * 2)}.comment-form input,.title-edit input{min-inline-size:0;flex:1} .copy-link-fallback{inline-size:min(100%,28rem)} .clip-zoomed{transform:scale(1.35);transform-origin:center;position:relative;z-index:2}article{overflow:visible} a{color:${palette.primary}}.muted{color:${palette.mutedForeground}}.error{color:${palette.destructive}}[hidden]{display:none!important} ${clipsSearchBarCss} ${clipsShellCss(palette as unknown as Record<string, string>, space)} ${studioCardCss} #clips-root main{padding:0;margin:0;max-width:none} #clips-root main > header{display:none} .clips-css-fullscreen{background:${palette.background}} .clips-install-help{position:absolute;z-index:30;top:calc(${space} * 18);inset-inline:calc(${space} * 4);padding:calc(${space} * 3);background:${palette.card};color:${palette.cardForeground};border:1px solid ${palette.border};border-radius:${tokens.radius}} .clips-install-help button{margin-inline-start:calc(${space} * 2)} `;
document.head.appendChild(style);

root.innerHTML = `<div id="clips-root" data-testid="clip-shell"></div>
<div id="composer" class="pub-backdrop" hidden></div>`;

const calls = createLightweightCallBoundary(root);
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clipsRoot = element<HTMLDivElement>("clips-root");
const composer = element<HTMLDivElement>("composer");
const searchBar = mountClipsSearchBar(root);

if (window.isSecureContext && "serviceWorker" in navigator) {
  void navigator.serviceWorker
    .register(`${BASE}sw.js`, { scope: BASE, updateViaCache: "none" })
    .catch(() => {});
}

const studio = mountStudio(composer, {
  base: BASE,
  onClose: published => {
    closeComposer();
    if (published) {
      markGuideSeen();
      mountClipsFeed();
    }
  },
});
let clips: ClipsController | null = null;
let lastFocusBeforeComposer: HTMLElement | null = null;
function openComposer(shared?: File) {
  lastFocusBeforeComposer = document.activeElement as HTMLElement;
  clips?.pause();
  composer.hidden = false;
  searchBar.element.hidden = true;
  studio.open(shared);
}
function closeComposer() {
  if (/\/publi(er|sh)$/.test(window.location.pathname.replace(/\/$/, ""))) {
    // No reload: the studio keeps the picked video, and the feed is already underneath.
    window.history.replaceState(null, "", `${BASE}cli`);
  }
  composer.hidden = true;
  searchBar.element.hidden = false;
  clips?.resume();
  lastFocusBeforeComposer?.focus();
}
// Back closes the composer first, like any other layer over the feed.
registerNavigationLayer({ priority: 20, active: () => !composer.hidden, back: () => { closeComposer(); return openComposer; } });
// A video shared from another app waits in the cache the service worker filled.
async function openSharedVideo() {
  if (new URLSearchParams(window.location.search).get("shared") !== "1") return;
  window.history.replaceState(null, "", window.location.pathname);
  const cache = await caches.open("gdna-share-in");
  const key = new URL(`${BASE}share-in-file`, window.location.origin).href;
  const stored = await cache.match(key);
  if (!stored) return;
  await cache.delete(key);
  const blob = await stored.blob();
  openComposer(new File([blob], decodeURIComponent(stored.headers.get("X-File-Name") || "video.mp4"), { type: blob.type }));
}
if ("caches" in window) void openSharedVideo().catch(() => {});

function mountClipsFeed() {
  clips?.destroy();
  try {
    clips = mountClips(clipsRoot, { onOpenComposer: openComposer });
  } catch (error) {
    console.error("Clips feed mount failed", error);
    clipsRoot.replaceChildren();
    const message = document.createElement("p");
    message.setAttribute("role", "alert");
    message.textContent =
      "Impossible d’ouvrir Clips. Réessayez ou revenez à l’accueil.";
    const retry = document.createElement("button");
    retry.textContent = "Réessayer";
    retry.onclick = mountClipsFeed;
    const home = document.createElement("a");
    home.href = BASE;
    home.textContent = "Accueil";
    clipsRoot.append(message, retry, home);
  }
}
document.body.dataset.clipReady = "true";
const path = window.location.pathname.replace(/\/$/, "");
if (path.endsWith("/profil")) {
  window.location.replace(`${BASE}u/me`); // one profile for the whole platform
} else if (path.endsWith("/boite")) {
  mountPage(clipsRoot, "boite", openComposer);
} else {
  mountClipsFeed();
}
if (/\/publi(er|sh)$/.test(path)) openComposer();

