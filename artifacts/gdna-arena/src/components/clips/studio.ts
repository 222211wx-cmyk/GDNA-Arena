/**
 * Studio GDNA + TITAN. One clean screen: import, preview, publish. Metadata opens
 * when a video is picked, tools live in a bottom drawer. TITAN is the only
 * uploader: it runs in a hidden frame, receives the file and reports progress.
 */
import { LANGUAGES, studioText, type CopyKey } from "./studioCopy";
import { currentUploadOwner, uploadClip } from "./clipUpload";

const TITAN_ORIGIN = "https://titan.gdnaarena.app";
const VIDEO_NAME = /\.(mp4|m4v|mov|webm)$/i;
const FILTER_PREVIEW: Record<string, string> = {
  none: "none", bw: "grayscale(1)", sepia: "sepia(1)", vivid: "saturate(1.35) contrast(1.08)",
};

export function mountStudio(host: HTMLElement, options: { base: string; onClose: (published: boolean) => void }) {
  const { base } = options;
  const chips = (name: string, values: [string, string][]) =>
    `<div class="studio-row" data-choice="${name}">${values.map(([value, label]) =>
      `<button type="button" value="${value}" ${label.startsWith("@") ? `data-t="${label.slice(1)}">` : `>${label}`}</button>`).join("")}</div>`;
  const group = (title: CopyKey, body: string) => `<div class="studio-group"><h3 data-t="${title}"></h3>${body}</div>`;
  const soon = (key: CopyKey) => `<button type="button" disabled><span data-t="${key}"></span> · <span data-t="soon"></span></button>`;

  host.innerHTML = `<div class="pub-sheet studio" role="dialog" aria-modal="true" aria-label="Studio GDNA">
    <header class="studio-head">
      <button type="button" class="studio-back" data-act="close" data-t-label="back"><i aria-hidden="true"></i><span data-t="back"></span></button>
      <h2 dir="ltr">QAISYPRO • TITAN</h2>
      <button type="button" data-act="languages" data-t-label="languages">🌐</button>
      <button type="button" data-act="tools" data-t-label="tools">⚙️</button>
    </header>
    <button type="button" class="studio-title" data-act="meta" data-testid="studio-title" hidden>✎ <span dir="auto"></span></button>
    <div class="studio-stage">
      <div class="studio-drop">
        <button type="button" class="studio-import" data-act="import" data-t="importer"></button>
        <span data-t="drop"></span>
      </div>
      <div class="studio-frame" hidden><video controls playsinline preload="metadata"></video></div>
    </div>
    <p class="studio-status" data-testid="clip-status" role="status" aria-live="polite"></p>
    <button type="button" class="studio-publish" data-act="publish" disabled></button>
    <div class="studio-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden><i></i><span></span></div>

    <div class="studio-veil center" data-veil="meta" hidden>
      <div class="studio-panel">
        <input data-field="title" maxlength="120" data-t-hint="title" autocomplete="off">
        <textarea data-field="desc" rows="3" maxlength="400" data-t-hint="desc"></textarea>
        <input data-field="tags" maxlength="90" data-t-hint="tags" autocomplete="off">
        <button type="button" class="studio-publish" data-act="save" data-t="ok"></button>
      </div>
    </div>

    <div class="studio-veil" data-veil="tools" hidden>
      <div class="studio-panel">
        <header><h3 data-t="tools"></h3><button type="button" data-act="dismiss" data-t-label="close">✕</button></header>
        <div class="studio-row"><button type="button" data-act="import" data-t="importer"></button><button type="button" data-act="film" data-t="film"></button></div>
        <fieldset data-editing style="display:contents">
          ${group("trim", `<label><span data-t="start"></span> <output data-out="start"></output></label><input type="range" data-trim="start" min="0" step="0.1">
            <label><span data-t="end"></span> <output data-out="end"></output></label><input type="range" data-trim="end" min="0" step="0.1">
            <div class="studio-row">${soon("split")}</div>`)}
          ${group("templates", `<div class="studio-row">${soon("templates")}</div>`)}
          ${group("filters", chips("filter", [["none", "@none"], ["bw", "@bw"], ["sepia", "@sepia"], ["vivid", "@vivid"]]))}
          ${group("speed", chips("speed", [["0.5", "0.5×"], ["1", "1×"], ["1.5", "1.5×"], ["2", "2×"]]))}
          ${group("format", chips("aspect", [["original", "@original"], ["9:16", "9:16"], ["16:9", "16:9"]]))}
          ${group("audio", `<label><input type="checkbox" data-field="mute"><span data-t="mute"></span></label>
            <input data-field="music" maxlength="80" data-t-hint="music" autocomplete="off"><div class="studio-row">${soon("mixer")}</div>`)}
          ${group("quality", chips("quality", [["original", "@original"], ["480p", "480p"], ["720p", "720p"], ["1080p", "1080p"]]))}
          <label><input type="checkbox" data-field="comments" checked><span data-t="comments"></span></label>
        </fieldset>
        <div class="studio-row"><button type="button" data-act="download" data-t="download"></button><button type="button" data-act="share" data-t="share"></button><button type="button" data-act="new" data-t="newProject"></button></div>
      </div>
    </div>

    <div class="studio-veil" data-veil="languages" hidden>
      <div class="studio-panel">${LANGUAGES.map(({ code, label }) => `<button type="button" data-lang="${code}" dir="auto">${label}</button>`).join("")}</div>
    </div>

    <input type="file" data-testid="studio-file" accept="video/mp4,video/quicktime,video/webm,.m4v" hidden>
    <input type="file" data-camera accept="video/*" capture="environment" hidden>
    <iframe class="studio-engine" title="TITAN" tabindex="-1" aria-hidden="true"></iframe>
  </div>`;

  const find = <T extends HTMLElement = HTMLElement>(selector: string) => host.querySelector<T>(selector)!;
  const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...host.querySelectorAll<T>(selector)];
  const sheet = find(".studio");
  const video = find<HTMLVideoElement>("video");
  const frame = find<HTMLIFrameElement>("iframe");
  const picker = find<HTMLInputElement>('[data-testid="studio-file"]');
  const camera = find<HTMLInputElement>("[data-camera]");
  const statusLine = find(".studio-status");
  const publishButton = find<HTMLButtonElement>('[data-act="publish"]');
  const progress = find(".studio-progress");
  const titleBar = find<HTMLButtonElement>(".studio-title");
  const field = <T extends HTMLElement = HTMLInputElement>(name: string) => find<T>(`[data-field="${name}"]`);
  const titleField = field("title"), descField = field<HTMLTextAreaElement>("desc"), tagsField = field("tags");
  const musicField = field("music"), muteField = field("mute"), commentsField = field("comments");

  const store = {
    get: () => { try { return localStorage.getItem("gdnaStudioLang"); } catch { return null; } },
    set: (value: string) => { try { localStorage.setItem("gdnaStudioLang", value); } catch { /* private mode */ } },
  };
  let language = store.get() ?? "fr";
  let t = studioText(language);

  const fresh = () => ({ filter: "none", speed: "1", aspect: "original", quality: "original", start: 0, end: 0 });
  let choice = fresh();
  let file: File | null = null;
  let fileUrl = "";
  let engineReady = false;
  // idle → uploading (TITAN) → saving (our database) → published
  let phase: "idle" | "uploading" | "processing" | "saving" | "published" = "idle";
  let percent = 0;
  let failed = false;
  let request: { id: string; meta: Record<string, unknown> } | null = null;
  let uploaded: { uploadId: string; url: string; key: string } | null = null;
  let clip: { id?: number } | null = null;
  let publishedAny = false;
  let statusKey: CopyKey | "" = "";
  let statusExtra = "";

  const busy = () => phase === "uploading" || phase === "processing" || phase === "saving";

  function setStatus(key: CopyKey | "", extra = "", error = false) {
    statusKey = key; statusExtra = extra;
    statusLine.textContent = [key && t[key], extra].filter(Boolean).join(" · ");
    if (key === "login") {
      // A new tab, so the picked video stays here.
      const link = document.createElement("a");
      link.href = `${base}login`; link.target = "_blank"; link.rel = "noopener";
      link.textContent = t.login;
      statusLine.replaceChildren(link);
    }
    statusLine.dataset.error = String(error);
  }

  function render() {
    publishButton.hidden = busy();
    publishButton.disabled = !file || phase === "published";
    publishButton.textContent = phase === "published" ? (clip ? t.published : t.publish)
      : failed ? t.retry : clip ? t.newVersion : t.publish;
    progress.hidden = !busy();
    const shown = phase === "uploading" ? percent : 100;
    find(".studio-progress i").style.width = `${shown}%`;
    find(".studio-progress span").textContent =
      phase === "uploading" ? `${t.uploading} ${percent}%` : phase === "processing" ? t.processing : t.saving;
    progress.setAttribute("aria-valuenow", String(shown));
    find<HTMLFieldSetElement>("[data-editing]").disabled = busy();
    for (const button of all<HTMLButtonElement>('[data-act="import"],[data-act="film"],[data-act="new"]')) button.disabled = busy();
    find<HTMLButtonElement>('[data-act="download"]').disabled = !file;
    find<HTMLButtonElement>('[data-act="share"]').disabled = !clip?.id;
    for (const row of all("[data-choice]")) {
      for (const button of row.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button.value === choice[row.dataset.choice as "filter"]));
      }
    }
    for (const side of ["start", "end"] as const) find(`[data-out="${side}"]`).textContent = `${choice[side].toFixed(1)} s`;
    video.style.filter = FILTER_PREVIEW[choice.filter];
    video.dataset.aspect = choice.aspect;
    video.playbackRate = Number(choice.speed);
    video.muted = muteField.checked;
  }

  function translate() {
    t = studioText(language);
    sheet.dir = language === "ar" || language === "darija" ? "rtl" : "ltr";
    for (const node of all("[data-t]")) node.textContent = t[node.dataset.t as CopyKey];
    for (const node of all("[data-t-label]")) node.setAttribute("aria-label", t[node.dataset.tLabel as CopyKey]);
    for (const node of all<HTMLInputElement>("[data-t-hint]")) {
      node.placeholder = t[node.dataset.tHint as CopyKey];
      node.setAttribute("aria-label", node.placeholder);
    }
    for (const node of all("[data-lang]")) node.setAttribute("aria-pressed", String(node.dataset.lang === language));
    setStatus(statusKey, statusExtra, statusLine.dataset.error === "true");
    render();
  }

  type Veil = "meta" | "tools" | "languages";
  const veil = (name: Veil) => find(`[data-veil="${name}"]`);
  function open(name: Veil | null) {
    for (const node of all("[data-veil]")) node.hidden = node.dataset.veil !== name;
    if (name) video.pause();
  }
  function openMeta() {
    // After publishing only the title can still be changed.
    descField.hidden = tagsField.hidden = phase === "published";
    open("meta");
    titleField.focus();
  }
  async function saveMeta() {
    const title = titleField.value.trim();
    if (!title) { titleField.focus(); setStatus("needTitle", "", true); return; }
    if (statusKey === "needTitle") setStatus("");
    (document.activeElement as HTMLElement | null)?.blur();
    open(null);
    titleBar.hidden = false;
    titleBar.querySelector("span")!.textContent = title;
    if (phase !== "published" || !clip?.id) return;
    try {
      const response = await fetch(`${base}api/clips/${clip.id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }),
      });
      if (!response.ok) throw new Error(String((await response.json()).error ?? response.status));
      publishedAny = true;
      setStatus("published");
    } catch (error) {
      setStatus("", (error as Error).message, true);
    }
  }

  function setFile(next: File) {
    if (busy()) return;
    if (!VIDEO_NAME.test(next.name)) { open(null); setStatus("notVideo", "", true); return; }
    reset();
    file = next;
    fileUrl = URL.createObjectURL(next);
    video.src = fileUrl;
    find(".studio-drop").hidden = true;
    find(".studio-frame").hidden = false;
    titleField.value = next.name.replace(/\.[^.]+$/, "").slice(0, 120);
    render();
    openMeta();
  }

  function reset() {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    file = null; fileUrl = ""; uploaded = null; clip = null; request = null; failed = false;
    phase = "idle"; choice = fresh();
    video.removeAttribute("src");
    for (const input of [titleField, descField, tagsField, musicField]) input.value = "";
    muteField.checked = false;
    find(".studio-drop").hidden = false;
    find(".studio-frame").hidden = true;
    titleBar.hidden = true;
    open(null);
    setStatus("");
    render();
  }

  // Edits are applied by TITAN with ffmpeg; the preview only imitates them.
  function edits() {
    const trimmedEnd = choice.end && choice.end < video.duration - 0.05 ? choice.end : 0;
    return {
      trimStart: choice.start, trimEnd: trimmedEnd, speed: Number(choice.speed),
      filter: choice.filter, aspect: choice.aspect, mute: muteField.checked,
    };
  }
  const versionKey = () => JSON.stringify([choice.quality, edits()]);

  /** A change to the picture after publishing makes a new version publishable. */
  function changed() {
    if (phase === "published") { phase = "idle"; setStatus(""); }
    failed = false;
    render();
  }

  const post = (message: Record<string, unknown>) => frame.contentWindow?.postMessage(message, TITAN_ORIGIN);
  function loadEngine() {
    if (!frame.getAttribute("src")) frame.src = `${TITAN_ORIGIN}/?embed=1`;
    else post({ type: "TITAN_PING" });
  }
  frame.addEventListener("load", () => post({ type: "TITAN_PING" }));

  function fail(message: string, key: CopyKey | "" = "") {
    phase = "idle"; failed = true; request = null;
    setStatus(key, message, true);
    render();
  }

  async function publish() {
    if (!file || busy()) return;
    const title = titleField.value.trim();
    if (!title) { openMeta(); return; }
    const tags = tagsField.value.split(/[\s,]+/).filter(Boolean).map(tag => `#${tag.replace(/^#+/, "")}`).join(" ");
    const meta = {
      title,
      description: [descField.value.trim(), tags].filter(Boolean).join("\n"),
      music: musicField.value.trim(),
      commentsOpen: commentsField.checked,
    };
    failed = false;
    setStatus("");
    // Already on TITAN (only the database step failed): do not send it again.
    if (uploaded?.key === versionKey()) { await save(meta); return; }
    if (!engineReady) {
      // TITAN never answered TITAN_PING. Do not wait on it: unedited videos go
      // through the platform's own chunked, resumable upload instead.
      loadEngine();
      if (!isPlain(edits())) { fail("", "unavailable"); return; }
      await publishDirect(meta);
      return;
    }
    phase = "uploading"; percent = 0;
    request = { id: crypto.randomUUID(), meta };
    video.pause();
    open(null);
    render();
    const id = request.id, sent = file, quality = choice.quality, applied = edits();
    const first = await askPermit({ size: sent.size, name: sent.name });
    if (request?.id !== id) return;
    if (!first.permit) { fail(first.error, first.status === 401 ? "login" : ""); return; }
    let permit = first.permit;
    post({ type: "TITAN_UPLOAD", requestId: id, file: sent, quality, edits: applied, permit });
    // A long upload outlives one permit.
    const renewal = setInterval(async () => {
      if (request?.id !== id) { clearInterval(renewal); return; }
      const next = await askPermit({ renew: permit });
      if (!next.permit) return;
      permit = next.permit;
      post({ type: "TITAN_PERMIT", requestId: id, permit });
    }, 10 * 60_000);
  }

  const isPlain = (e: ReturnType<typeof edits>) => choice.quality === "original" && e.trimStart === 0 && e.trimEnd === 0 &&
    e.speed === 1 && e.filter === "none" && e.aspect === "original" && !e.mute;

  /** Fallback engine: the platform's own chunked upload (resumes after a drop), signed-in accounts only. */
  async function publishDirect(meta: { title: string; description: string; music: string; commentsOpen: boolean }) {
    const sent = file!;
    phase = "uploading"; percent = 0;
    request = { id: crypto.randomUUID(), meta };
    const id = request.id;
    video.pause();
    open(null);
    render();
    try {
      await currentUploadOwner();
    } catch (error) {
      fail((error as Error).message, "login"); return;
    }
    try {
      const result = await uploadClip(sent, { title: meta.title, durationSec: Number.isFinite(video.duration) ? Math.round(video.duration) : null },
        new AbortController().signal, (value) => {
          if (request?.id !== id) return;
          percent = Math.max(0, Math.min(100, Math.floor(value)));
          render();
        });
      if (request?.id !== id) return;
      request = null;
      if (result.status === "refusé") { fail(String(result.reason ?? "")); return; }
      clip = { id: Number(result.id) || undefined };
      phase = "published";
      publishedAny = true;
      setStatus("published");
      render();
    } catch (error) {
      if (request?.id === id) fail((error as Error).message);
    }
  }

  /** Our server only hands a permit to a signed-in, registered account. */
  async function askPermit(body: Record<string, unknown>): Promise<{ permit: string; status: number; error: string }> {
    try {
      const response = await fetch(`${base}api/clips/upload-permit`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      const permit = response.ok && typeof result.permit === "string" ? result.permit : "";
      return { permit, status: response.status, error: permit || response.status === 401 ? "" : String(result.error ?? response.status) };
    } catch (error) {
      return { permit: "", status: 0, error: (error as Error).message };
    }
  }

  async function save(meta: Record<string, unknown>) {
    const source = uploaded!;
    phase = "saving";
    render();
    try {
      const response = await fetch(`${base}api/clips/publish-from-titan`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uploadId: source.uploadId, url: source.url, ...meta }),
      });
      const result = await response.json();
      if (!response.ok || result.status === "refusé") throw new Error(String(result.reason ?? result.error ?? response.status));
      clip = { id: result.id };
      phase = "published";
      publishedAny = true;
      setStatus("published");
      render();
    } catch (error) {
      fail((error as Error).message);
    }
  }

  window.addEventListener("message", event => {
    if (event.origin !== TITAN_ORIGIN || event.source !== frame.contentWindow) return;
    const data = event.data;
    if (data?.type === "TITAN_READY") { engineReady = true; return; }
    if (!request || data?.requestId !== request.id) return;
    if (data.type === "TITAN_PROGRESS") {
      phase = data.status === "processing" ? "processing" : "uploading";
      percent = Math.max(0, Math.min(100, Math.floor(Number(data.percent) || 0)));
      if (data.status === "waiting") setStatus("waiting", "", true);
      else if (statusKey === "waiting") setStatus("");
      render();
    } else if (data.type === "TITAN_ERROR") {
      fail(String(data.error ?? ""));
    } else if (data.type === "TITAN_UPLOAD_COMPLETE") {
      const url = Array.isArray(data.urls) ? data.urls.find((u: unknown) => typeof u === "string" && VIDEO_NAME.test(u)) : null;
      const meta = request.meta;
      request = null;
      if (!url) { fail("", "notVideo"); return; }
      uploaded = { uploadId: String(data.uploadId), url, key: versionKey() };
      void save(meta);
    }
  });

  async function share() {
    if (!clip?.id) return;
    const url = new URL(`${base}clips/${clip.id}`, window.location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: titleField.value, url });
      else { await navigator.clipboard.writeText(url); open(null); setStatus("", url); }
    } catch { /* share sheet closed */ }
  }

  function close() {
    open(null);
    video.pause();
    const published = publishedAny;
    publishedAny = false;
    if (phase === "published") reset();
    options.onClose(published);
  }

  const actions: Record<string, () => void> = {
    close,
    languages: () => open(veil("languages").hidden ? "languages" : null),
    tools: () => open(veil("tools").hidden ? "tools" : null),
    dismiss: () => open(null),
    meta: openMeta,
    save: () => void saveMeta(),
    import: () => picker.click(),
    film: () => camera.click(),
    publish: () => void publish(),
    download: () => {
      if (!file) return;
      const link = document.createElement("a");
      link.href = fileUrl; link.download = file.name; link.click();
    },
    share: () => void share(),
    new: reset,
  };

  sheet.addEventListener("click", event => {
    const target = event.target as HTMLElement;
    // Tapping outside a panel closes it; the metadata card saves what was typed.
    if (target.dataset.veil) { if (target.dataset.veil === "meta" && titleField.value.trim()) void saveMeta(); else open(null); return; }
    const button = target.closest("button");
    if (!button) return;
    if (button.dataset.act) actions[button.dataset.act]();
    else if (button.dataset.lang) { language = button.dataset.lang; store.set(language); open(null); translate(); }
    else if (button.parentElement?.dataset.choice) {
      choice[button.parentElement.dataset.choice as "filter"] = button.value;
      changed();
    }
  });
  muteField.addEventListener("change", changed);
  for (const input of all<HTMLInputElement>("[data-trim]")) {
    input.addEventListener("input", () => {
      const side = input.dataset.trim as "start" | "end";
      let value = Number(input.value);
      value = side === "start" ? Math.min(value, choice.end - 0.5) : Math.max(value, choice.start + 0.5);
      choice[side] = Math.max(0, value);
      input.value = String(choice[side]);
      video.currentTime = choice[side];
      changed();
    });
  }
  video.addEventListener("loadedmetadata", () => {
    const length = Number.isFinite(video.duration) ? video.duration : 0;
    choice.start = 0; choice.end = length;
    for (const input of all<HTMLInputElement>("[data-trim]")) {
      input.max = String(length);
      input.value = String(input.dataset.trim === "start" ? 0 : length);
    }
    render();
  });
  video.addEventListener("play", () => {
    if (video.currentTime < choice.start || (choice.end && video.currentTime >= choice.end - 0.05)) video.currentTime = choice.start;
    video.playbackRate = Number(choice.speed);
  });
  video.addEventListener("timeupdate", () => {
    if (!video.paused && choice.end && video.currentTime >= choice.end) video.pause();
  });

  for (const input of [picker, camera]) {
    input.addEventListener("change", () => {
      const next = input.files?.[0];
      input.value = "";
      if (next) setFile(next);
    });
  }
  const drop = find(".studio-drop");
  sheet.addEventListener("dragover", event => { event.preventDefault(); drop.classList.add("over"); });
  sheet.addEventListener("dragleave", () => drop.classList.remove("over"));
  sheet.addEventListener("drop", event => {
    event.preventDefault();
    drop.classList.remove("over");
    const next = event.dataTransfer?.files[0];
    if (next) setFile(next);
  });
  host.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.target as HTMLElement).matches('[data-veil="meta"] input')) void saveMeta();
    if (event.key !== "Escape") return;
    if (all("[data-veil]").some(node => !node.hidden)) open(null);
    else close();
  });

  translate();
  return {
    open(shared?: File) { loadEngine(); render(); find<HTMLButtonElement>(file ? '[data-act="tools"]' : '[data-act="import"]').focus(); if (shared instanceof File) setFile(shared); },
  };
}
