// The Clips screen in the Arena-Clips layout: a continuous vertical feed where the
// visible clip plays by itself, one set of controls over it, and a five-tab bar.
// Three <video> elements (previous, current, next) move between slides so the
// next clip is already buffered and a sound unlock carries over to later clips.

import { registerNavigationLayer, closeBackLayer } from "../../lib/navigation-layers";
import { getInstallLang, installText, requestSectionInstall } from "../../lib/section-install";
import {
  deleteClip, fetchEngagement, fetchFeed, fetchFollowStatus, fetchNotifications, follow,
  markAllNotificationsRead, markNotificationRead, resolveIdentity, unfollow,
  type Engagement, type FeedClip, type Identity,
} from "./clipsApi";
import { icon, type IconName } from "./arenaIcons";
import { arenaCss } from "./arenaStyles";
import { LANGS, chooseLang, currentLang, text, type TextKey } from "./arenaText";
import { mountNavArrows } from "../../lib/nav-arrows";
import { createPreferences, type Quality, type Theme } from "./preferences";

const BASE = import.meta.env.BASE_URL;
const PAGE_SIZE = 5;
const IMAGE_SECONDS = 5;

type MountClipsOptions = {
  /** Opens the existing upload composer. */
  onOpenComposer: () => void;
};

export type ClipsController = {
  destroy: () => void;
  pause: () => void;
  resume: () => void;
};

type Details = Engagement & { favorited?: boolean };
type Item = { clip: FeedClip; slide: HTMLElement; details?: Details; following?: boolean; viewed?: boolean };
type Video = HTMLVideoElement & { clipId?: number; unlocked?: boolean };
type Sheet = { card: HTMLElement; close: () => void };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", content = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

const isImage = (clip: FeedClip) => clip.media_type === "image" || Boolean(clip.content_type?.startsWith("image/"));
const thumbUrl = (clip: FeedClip) => (clip.thumb ? `${BASE.replace(/\/$/, "")}${clip.thumb}` : "");
const clipLink = (clip: FeedClip) => `${location.origin}${BASE}${clip.code ? `clip/${clip.code}` : `clips/${clip.id}`}`;
const profilePath = (username: string) => `${BASE}u/${encodeURIComponent(username)}`;
const count = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)} k` : String(n));

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`${BASE}api${path}`, {
    method, credentials: "include", cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || String(response.status));
  return data;
}

export function mountClips(root: HTMLElement, options: MountClipsOptions): ClipsController {
  const { id: langId, lang } = currentLang();
  const t = (key: TextKey) => text(key, lang);
  const identityPromise = resolveIdentity();
  let identity: Identity = { status: "unknown" };
  const signedIn = () => identity.status === "authenticated";
  const login = () => window.location.assign(`${BASE}login?next=${encodeURIComponent("/clips")}`);

  const items: Item[] = [];
  let active = -1;
  let nextBefore: number | null = null;
  let hasMore = true;
  let pagePromise: Promise<void> | null = null;
  let query = new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
  let userPaused = false;
  let suspended = false;
  let destroyed = false;
  let sheet: Sheet | null = null;
  let scrollTarget: number | null = null;
  let scrollTimer = 0;
  let imageTimer = 0;
  let toastTimer = 0;
  const videos: Video[] = [];
  const restoredBy = new WeakSet<Event>();

  // ── Shell ────────────────────────────────────────────────────────────────
  const style = el("style");
  style.textContent = arenaCss;
  document.head.append(style);
  document.body.classList.add("ac-on");

  const shell = el("div", "ac");
  shell.dir = "ltr";
  shell.dataset.testid = "clips-shell";
  const feed = el("div", "ac-feed");
  feed.dataset.testid = "clips-track";
  const bigPlay = el("button", "ac-bigplay");
  bigPlay.type = "button";
  bigPlay.innerHTML = icon("play");
  bigPlay.setAttribute("aria-label", "Play");
  bigPlay.dataset.testid = "clips-bigplay";
  bigPlay.hidden = true;
  const chrome = el("div", "ac-chrome");
  const nav = el("nav", "ac-nav");
  shell.append(feed, chrome, bigPlay, nav);

  function button(className: string, name: IconName, label: string, onClick: (event: MouseEvent) => void, testid: string) {
    const node = el("button", className);
    node.type = "button";
    node.innerHTML = icon(name);
    node.setAttribute("aria-label", label);
    node.title = label;
    node.dataset.testid = testid;
    node.addEventListener("click", onClick);
    return node;
  }

  // Top row: ‹ home GDNA-Arena language ›. The arrows are placed in a layer of
  // their own (below) so that no sheet, composer or video can ever cover them.
  const top = el("div", "ac-top");
  const title = el("a", "ac-title", "GDNA-Arena");
  title.href = BASE;
  title.dataset.testid = "clips-title";
  const arrowSlot = () => el("span", "ac-slot");
  top.append(
    arrowSlot(),
    button("ac-dot", "home", t("home"), () => window.location.assign(BASE), "clips-home"),
    title,
    button("ac-dot ac-amber", "lang", t("language"), () => openLanguage(), "clips-language"),
    arrowSlot(),
  );

  const left = el("div", "ac-left");
  const favorite = button("ac-dot ac-fav", "star", t("favorite"), () => void toggleFavorite(), "clips-favorite");
  const message = button("ac-dot", "send", t("send"), () => void messageCreator(), "clips-message");
  left.append(
    button("ac-dot", "settings", t("settings"), () => openSettings(), "clips-settings"),
    button("ac-dot", "type", t("caption"), () => openCaption(), "clips-caption-open"),
    favorite,
    button("ac-dot", "card", t("card"), () => void openCard(), "clips-card"),
    message,
    button("ac-dot ac-gold", "sparkles", t("assistant"), () => void openAssistant(), "clips-assistant"),
  );

  const topRight = el("div", "ac-topright");
  topRight.append(
    button("ac-dot", "ret", t("back"), () => goBack(), "clips-return"),
    button("ac-dot ac-amber", "plus", t("create"), () => { pauseMedia(); options.onOpenComposer(); }, "clips-create"),
  );

  const prefs = createPreferences(name => {
    if (name === "sound") applySound();
    else if (name === "theme") applyTheme();
    else applyQuality();
  });
  const soundButton = button("ac-dot ac-sound", "soundOn", t("sound"), event => {
    // A tap which just restored a browser-blocked sound must not also switch it off.
    if (restoredBy.has(event)) return;
    prefs.set("sound", !prefs.sound);
  }, "clips-sound");

  const rail = el("div", "ac-rail");
  const act = (className: string, name: IconName, label: string, onClick: () => void, testid: string) => {
    const node = button(`ac-act ${className}`, name, label, onClick, testid);
    const n = el("span", "", "0");
    node.append(n);
    return { node, n };
  };
  const like = act("ac-like", "heart", t("like"), () => void toggle("like"), "clips-like");
  const comment = act("", "comment", t("comments"), () => void openComments(), "clips-comment");
  const share = act("", "share", t("share"), () => openShare(), "clips-share");
  const save = act("ac-save", "bookmark", t("save"), () => void toggle("save"), "clips-save");
  const more = button("ac-act", "more", t("more"), () => openMore(), "clips-more");

  const caption = el("p", "ac-caption");
  caption.dir = "auto";
  const creator = el("div", "ac-creator");
  const who = el("a", "ac-creator-link");
  who.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0";
  who.dataset.testid = "clips-creator";
  const avatar = el("span", "ac-avatar");
  const names = el("span", "ac-who");
  const name = el("span", "ac-name");
  const handle = el("span", "ac-handle");
  names.append(name, handle);
  who.append(avatar, names);
  const followButton = el("button", "ac-follow");
  followButton.type = "button";
  followButton.dataset.testid = "clips-follow";
  followButton.addEventListener("click", () => void toggleFollow());
  creator.append(who, followButton);
  const trash = button("ac-dot ac-trash", "trash", t("del"), () => confirmDelete(), "clips-delete");
  rail.append(like.node, comment.node, share.node, save.node, more);

  const mini = el("div", "ac-mini");
  const links: Array<[TextKey, string]> = [
    ["calls", "messages-calls?tab=calls"], ["messages", "messages"], ["shop", "shop"], ["services", "services"],
  ];
  for (const [key, path] of links) {
    const a = el("a", "", t(key));
    a.href = `${BASE}${path}`;
    a.dataset.testid = `clips-mini-${key}`;
    mini.append(a);
  }
  const views = el("div", "ac-views");
  views.dataset.testid = "clips-views";
  chrome.append(top, left, topRight, soundButton, rail, caption, creator, trash, mini, views);

  const tab = (name_: IconName, key: TextKey, testid: string, target: string | (() => void), current = false) => {
    const node = typeof target === "string" ? el("a") : el("button");
    if (typeof target === "string") (node as HTMLAnchorElement).href = `${BASE}${target}`;
    else { (node as HTMLButtonElement).type = "button"; node.addEventListener("click", target); }
    node.innerHTML = icon(name_);
    node.append(el("span", "", t(key)));
    node.dataset.testid = testid;
    if (current) node.setAttribute("aria-current", "page");
    nav.append(node);
    return node;
  };
  tab("home", "home", "clips-tab-home", "");
  tab("search", "search", "clips-tab-search", () => toggleSearch(true));
  tab("clips", "clips", "clips-tab-clips", () => { closeSheet(); toggleSearch(false); goTo(0, "auto"); }, true);
  const messagesTab = tab("mail", "messages", "clips-tab-messages", "messages");
  tab("user", "profile", "clips-tab-profile", "u/me");

  mountNavArrows(); // ‹ › — same pair as every other screen

  const state = el("div", "ac-state");
  state.hidden = true;
  shell.append(state);
  root.replaceChildren(shell);
  applyTheme();

  function applyTheme() {
    shell.classList.toggle("ac-light", prefs.theme === "light");
    document.body.dataset.clipsTheme = prefs.theme;
  }

  // "360" asks for the lower copy; the server answers with the original until that copy exists.
  const sourceFor = (clip: FeedClip) => prefs.quality === "360" && clip.media_type !== "audio"
    ? `${clip.video_url}${clip.video_url.includes("?") ? "&" : "?"}q=360`
    : clip.video_url;

  /** Same clips, same moment, other quality. */
  function applyQuality() {
    for (const v of videos) {
      const item = items.find(i => i.clip.id === v.clipId);
      if (!item) continue;
      const src = sourceFor(item.clip);
      if (v.getAttribute("src") === src) continue;
      const at = v === current() ? v.currentTime : 0;
      v.src = src;
      v.load?.();
      if (at) v.addEventListener("loadedmetadata", () => { v.currentTime = at; }, { once: true });
      if (v === current()) play(v);
    }
  }

  // ── Playback ─────────────────────────────────────────────────────────────
  const activeItem = () => items[active];
  const videoFor = (item: Item | undefined) => videos.find(v => item && v.clipId === item.clip.id);
  const current = () => videoFor(activeItem());

  function makeVideo(): Video {
    const v = el("video") as Video;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("webkit-playsinline", "true");
    v.preload = "auto";
    v.muted = true;
    // index.html retries failed media by calling play(); this feed handles its own errors.
    v.dataset.acRetried = "1";
    v.addEventListener("click", event => {
      if (restoredBy.has(event) || v !== current()) return;
      togglePause();
    });
    v.addEventListener("volumechange", () => paintSound());
    v.addEventListener("playing", () => { if (v === current()) { bigPlay.hidden = true; paintSound(); } });
    v.addEventListener("timeupdate", () => { if (v === current() && (v.currentTime >= 2)) countView(); });
    v.addEventListener("ended", () => { if (v === current()) { countView(); advance(); } });
    v.addEventListener("error", () => {
      if (v !== current() || !v.getAttribute("src")) return;
      toast(t("playError"));
      const at = active;
      window.setTimeout(() => { if (!destroyed && active === at) advance(); }, 1500);
    });
    return v;
  }

  const SPEEDS = [1, 1.25, 1.5, 2, 0.5, 0.75];
  let speed = 1;

  function play(v: Video) {
    if (suspended || document.hidden || userPaused) return;
    v.muted = !prefs.sound;
    v.playbackRate = speed;
    const started = v.play();
    started?.catch((error: DOMException) => {
      // Only a browser autoplay block mutes; the saved preference is left alone.
      if (error?.name !== "NotAllowedError" || v !== current() || v.muted) return;
      v.muted = true;
      void v.play()?.catch(() => {});
    });
    paintSound();
  }

  function paintSound() {
    const v = current();
    const audible = v ? !v.muted : prefs.sound;
    soundButton.innerHTML = icon(audible ? "soundOn" : "soundOff");
    soundButton.setAttribute("aria-pressed", String(audible));
    soundButton.setAttribute("aria-label", t(audible ? "soundOn" : "soundOff"));
    soundButton.classList.toggle("ac-blocked", prefs.sound && !audible);
  }

  function applySound() {
    const v = current();
    if (v) {
      v.muted = !prefs.sound;
      if (!userPaused && v.paused) play(v);
    }
    paintSound();
  }

  /** Any first tap: give a browser-muted clip its sound back, and unlock the other players. */
  function onAnyTap(event: Event) {
    for (const v of videos) {
      if (v.unlocked) continue;
      v.unlocked = true;
      if (v !== current() && v.getAttribute("src")) {
        void v.play()?.catch(() => {});
        v.pause();
      }
    }
    const v = current();
    if (!v || !prefs.sound || !v.muted) return;
    v.muted = false;
    restoredBy.add(event);
    if (!userPaused && v.paused) play(v);
    paintSound();
  }
  document.addEventListener("click", onAnyTap, true);

  function togglePause() {
    const v = current();
    if (!v) return;
    if (userPaused || v.paused) {
      userPaused = false;
      bigPlay.hidden = true;
      play(v);
    } else {
      userPaused = true;
      v.pause();
      bigPlay.hidden = false;
    }
  }
  bigPlay.addEventListener("click", event => {
    event.stopPropagation();
    togglePause();
  });

  function pauseMedia() {
    suspended = true;
    window.clearTimeout(imageTimer);
    videos.forEach(v => v.pause());
  }
  function resumeMedia() {
    suspended = false;
    const v = current();
    if (v) play(v);
    else armImage();
  }

  function armImage() {
    window.clearTimeout(imageTimer);
    const item = activeItem();
    if (!item || !isImage(item.clip) || suspended || document.hidden) return;
    imageTimer = window.setTimeout(() => { countView(); advance(); }, IMAGE_SECONDS * 1000);
  }

  function countView() {
    const item = activeItem();
    if (!item || item.viewed) return;
    item.viewed = true;
    void api<{ views: number }>(`/clips/${item.clip.id}/view`, "POST").then(r => {
      item.clip.views = r.views;
      if (item === activeItem()) paint();
    }).catch(() => { item.viewed = false; });
  }

  /** End of a clip: always on to the next one; after the last, round to the first. */
  function advance() {
    const at = active;
    const replay = () => {
      const v = current();
      if (v) { v.currentTime = 0; play(v); } else armImage();
    };
    // While the viewer is typing in a sheet the screen does not move under them.
    if (sheet) return replay();
    if (at + 1 < items.length) return goTo(at + 1, "smooth");
    void loadPage().then(() => {
      if (destroyed || active !== at || sheet) return;
      if (at + 1 < items.length) goTo(at + 1, "smooth");
      else if (items.length > 1) goTo(0, "auto");
      else replay();
    });
  }

  // Keep a player on the previous, current and next clips.
  function assign() {
    const wanted = [active, active + 1, active - 1]
      .map(i => items[i])
      .filter((item): item is Item => Boolean(item) && !isImage(item!.clip));
    for (const item of wanted) {
      if (videoFor(item)) continue;
      let v = videos.find(x => !wanted.some(w => w.clip.id === x.clipId));
      if (!v) { v = makeVideo(); videos.push(v); }
      v.pause();
      v.clipId = item.clip.id;
      v.poster = thumbUrl(item.clip);
      v.src = sourceFor(item.clip);
      v.load?.();
    }
    for (const item of wanted) {
      const v = videoFor(item)!;
      v.loop = false;
      if (v.parentElement !== item.slide) item.slide.append(v);
    }
  }

  function setActive(index: number) {
    if (index < 0 || index >= items.length || index === active) return;
    const previous = current();
    if (previous) {
      previous.pause();
      if (previous.currentTime) previous.currentTime = 0;
    }
    active = index;
    userPaused = false;
    bigPlay.hidden = true;
    assign();
    videos.forEach(v => { if (v !== current()) v.pause(); });
    paint();
    const v = current();
    if (v) play(v);
    armImage();
    void loadDetails(activeItem()!);
    if (index >= items.length - 3) void loadPage();
  }

  function goTo(index: number, behavior: ScrollBehavior) {
    const top_ = index * feed.clientHeight;
    scrollTarget = top_;
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => { scrollTarget = null; }, 900);
    setActive(index);
    if (feed.scrollTo) feed.scrollTo({ top: top_, behavior });
    else feed.scrollTop = top_;
  }

  feed.addEventListener("scroll", () => {
    if (!feed.clientHeight) return;
    if (scrollTarget !== null) {
      if (Math.abs(feed.scrollTop - scrollTarget) < 2) scrollTarget = null;
      return;
    }
    setActive(Math.round(feed.scrollTop / feed.clientHeight));
  }, { passive: true });
  const takeOver = () => { scrollTarget = null; };
  feed.addEventListener("touchstart", takeOver, { passive: true });
  feed.addEventListener("wheel", takeOver, { passive: true });
  const onResize = () => { if (active >= 0) feed.scrollTop = active * feed.clientHeight; };
  window.addEventListener("resize", onResize);

  const onVisibility = () => {
    if (document.hidden) {
      window.clearTimeout(imageTimer);
      videos.forEach(v => v.pause());
    } else if (!suspended) resumeMedia();
  };
  document.addEventListener("visibilitychange", onVisibility);

  // ── Feed ─────────────────────────────────────────────────────────────────
  function addClip(clip: FeedClip) {
    const slide = el("section", "ac-slide");
    slide.style.cssText = "display:block;padding:0;margin:0;border:0";
    slide.dataset.testid = "clips-slide";
    slide.dataset.clipId = String(clip.id);
    if (clip.thumb) {
      const img = el("img");
      img.alt = "";
      img.loading = "lazy";
      img.src = thumbUrl(clip);
      slide.append(img);
    } else if (isImage(clip)) {
      const img = el("img");
      img.alt = "";
      img.src = clip.video_url;
      slide.append(img);
    }
    items.push({ clip, slide });
    feed.append(slide);
  }

  function showState(message_: string, action?: { label: string; run: () => void }) {
    state.replaceChildren(el("p", "", message_));
    if (action) {
      const b = el("button", "ac-btn", action.label);
      b.type = "button";
      b.addEventListener("click", action.run);
      state.append(b);
    }
    state.hidden = false;
    chrome.hidden = true;
  }

  function loadPage(): Promise<void> {
    if (pagePromise) return pagePromise;
    if (!hasMore) return Promise.resolve();
    pagePromise = (async () => {
      try {
        const page = await fetchFeed({ before: nextBefore, limit: PAGE_SIZE, q: query });
        if (destroyed) return;
        nextBefore = page.nextBefore;
        hasMore = page.hasMore && page.nextBefore !== null;
        page.clips.filter(clip => !items.some(i => i.clip.id === clip.id)).forEach(addClip);
        if (items.length) {
          state.hidden = true;
          chrome.hidden = false;
          if (active < 0) setActive(0);
          else assign();
        } else if (page.degraded) {
          hasMore = true;
          showState(t("failed"), { label: t("retry"), run: () => void loadPage() });
        } else {
          showState(t("empty"), { label: t("create"), run: options.onOpenComposer });
        }
      } catch (error) {
        console.error("Clips feed request failed", error);
        if (!destroyed && !items.length) showState(t("failed"), { label: t("retry"), run: () => void loadPage() });
      }
    })().finally(() => { pagePromise = null; });
    return pagePromise;
  }

  async function reload() {
    closeSheet();
    await pagePromise;
    window.clearTimeout(imageTimer);
    videos.forEach(v => { v.pause(); v.removeAttribute("src"); v.load?.(); v.remove(); v.clipId = undefined; });
    items.length = 0;
    feed.replaceChildren();
    feed.scrollTop = 0;
    active = -1;
    nextBefore = null;
    hasMore = true;
    showState(t("loading"));
    await loadPage();
  }

  // ── The controls for the visible clip ────────────────────────────────────
  async function loadDetails(item: Item) {
    await identityPromise;
    if (destroyed || item.details) return paint();
    try {
      item.details = (await fetchEngagement(item.clip.id)) as Details;
      if (signedIn() && !item.details.isOwner) item.following = await fetchFollowStatus(item.clip.author.username);
    } catch { /* the controls keep the feed's own numbers */ }
    if (item === activeItem()) paint();
  }

  const isOwn = (item: Item) =>
    identity.status === "authenticated" && identity.accountId === item.clip.author.id;
  // Mirrors DELETE /clips/:id: the author, or an admin.
  const canDelete = (item: Item) =>
    isOwn(item) || (identity.status === "authenticated" && identity.isAdmin);

  function paint() {
    const item = activeItem();
    if (!item) return;
    const { clip, details } = item;
    const own = isOwn(item);
    caption.textContent = clip.title || "";
    who.href = profilePath(clip.author.username);
    name.textContent = clip.author.displayName || clip.author.username;
    handle.textContent = `@${clip.author.username}`;
    if (avatar.dataset.user !== clip.author.username) {
      avatar.dataset.user = clip.author.username;
      avatar.textContent = clip.author.username.slice(0, 2).toUpperCase();
      if (clip.author.avatarUrl) {
        const img = el("img");
        img.alt = "";
        img.addEventListener("load", () => avatar.replaceChildren(img), { once: true });
        img.src = clip.author.avatarUrl;
      }
    }
    followButton.hidden = own;
    followButton.textContent = t(item.following ? "following" : "follow");
    followButton.setAttribute("aria-pressed", String(Boolean(item.following)));
    trash.hidden = !canDelete(item);
    message.setAttribute("aria-label", t(own ? "messages" : "send"));
    like.n.textContent = count(details?.likeCount ?? 0);
    like.node.setAttribute("aria-pressed", String(Boolean(details?.liked)));
    comment.n.textContent = count(details?.commentCount ?? 0);
    share.n.textContent = count(details?.shareCount ?? clip.shareCount ?? 0);
    save.n.textContent = count(details?.saveCount ?? clip.saveCount ?? 0);
    save.node.setAttribute("aria-pressed", String(details?.saved ?? Boolean(clip.saved)));
    favorite.setAttribute("aria-pressed", String(Boolean(details?.favorited)));
    views.textContent = `👁️ ${count(clip.views ?? 0)}`;
    views.setAttribute("aria-label", `${clip.views ?? 0} ${t("views")}`);
    paintSound();
  }

  // ── Actions ──────────────────────────────────────────────────────────────
  function toast(message_: string) {
    shell.querySelector(".ac-toast")?.remove();
    const node = el("div", "ac-toast", message_);
    node.setAttribute("role", "status");
    shell.append(node);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => node.remove(), 2600);
  }

  async function change(run: (item: Item) => Promise<void>) {
    const item = activeItem();
    if (!item) return;
    await identityPromise;
    if (identity.status === "anonymous") return login();
    try {
      await run(item);
      if (item === activeItem()) paint();
    } catch (error) {
      toast(error instanceof Error && error.message.length > 3 ? error.message : t("failed"));
    }
  }

  const toggle = (kind: "like" | "save") => change(async item => {
    const result = await api<Partial<Details>>(`/clips/${item.clip.id}/${kind}`, "POST");
    item.details = { ...(item.details as Details), ...result };
    if (kind === "save") { item.clip.saved = Boolean(result.saved); item.clip.saveCount = Number(result.saveCount); }
  });

  const toggleFavorite = () => change(async item => {
    const result = await api<{ favorited: boolean }>(`/clips/${item.clip.id}/favorite`, "POST");
    item.details = { ...(item.details as Details), favorited: result.favorited };
    toast(`${t("favorite")} ${result.favorited ? "★" : "☆"}`);
  });

  const toggleFollow = () => change(async item => {
    const username = item.clip.author.username;
    item.following = item.following ? await unfollow(username) : await follow(username);
    items.filter(i => i.clip.author.username === username).forEach(i => { i.following = item.following; });
  });

  async function messageCreator() {
    const item = activeItem();
    if (!item) return;
    await identityPromise;
    if (identity.status === "anonymous") return login();
    if (isOwn(item)) return window.location.assign(`${BASE}messages`);
    try {
      const { openUnifiedMessenger } = await import("../messenger/UnifiedMessenger");
      await openUnifiedMessenger({ peerId: item.clip.author.id });
    } catch (error) {
      toast(error instanceof Error ? error.message : t("failed"));
    }
  }

  async function openAssistant() {
    const item = activeItem();
    if (!item) return;
    await identityPromise;
    if (identity.status === "anonymous") return login();
    try {
      const { openClipCitizenPanel } = await import("./ClipCitizenPanel");
      openClipCitizenPanel({ mode: "assistant", clipId: item.clip.id, peerId: item.clip.author.id, peerUsername: item.clip.author.username });
    } catch {
      toast(t("failed"));
    }
  }

  function goBack() {
    if (closeBackLayer()) return;
    if (history.length > 1) history.back();
    else window.location.assign(BASE);
  }

  // ── Sheets ───────────────────────────────────────────────────────────────
  function closeSheet() { sheet?.close(); }

  function openSheet(heading: string): Sheet {
    closeSheet();
    const backdrop = el("div", "ac-backdrop");
    const card = el("div", "ac-sheet");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", heading);
    card.dir = lang === "ar" || lang === "ary" ? "rtl" : "ltr";
    const head = el("div", "ac-sheet-head");
    const x = el("button", "ac-dot", "✕");
    x.type = "button";
    x.setAttribute("aria-label", t("close"));
    x.dataset.testid = "clips-sheet-close";
    head.append(el("span", "", heading), x);
    card.append(head);
    backdrop.append(card);
    shell.append(backdrop);
    const made: Sheet = {
      card,
      close: () => { backdrop.remove(); if (sheet === made) sheet = null; },
    };
    x.addEventListener("click", made.close);
    backdrop.addEventListener("click", event => { if (event.target === backdrop) made.close(); });
    sheet = made;
    return made;
  }

  function row(card: HTMLElement, label: string, run: () => void, testid: string, extra = "") {
    const b = el("button", `ac-row ${extra}`.trim(), label);
    b.type = "button";
    b.dataset.testid = testid;
    b.addEventListener("click", run);
    card.append(b);
    return b;
  }
  function link(card: HTMLElement, label: string, path: string, testid: string) {
    const a = el("a", "ac-row", label);
    a.href = `${BASE}${path}`;
    a.dataset.testid = testid;
    card.append(a);
  }

  function openLanguage() {
    const { card } = openSheet(t("language"));
    for (const option of LANGS) {
      row(card, option.label, () => { chooseLang(option.id); window.location.reload(); }, `lang-${option.id}`)
        .setAttribute("aria-pressed", String(option.id === langId));
    }
  }

  // Tools act on the clip on screen. An owner tool stays listed, disabled, on other people's clips.
  function toolRows(card: HTMLElement) {
    const heading = (key: TextKey) => card.append(el("p", "ac-muted", t(key)));
    const item = activeItem();
    heading("tools");
    row(card, t("create"), () => { closeSheet(); pauseMedia(); options.onOpenComposer(); }, "tool-create");
    if (item) {
      const owned = (label: TextKey, allowed: boolean, run: () => void, testid: string, extra = "") => {
        const b = row(card, allowed ? t(label) : `${t(label)} · ${t("ownerOnly")}`, run, testid, extra);
        b.disabled = !allowed;
      };
      owned("del", canDelete(item), confirmDelete, "tool-delete", "ac-danger");
      owned("editTitle", isOwn(item), openCaption, "tool-edit");
      row(card, t("save"), () => { closeSheet(); void toggle("save"); }, "tool-save");
      row(card, t("share"), openShare, "tool-share");
      row(card, t("copy"), () => copy(item), "tool-copy");
      const speedRow = row(card, `${t("speed")}: ×${speed}`, () => {
        speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
        const v = current();
        if (v) v.playbackRate = speed;
        speedRow.textContent = `${t("speed")}: ×${speed}`;
      }, "tool-speed");
      if (typeof document.documentElement.requestFullscreen === "function") {
        row(card, t("fullscreen"), toggleFullscreen, "tool-fullscreen");
      }
      if (!isOwn(item)) row(card, t("report"), () => void openReport(), "tool-report", "ac-danger");
    }
    heading("settings");
  }

  function toggleFullscreen() {
    closeSheet();
    // The whole document goes full screen, so ‹ › stay over the video.
    const page = document.documentElement;
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void page.requestFullscreen().catch(() => {});
  }

  function openSettings() {
    const { card } = openSheet(t("settings"));
    toolRows(card);
    row(card, t("language"), openLanguage, "set-language");
    const soundRow = row(card, "", () => { prefs.set("sound", !prefs.sound); label(); }, "set-sound");
    const label = () => { soundRow.textContent = t(prefs.sound ? "soundOn" : "soundOff"); };
    label();
    row(card, `${t("quality")}: ${qualityName(prefs.quality)}`, () => void openQuality(), "set-quality");
    row(card, `${t("theme")}: ${t(prefs.theme)}`, openTheme, "set-theme");
    row(card, t("notifications"), () => void openNotifications(), "set-notifications");
    link(card, t("account"), "u/me", "set-account");
    link(card, t("friends"), "friends", "set-friends");
    link(card, t("games"), "games", "set-games");
    row(card, t("install"), () => void install(), "set-install");
    link(card, t("privacy"), "legal/privacy", "set-privacy");
    link(card, t("help"), "legal/terms", "set-help");
    const build = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    row(card, t("about"), () => toast(`GDNA-Arena${build ? ` · ${build.slice(0, 12)}` : ""}`), "set-about");
    if (signedIn()) {
      row(card, t("logout"), () => {
        void api("/auth/logout", "POST").then(() => window.location.reload()).catch(() => toast(t("failed")));
      }, "set-logout", "ac-danger");
    } else {
      row(card, t("login"), login, "set-login");
    }
  }

  const qualityName = (quality: Quality) => quality === "360" ? "360p" : t("original");

  /** Lists only the levels this clip really has. */
  async function openQuality() {
    const item = activeItem();
    if (!item) return;
    const made = openSheet(t("quality"));
    const note = (message_: string) => {
      const p = el("p", "ac-muted", message_);
      p.dataset.testid = "quality-note";
      made.card.append(p);
    };
    const choose = (quality: Quality, label: string) => {
      const b = row(made.card, label, () => { prefs.set("quality", quality); made.close(); toast(label); }, `quality-${quality}`);
      b.setAttribute("aria-pressed", String(prefs.quality === quality));
    };
    if (item.clip.media_type === "audio" || isImage(item.clip)) return note(t("noVideo"));
    let info: { source: number | null; state: "ready" | "single" | "preparing" };
    try { info = await api(`/clips/${item.clip.id}/qualities`); }
    catch { return note(t("failed")); }
    if (sheet !== made) return;
    const v = videoFor(item);
    const playing = v && v.videoWidth ? Math.min(v.videoWidth, v.videoHeight) : null;
    const source = info.source ?? (prefs.quality === "original" ? playing : null);
    const original = source ? `${t("original")} · ${source}p` : t("original");
    if (info.state === "ready") {
      choose("original", original);
      choose("360", "360p");
      return;
    }
    note(`${t(info.state === "single" ? "oneQuality" : "preparing")}${source ? ` (${source}p)` : ""}`);
    // The 360p preference applies to other clips too: keep a way back.
    if (prefs.quality === "360") choose("original", t("originalAll"));
  }

  function openTheme() {
    const { card, close } = openSheet(t("theme"));
    for (const theme of ["dark", "light"] as Theme[]) {
      row(card, t(theme), () => { prefs.set("theme", theme); close(); }, `theme-${theme}`)
        .setAttribute("aria-pressed", String(prefs.theme === theme));
    }
  }

  async function install() {
    toast(await requestSectionInstall("clips").catch(() => installText(getInstallLang(), "clipsButton")));
  }

  async function openNotifications() {
    await identityPromise;
    if (identity.status === "anonymous") return login();
    const { card } = openSheet(t("notifications"));
    const list = el("div");
    list.style.cssText = "display:flex;flex-direction:column;gap:8px";
    card.append(list);
    try {
      const { notifications } = await fetchNotifications();
      if (!notifications.length) return void list.append(el("p", "ac-muted", t("noNotifications")));
      for (const n of notifications) {
        row(list, [n.title, n.body].filter(Boolean).join(" — "), () => {
          void markNotificationRead(n.id).catch(() => {}).then(() => {
            if (n.linkPath) window.location.assign(`${BASE.replace(/\/$/, "")}${n.linkPath}`);
          });
        }, `notification-${n.id}`);
      }
      void markAllNotificationsRead().catch(() => {});
    } catch {
      list.append(el("p", "ac-muted", t("failed")));
    }
  }

  function openCaption() {
    const item = activeItem();
    if (!item) return;
    const made = openSheet(t("caption"));
    const body = el("p", "", item.clip.title || "—");
    body.dir = "auto";
    made.card.append(body);
    if (!isOwn(item)) return;
    const form = el("form", "ac-form");
    form.style.cssText = "display:flex;padding:0;margin:0;border:0;background:none";
    const input = el("input");
    input.value = item.clip.title;
    input.maxLength = 120;
    input.setAttribute("aria-label", t("editTitle"));
    const send = el("button", "ac-btn", t("save"));
    send.type = "submit";
    form.append(input, send);
    form.addEventListener("submit", event => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) return;
      void api(`/clips/${item.clip.id}`, "PATCH", { title: value }).then(() => {
        item.clip.title = value;
        paint();
        made.close();
        toast(t("ok"));
      }).catch(() => toast(t("failed")));
    });
    made.card.append(form);
  }

  async function openCard() {
    const item = activeItem();
    if (!item) return;
    const username = item.clip.author.username;
    const { card } = openSheet(t("card"));
    card.append(el("b", "", `@${username}`));
    const facts = el("p", "ac-muted", t("loading"));
    card.append(facts);
    link(card, t("viewProfile"), `u/${encodeURIComponent(username)}`, "card-profile");
    try {
      const { citizen } = await api<{ citizen: Record<string, unknown> }>(`/citizens/${encodeURIComponent(username)}`);
      facts.textContent = [
        ["XP", citizen.xp],
        [t("followers"), citizen.followerCount],
        [t("followingCount"), citizen.followingCount],
      ].filter(([, value]) => value !== undefined).map(([label, value]) => `${label}: ${value}`).join(" · ");
    } catch {
      facts.textContent = t("failed");
    }
  }

  async function openComments() {
    const item = activeItem();
    if (!item) return;
    const { card } = openSheet(t("comments"));
    const list = el("div");
    list.style.cssText = "display:flex;flex-direction:column;gap:8px";
    const form = el("form", "ac-form");
    form.style.cssText = "display:flex;padding:0;margin:0;border:0;background:none";
    const input = el("input");
    input.maxLength = 500;
    input.placeholder = t("addComment");
    input.setAttribute("aria-label", t("addComment"));
    input.dataset.testid = "comment-input";
    const send = el("button", "ac-btn", t("send2"));
    send.type = "submit";
    send.dataset.testid = "comment-send";
    form.append(input, send);
    card.append(list, form);
    type Comment = { username: string; content: string };
    const add = (c: Comment) => {
      const node = el("div", "ac-comment");
      const body = el("span", "", c.content);
      body.dir = "auto";
      node.append(el("b", "", `@${c.username}`), body);
      list.append(node);
    };
    form.addEventListener("submit", event => {
      event.preventDefault();
      const content = input.value.trim();
      if (!content) return;
      if (identity.status === "anonymous") return login();
      send.disabled = true;
      void api<{ comment: Comment }>(`/clips/${item.clip.id}/comments`, "POST", { content }).then(({ comment: made }) => {
        list.querySelector(".ac-muted")?.remove();
        add(made);
        input.value = "";
        if (item.details) item.details.commentCount++;
        paint();
      }).catch(error => toast(error instanceof Error ? error.message : t("failed")))
        .finally(() => { send.disabled = false; });
    });
    try {
      const { comments } = await api<{ comments: Comment[] }>(`/clips/${item.clip.id}/comments`);
      if (!comments.length) list.append(el("p", "ac-muted", t("noComments")));
      comments.forEach(add);
    } catch {
      list.append(el("p", "ac-muted", t("failed")));
    }
  }

  function recordShare(item: Item) {
    if (!signedIn()) return;
    void api<{ shareCount: number }>(`/clips/${item.clip.id}/share`, "POST").then(({ shareCount }) => {
      item.clip.shareCount = shareCount;
      if (item.details) item.details.shareCount = shareCount;
      paint();
    }).catch(() => {});
  }

  function copy(item: Item) {
    const url = clipLink(item.clip);
    const copied = navigator.clipboard?.writeText(url) ?? Promise.reject(new Error("no clipboard"));
    void copied.then(() => { toast(t("copied")); recordShare(item); }, () => toast(url));
  }

  function openShare() {
    const item = activeItem();
    if (!item) return;
    const { card } = openSheet(t("share"));
    const url = clipLink(item.clip);
    row(card, t("copy"), () => copy(item), "share-copy");
    if (typeof navigator.share === "function") {
      row(card, t("native"), () => {
        void navigator.share({ title: item.clip.title, url }).then(() => recordShare(item), () => {});
      }, "share-native");
    }
    // Export: the video file itself, for apps and platforms that take a file rather than a link.
    if (item.clip.media_type !== "audio" && !isImage(item.clip)) {
      const videoFile = async () => {
        toast(t("loading"));
        const response = await fetch(sourceFor(item.clip));
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        const type = blob.type || "video/mp4";
        return new File([blob], `gdna-arena-${item.clip.id}.${type.includes("webm") ? "webm" : type.includes("quicktime") ? "mov" : "mp4"}`, { type });
      };
      if (typeof navigator.canShare === "function") {
        row(card, t("sendVideo"), () => {
          void videoFile().then(file => navigator.share({ files: [file] })).then(() => recordShare(item))
            .catch((error: Error) => { if (error.name !== "AbortError") toast(t("failed")); });
        }, "share-file");
      }
      row(card, t("download"), () => {
        void videoFile().then(file => {
          const a = el("a");
          a.href = URL.createObjectURL(file);
          a.download = file.name;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
          recordShare(item);
        }).catch(() => toast(t("failed")));
      }, "share-download");
    }
    const grid = el("div", "ac-shares");
    const network = (id: string, name: string, href: string, copyFirst = false) => {
      const a = el("a", "ac-row", name);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.dataset.testid = `share-${id}`;
      // copy() records the share itself.
      a.addEventListener("click", () => copyFirst ? copy(item) : recordShare(item));
      grid.append(a);
      return a;
    };
    const u = encodeURIComponent(url);
    const title = encodeURIComponent(item.clip.title);
    const both = encodeURIComponent(`${item.clip.title} ${url}`);
    // C&M, shared with Arena-Clips: same tab, no second sign-in.
    // A video goes along as the file itself, so it plays inside the chat.
    const file = item.clip.media_type !== "audio" && !isImage(item.clip) ? `\n${new URL(item.clip.video_url, location.origin).href}` : "";
    network("arena-clips", "Arena-Clips", `/messages?text=${both}${encodeURIComponent(file)}`).target = "_self";
    network("whatsapp", "WhatsApp", `https://wa.me/?text=${both}`);
    network("facebook", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`);
    network("messenger", "Messenger", `fb-messenger://share?link=${u}`);
    network("telegram", "Telegram", `https://t.me/share/url?url=${u}&text=${title}`);
    network("x", "X (Twitter)", `https://twitter.com/intent/tweet?url=${u}&text=${title}`);
    network("threads", "Threads", `https://www.threads.net/intent/post?text=${both}`);
    network("snapchat", "Snapchat", `https://www.snapchat.com/scan?attachmentUrl=${u}`);
    network("linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`);
    network("reddit", "Reddit", `https://www.reddit.com/submit?url=${u}&title=${title}`);
    network("pinterest", "Pinterest", `https://pinterest.com/pin/create/button/?url=${u}&description=${title}`);
    network("viber", "Viber", `viber://forward?text=${both}`);
    network("line", "LINE", `https://social-plugins.line.me/lineit/share?url=${u}`);
    network("vk", "VK", `https://vk.com/share.php?url=${u}&title=${title}`);
    network("weibo", "Weibo", `https://service.weibo.com/share/share.php?url=${u}&title=${title}`);
    network("email", "Email", `mailto:?subject=${title}&body=${both}`);
    network("sms", "SMS", `sms:?&body=${both}`);
    // These take no link from a web page: copy it, then open them to paste.
    network("instagram", "Instagram", "https://www.instagram.com/", true);
    network("tiktok", "TikTok", "https://www.tiktok.com/", true);
    card.append(grid, el("p", "ac-muted", t("pasteHint")));
  }

  function openMore() {
    const item = activeItem();
    if (!item) return;
    const { card } = openSheet(t("more"));
    // iPhone Safari cannot put a page full screen: no button that would do nothing.
    if (typeof document.documentElement.requestFullscreen === "function") {
      row(card, t("fullscreen"), toggleFullscreen, "more-fullscreen");
    }
    row(card, t("install"), () => void install(), "more-install");
    if (isOwn(item)) {
      row(card, t("editTitle"), openCaption, "more-edit");
      row(card, t("del"), confirmDelete, "more-delete", "ac-danger");
    } else {
      if (canDelete(item)) row(card, t("del"), confirmDelete, "more-delete", "ac-danger");
      row(card, t("report"), () => void openReport(), "more-report", "ac-danger");
    }
  }

  async function openReport() {
    const item = activeItem();
    if (!item) return;
    await identityPromise;
    if (identity.status === "anonymous") return login();
    const made = openSheet(t("report"));
    const form = el("form", "ac-form");
    form.style.cssText = "display:flex;padding:0;margin:0;border:0;background:none";
    const input = el("input");
    input.required = true;
    input.maxLength = 500;
    input.placeholder = t("reportWhy");
    input.setAttribute("aria-label", t("reportWhy"));
    input.dataset.testid = "report-reason";
    const send = el("button", "ac-btn", t("send2"));
    send.type = "submit";
    send.dataset.testid = "report-send";
    form.append(input, send);
    made.card.append(form);
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!input.value.trim()) return;
      void api("/rights/report", "POST", { contentType: "clip", contentId: item.clip.id, reason: input.value.trim() })
        .then(() => { made.close(); toast(t("reported")); })
        .catch(error => toast(error instanceof Error ? error.message : t("failed")));
    });
  }

  function confirmDelete() {
    const item = activeItem();
    if (!item || !canDelete(item)) return;
    const made = openSheet(t("del"));
    made.card.append(el("p", "", t("confirmDel")));
    row(made.card, t("del"), () => {
      void deleteClip(item.clip.id).then(() => { made.close(); remove(item); }, () => toast(t("failed")));
    }, "delete-confirm", "ac-danger");
    row(made.card, t("cancel"), made.close, "delete-cancel");
  }

  function remove(item: Item) {
    const at = items.indexOf(item);
    if (at < 0) return;
    const v = videoFor(item);
    if (v) { v.pause(); v.removeAttribute("src"); v.load?.(); v.remove(); v.clipId = undefined; }
    item.slide.remove();
    items.splice(at, 1);
    active = -1;
    if (items.length) goTo(Math.min(at, items.length - 1), "auto");
    else void loadPage().then(() => { if (!items.length) showState(t("empty"), { label: t("create"), run: options.onOpenComposer }); });
  }

  // The existing search bar (title, code, matricule, A–D) opens from the Search tab.
  const searchBar = () => document.querySelector<HTMLElement>(".cs-bar");
  function toggleSearch(open: boolean) {
    const bar = searchBar();
    if (!bar) return;
    if (open) {
      closeSheet();
      if (!bar.querySelector(".ac-search-close")) {
        const x = el("button", "cs-chip ac-search-close", `✕ ${t("close")}`);
        x.type = "button";
        x.style.cssText = "justify-self:start;margin-block-start:40px";
        x.addEventListener("click", () => toggleSearch(false));
        bar.append(x);
      }
    }
    bar.classList.toggle("ac-show", open);
    if (open) bar.querySelector("input")?.focus();
  }

  const removeLayer = registerNavigationLayer({
    priority: 10,
    active: () => Boolean(sheet) || Boolean(searchBar()?.classList.contains("ac-show")),
    back: () => {
      if (sheet) return void closeSheet();
      toggleSearch(false);
      return () => toggleSearch(true);
    },
  });

  // ── Start ────────────────────────────────────────────────────────────────
  showState(t("loading"));
  void identityPromise.then(resolved => {
    if (destroyed) return;
    identity = resolved;
    paint();
    if (resolved.status !== "authenticated") return;
    void prefs.syncAccount();
    void api<{ count: number }>("/messages/unread-count").then(({ count: unread }) => {
      if (unread > 0) messagesTab.append(el("span", "ac-badge", unread > 99 ? "99+" : String(unread)));
    }).catch(() => {});
  });
  void loadPage();
  if (new URLSearchParams(window.location.search).get("search") === "1") queueMicrotask(() => toggleSearch(true));
  document.body.dataset.clipReady = "true";

  return {
    pause: pauseMedia,
    resume: resumeMedia,
    destroy() {
      destroyed = true;
      removeLayer();
      window.clearTimeout(imageTimer);
      window.clearTimeout(scrollTimer);
      window.clearTimeout(toastTimer);
      document.removeEventListener("click", onAnyTap, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      videos.forEach(v => { v.pause(); v.removeAttribute("src"); });
      document.body.classList.remove("ac-on");
      style.remove();
      shell.remove();
    },
  };
}
