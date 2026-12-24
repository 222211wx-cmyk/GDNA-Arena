import { tokens } from "@workspace/gdna-ds/tokens";
import { createLightweightCallBoundary } from "./lib/lightweight-call-boundary";
import { markGuideSeen } from "./components/clips/guide";
import { mountPage } from "./components/clips/clipsPages";
import { mountClipsSearchBar, clipsSearchBarCss } from "./components/clips/clipsSearchBar";
import { studioCardCss } from "./components/clips/studioCardStyles";
import { clipOverlayCss } from "./components/clips/clipOverlayStyles";
import { clipsShellCss } from "./components/clips/clipsStyles";
import { mountClips, type ClipsController } from "./components/clips/clipsFeed";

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
<div id="composer" class="pub-backdrop" hidden>
  <div class="pub-sheet studio" role="dialog" aria-modal="true" aria-label="Publier une vidéo">
    <header class="studio-head">
      <button id="settings-toggle" type="button" aria-label="Réglages" aria-expanded="false" aria-controls="studio-settings">☰</button>
      <h2>Studio GDNA</h2>
      <button id="tools-toggle" type="button" aria-label="Outils TITAN" aria-pressed="false">⋮</button>
      <button id="close-composer" type="button" aria-label="Fermer">✕</button>
    </header>
    <div id="studio-settings" class="studio-settings" hidden>
      <input id="music" class="pub-input" type="text" maxlength="80" placeholder="Musique…" aria-label="Musique" autocomplete="off">
      <div class="pub-modes" role="group" aria-label="Qualité">
        <button type="button" class="pub-mode" data-quality="480p" aria-pressed="true">480p</button>
        <button type="button" class="pub-mode" data-quality="720p" aria-pressed="false">720p</button>
      </div>
      <label class="pub-toggle" title="Les vidéos privées ne sont pas encore disponibles"><input id="is-public" type="checkbox" checked disabled><span>Public (privé : bientôt)</span></label>
      <label class="pub-toggle"><input id="comments-open" type="checkbox" checked><span>Commentaires</span></label>
    </div>
    <input id="title" class="pub-input" type="text" maxlength="120" placeholder="Titre" aria-label="Titre" autocomplete="off">
    <textarea id="desc" class="pub-input" rows="2" maxlength="500" placeholder="Description…" aria-label="Description"></textarea>
    <iframe id="titan-frame" title="QaisyPro TITAN" scrolling="no" allow="microphone; clipboard-write; web-share"></iframe>
    <p id="upload-status" class="pub-status" data-testid="clip-status" role="status" aria-live="polite"></p>
    <button id="publish" class="pub-publish" type="button" disabled>Publier</button>
  </div>
</div></div>`;

const calls = createLightweightCallBoundary(root);
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = element<HTMLParagraphElement>("upload-status");
const clipsRoot = element<HTMLDivElement>("clips-root");
const composer = element<HTMLDivElement>("composer");
const titleInput = element<HTMLInputElement>("title");
const descInput = element<HTMLTextAreaElement>("desc");
const musicInput = element<HTMLInputElement>("music");
const commentsOpen = element<HTMLInputElement>("comments-open");
const publishBtn = element<HTMLButtonElement>("publish");
const closeBtn = element<HTMLButtonElement>("close-composer");
const modeButtons = Array.from(composer.querySelectorAll<HTMLButtonElement>(".pub-mode"));
const searchBar = mountClipsSearchBar(root);

if (window.isSecureContext && "serviceWorker" in navigator) {
  void navigator.serviceWorker
    .register(`${BASE}sw.js`, { scope: BASE, updateViaCache: "none" })
    .catch(() => {});
}

function defaultTitle(filename: string) {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}
function setStatus(text: string, error = false) {
  status.textContent = text;
  status.dataset.error = String(error);
}

// TITAN is the only uploader: the video bytes never go through this page. It
// uploads inside the frame and posts back the public links, which "Publier" saves.
const TITAN_ORIGIN = "https://titan.gdnaarena.app";
const titanFrame = element<HTMLIFrameElement>("titan-frame");
let quality = "480p";
let publishing = false;
type TitanVideo = { uploadId: string; url: string; fileName: string };
const ready = new Map<string, TitanVideo>(); // keyed by link, waiting for "Publier"
const published = new Set<string>();

function renderPublish() {
  publishBtn.disabled = publishing || !ready.size;
  publishBtn.textContent = !publishing && ready.size ? "✅ جاهز للنشر — Publier" : "Publier";
}
modeButtons.forEach(button => button.addEventListener("click", () => {
  quality = button.dataset.quality!;
  modeButtons.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
  // Not a reload: that would interrupt a running upload.
  titanFrame.contentWindow?.postMessage({ type: "TITAN_SET_QUALITY", quality }, TITAN_ORIGIN);
}));
const settingsToggle = element<HTMLButtonElement>("settings-toggle");
const settingsPanel = element<HTMLDivElement>("studio-settings");
settingsToggle.addEventListener("click", () => {
  settingsPanel.hidden = !settingsPanel.hidden;
  settingsToggle.setAttribute("aria-expanded", String(!settingsPanel.hidden));
});
const toolsToggle = element<HTMLButtonElement>("tools-toggle");
let toolsOpen = false;
toolsToggle.addEventListener("click", () => {
  toolsOpen = !toolsOpen;
  toolsToggle.setAttribute("aria-pressed", String(toolsOpen));
  titanFrame.contentWindow?.postMessage({ type: "TITAN_SET_TOOLS", open: toolsOpen }, TITAN_ORIGIN);
});
// The first choices may come before TITAN finished loading.
titanFrame.addEventListener("load", () => {
  titanFrame.contentWindow?.postMessage({ type: "TITAN_SET_QUALITY", quality }, TITAN_ORIGIN);
  titanFrame.contentWindow?.postMessage({ type: "TITAN_SET_TOOLS", open: toolsOpen }, TITAN_ORIGIN);
});
window.addEventListener("message", event => {
  if (event.origin !== TITAN_ORIGIN || event.source !== titanFrame.contentWindow) return;
  const data = event.data;
  if (data?.type === "TITAN_HEIGHT" && typeof data.height === "number") {
    titanFrame.style.height = `${Math.min(2000, Math.max(240, data.height))}px`;
    return;
  }
  if (data?.type !== "TITAN_UPLOAD_COMPLETE" || typeof data.uploadId !== "string" || !Array.isArray(data.urls)) return;
  const fileName = String(data.fileName ?? "clip");
  for (const url of data.urls.slice(0, 20)) {
    if (typeof url === "string" && !published.has(url)) ready.set(url, { uploadId: data.uploadId, url, fileName });
  }
  if (!ready.size) return;
  if (!titleInput.value.trim()) titleInput.value = defaultTitle(fileName).slice(0, 120);
  if (!publishing) setStatus(`✅ ${fileName}`);
  renderPublish();
});

publishBtn.addEventListener("click", async () => {
  if (publishing || !ready.size) return;
  publishing = true;
  renderPublish();
  const videos = [...ready.values()];
  const problems: string[] = [];
  for (const [index, video] of videos.entries()) {
    setStatus(`Publication ${index + 1}/${videos.length}…`);
    const suffix = videos.length > 1 ? ` (${index + 1})` : "";
    const title = titleInput.value.trim() || defaultTitle(video.fileName);
    try {
      const response = await fetch(`${BASE}api/clips/publish-from-titan`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadId: video.uploadId,
          url: video.url,
          title: title.slice(0, 120 - suffix.length) + suffix,
          description: descInput.value.trim(),
          music: musicInput.value.trim(),
          commentsOpen: commentsOpen.checked,
        }),
      });
      const result = await response.json();
      if (!response.ok || result.status === "refusé") {
        problems.push(String(result.reason ?? result.error ?? response.status));
      } else {
        published.add(video.url);
        ready.delete(video.url);
      }
    } catch {
      problems.push("Connexion interrompue");
    }
  }
  publishing = false;
  renderPublish();
  if (problems.length) {
    // Failed videos stay ready, so the user can fix the title and retry.
    setStatus(`${problems.length}/${videos.length} non publié(s): ${problems[0]}`, true);
    return;
  }
  markGuideSeen();
  titleInput.value = descInput.value = musicInput.value = "";
  setStatus("تم النشر ✅");
  setTimeout(reloadFeedAfterPublish, 2000);
});
closeBtn.addEventListener("click", () => closeComposer());

let clips: ClipsController | null = null;
let lastFocusBeforeComposer: HTMLElement | null = null;
function openComposer() {
  lastFocusBeforeComposer = document.activeElement as HTMLElement;
  clips?.pause();
  composer.hidden = false;
  searchBar.element.hidden = true;
  if (!titanFrame.getAttribute("src")) titanFrame.src = `${TITAN_ORIGIN}/?embed=1&quality=${quality}`;
  if (!ready.size) setStatus("");
  renderPublish();
  titleInput.focus();
}
function closeComposer() {
  if (/\/publi(er|sh)$/.test(window.location.pathname.replace(/\/$/, ""))) {
    window.location.assign(`${BASE}cli`);
    return;
  }
  composer.hidden = true;
  searchBar.element.hidden = false;
  clips?.resume();
  lastFocusBeforeComposer?.focus();
}
composer.addEventListener("click", event => { if (event.target === composer) closeComposer(); });
composer.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeComposer();
});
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
function reloadFeedAfterPublish() {
  closeComposer();
  mountClipsFeed();
}
document.body.dataset.clipReady = "true";
const path = window.location.pathname.replace(/\/$/, "");
if (path.endsWith("/profil") || path.endsWith("/boite")) {
  mountPage(clipsRoot, path.endsWith("/profil") ? "profil" : "boite", openComposer);
} else {
  mountClipsFeed();
}
if (/\/publi(er|sh)$/.test(path)) openComposer();

import "./components/clips/clipsPlusLink";
