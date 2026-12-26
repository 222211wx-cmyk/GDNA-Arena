import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountClips, type ClipsController } from "./clipsFeed";

let controller: ClipsController | undefined;
let paused: WeakMap<HTMLMediaElement, boolean>;
let blockSound: boolean;
let calls: Array<{ url: string; method: string; body?: string }>;
let account: { id: number; sound: boolean | null; isAdmin?: boolean } | null;

const clip = (id: number) => ({
  id, user_id: 7, title: `Clip ${id}`, video_url: `/api/clips/stream/${id}`, thumb: null,
  media_type: "video", views: 3, saveCount: 0, shareCount: 0, saved: false,
  author: { id: 7, username: "maker", avatarUrl: null },
});

beforeEach(() => {
  paused = new WeakMap();
  blockSound = false;
  calls = [];
  account = null;
  localStorage.clear();
  localStorage.setItem("gdna_lang", "fr");
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockImplementation(function (this: HTMLMediaElement) {
    return paused.get(this) ?? true;
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    if (blockSound && !this.muted) return Promise.reject(new DOMException("blocked", "NotAllowedError"));
    paused.set(this, false);
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLMediaElement) {
    paused.set(this, true);
  });
  document.body.innerHTML = '<div id="root"></div>';
  window.history.replaceState(null, "", "/clips");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
    if (url.includes("/auth/me")) {
      return account ? Response.json({ id: account.id, username: "viewer", isAdmin: account.isAdmin }) : Response.json({}, { status: 401 });
    }
    if (url.includes("/clips/feed")) return Response.json({ clips: [clip(3), clip(2), clip(1)], hasMore: false, nextBefore: null });
    if (url.includes("/clips/preferences")) return Response.json({ sound: account?.sound ?? null });
    return Response.json({ engagement: { likeCount: 4, commentCount: 0, saveCount: 0, shareCount: 0 }, views: 4 });
  }));
});

afterEach(() => {
  controller?.destroy();
  controller = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const q = <T extends HTMLElement = HTMLElement>(testid: string) => document.querySelector<T>(`[data-testid="${testid}"]`)!;
const video = (id: number) => document.querySelector<HTMLVideoElement>(`[data-clip-id="${id}"] video`)!;
async function mount() {
  controller = mountClips(document.getElementById("root")!, { onOpenComposer: vi.fn() });
  await vi.waitFor(() => expect(video(3)).toBeTruthy());
}

describe("Clips autoplay feed", () => {
  it("plays the first clip with sound, without a tap, a big button or native controls", async () => {
    await mount();
    expect(video(3).paused).toBe(false);
    expect(video(3).muted).toBe(false);
    expect(video(3).controls).toBe(false);
    expect(q("clips-bigplay").hidden).toBe(true);
    expect(video(2).paused).toBe(true);
    expect(video(2).preload).toBe("auto");
  });

  it("advances when a clip ends and pauses the previous one, wrapping after the last", async () => {
    await mount();
    video(3).dispatchEvent(new Event("ended"));
    await vi.waitFor(() => expect(video(2).paused).toBe(false));
    expect(video(3).paused).toBe(true);
    video(2).dispatchEvent(new Event("ended"));
    await vi.waitFor(() => expect(video(1).paused).toBe(false));
    video(1).dispatchEvent(new Event("ended"));
    await vi.waitFor(() => expect(video(3)?.paused).toBe(false));
  });

  it("shows the big play icon only after the viewer pauses", async () => {
    await mount();
    video(3).click();
    expect(video(3).paused).toBe(true);
    expect(q("clips-bigplay").hidden).toBe(false);
    video(3).click();
    expect(video(3).paused).toBe(false);
    expect(q("clips-bigplay").hidden).toBe(true);
  });

  it("starts muted when the browser blocks sound and restores it on the first tap anywhere", async () => {
    blockSound = true;
    await mount();
    await vi.waitFor(() => expect(video(3).paused).toBe(false));
    expect(video(3).muted).toBe(true);
    expect(q("clips-sound").getAttribute("aria-pressed")).toBe("false");
    expect(localStorage.getItem("gdna_clips_sound")).toBeNull();
    blockSound = false;
    q("clips-sound").click();
    expect(video(3).muted).toBe(false);
    expect(q("clips-sound").getAttribute("aria-pressed")).toBe("true");
    expect(video(3).paused).toBe(false);
  });

  it("keeps sound off across clips and visits once switched off", async () => {
    await mount();
    q("clips-sound").click();
    expect(localStorage.getItem("gdna_clips_sound")).toBe("off");
    video(3).dispatchEvent(new Event("ended"));
    await vi.waitFor(() => expect(video(2).paused).toBe(false));
    expect(video(2).muted).toBe(true);
    controller!.destroy();
    document.body.innerHTML = '<div id="root"></div>';
    await mount();
    expect(video(3).muted).toBe(true);
  });

  it("takes the saved choice from the account and saves changes to it", async () => {
    account = { id: 5, sound: false };
    await mount();
    await vi.waitFor(() => expect(video(3).muted).toBe(true));
    expect(localStorage.getItem("gdna_clips_sound")).toBe("off");
    q("clips-sound").click();
    expect(calls.find(c => c.method === "PUT")).toMatchObject({ body: JSON.stringify({ sound: true }) });
  });

  it("offers follow on another citizen's clip and delete only on the viewer's own", async () => {
    account = { id: 7, sound: null };
    await mount();
    await vi.waitFor(() => expect(q("clips-delete").hidden).toBe(false));
    expect(q("clips-follow").hidden).toBe(true);
  });

  it("lets an admin delete another citizen's clip", async () => {
    account = { id: 99, sound: null, isAdmin: true };
    await mount();
    await vi.waitFor(() => expect(q("clips-delete").hidden).toBe(false));
    expect(q("clips-follow").hidden).toBe(false);
  });

  it("lists the clip tools in the gear, with delete locked on another citizen's clip", async () => {
    account = { id: 99, sound: null };
    await mount();
    q("clips-settings").click();
    expect((q("tool-delete") as HTMLButtonElement).disabled).toBe(true);
    expect(q("set-account")).toBeTruthy();
    q("tool-speed").click();
    expect(q("tool-speed").textContent).toContain("1.25");
  });

  it("shares to the social networks, and the ⋯ menu no longer repeats it", async () => {
    await mount();
    q("clips-share").click();
    for (const id of ["whatsapp", "facebook", "telegram", "x", "instagram", "tiktok"]) expect(q(`share-${id}`)).toBeTruthy();
    expect(q("share-download")).toBeTruthy();
    q("clips-more").click();
    expect(document.querySelector('[data-testid="more-share"]')).toBeNull();
    expect(q("more-install")).toBeTruthy();
  });

  it("switches the theme and keeps it on the next visit", async () => {
    await mount();
    q("clips-settings").click();
    q("set-theme").click();
    q("theme-light").click();
    expect(document.querySelector(".ac")!.classList.contains("ac-light")).toBe(true);
    controller!.destroy();
    document.body.innerHTML = '<div id="root"></div>';
    await mount();
    expect(document.querySelector(".ac")!.classList.contains("ac-light")).toBe(true);
  });

  it("asks for the 360p copy once the viewer chose it", async () => {
    localStorage.setItem("gdna_clips_quality", "360");
    await mount();
    expect(video(3).getAttribute("src")).toContain("q=360");
  });
});
