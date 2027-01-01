/**
 * ActusTab — page 3 of the messenger (between Chats and Calls).
 * Stories row, "write your day" box, then the posts feed. Uses the existing
 * Social Hub and Stories APIs; nothing new on the server.
 * The page menus (three lines / three dots) live in Messenger's top bar and
 * reach this tab through the `command` prop.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Heart, MapPin, MessageCircle, Plus, Search, Share2, Trash2, Video, X, Send } from "lucide-react";
import Avatar from "../social/Avatar";
import { SHARE_TARGETS, readIncomingShare } from "../../lib/share-targets";
import { GOLD, GOLD_A, api } from "../social/social-i18n";
import LinkedVideos from "../social/LinkedVideos";
import { splitVideoLinks } from "../../lib/video-links";

export type ActusCommand = { id: number; name: "search" | "compose" | "story" | "publishSettings" | "deleteMode" };

type Story = { id: number; username: string; content: string; likes: number; createdAt: string; imageUrl?: string | null; viewCount?: number; viewers?: string[] };
type Post = {
  id: number; username: string; content: string; imageUrl: string | null;
  likes: number; commentCount?: number; createdAt: string; domain?: string; userId?: number | null;
};
type Comment = { id: number; username: string; content: string; createdAt: string };

const COPY = {
  ar: {
    search: "بحث", write: "اكتب يومياتك اليوم", photo: "صورة", video: "فيديو", place: "موقع", publish: "نشر",
    newPost: "نشر جديد", you: "أنت", addStory: "قصة", storyPh: "اكتب قصتك (48 ساعة)", storyPublish: "نشر القصة",
    mediaPh: "رابط صورة أو فيديو (https أو يوتيوب)", pinned: "مثبت", noPosts: "ما كاين حتى منشور", showFeed: "عرض كل المنشورات", hideFeed: "إخفاء المنشورات",
    commentPh: "اكتب تعليقا", like: "إعجاب", comment: "تعليق", share: "مشاركة",
    copyLink: "نسخ الرابط", copied: "تم نسخ الرابط", liked: "سبق وأعجبك", posted: "تم النشر", storyPosted: "تم نشر القصة",
    login: "سجل الدخول أولا", deleteQ: "حذف هذا المنشور؟", deleted: "تم الحذف",
    domain: "المجال", general: "عام", sport: "رياضة", tech: "تقنية", music: "موسيقى", business: "أعمال",
    deleteMode: "وضع الحذف مفعل: اضغط على سلة منشوراتك", locFail: "تعذر تحديد الموقع", close: "إغلاق",
    pubSettings: "إعدادات النشر",
    tooBigVideo: "الفيديو كبير (الحد 50 ميغا)", tooBigImage: "الصورة كبيرة (الحد 5 ميغا)", netFail: "فشل الرفع، تحقق من الاتصال وأعد المحاولة",
    uploading: "جارٍ الرفع…", addFile: "اختيار ملف آخر", expiresIn: "ينتهي بعد", hoursShort: "س",
  },
  fr: {
    search: "Rechercher", write: "Écris ta journée", photo: "Photo", video: "Vidéo", place: "Lieu", publish: "Publier",
    newPost: "Nouveau post", you: "Toi", addStory: "Story", storyPh: "Écris ta story (48 h)", storyPublish: "Publier la story",
    mediaPh: "Lien image ou vidéo (https ou YouTube)", pinned: "Épinglé", noPosts: "Aucune publication", showFeed: "Voir toutes les publications", hideFeed: "Masquer les publications",
    commentPh: "Écrire un commentaire", like: "J'aime", comment: "Commenter", share: "Partager",
    copyLink: "Copier le lien", copied: "Lien copié", liked: "Déjà aimé", posted: "Publié", storyPosted: "Story publiée",
    login: "Connecte-toi d'abord", deleteQ: "Supprimer ce post ?", deleted: "Supprimé",
    domain: "Domaine", general: "Général", sport: "Sport", tech: "Tech", music: "Musique", business: "Business",
    deleteMode: "Mode suppression : touche la corbeille de tes posts", locFail: "Position indisponible", close: "Fermer",
    pubSettings: "Réglages de publication",
    tooBigVideo: "Vidéo trop lourde (max 50 Mo)", tooBigImage: "Image trop lourde (max 5 Mo)", netFail: "Échec de l’envoi, vérifie la connexion et réessaie",
    uploading: "Envoi en cours…", addFile: "Choisir un autre fichier", expiresIn: "Expire dans", hoursShort: "h",
  },
  en: {
    search: "Search", write: "Write your day", photo: "Photo", video: "Video", place: "Place", publish: "Post",
    newPost: "New post", you: "You", addStory: "Story", storyPh: "Write your story (48h)", storyPublish: "Post story",
    mediaPh: "Image or video link (https or YouTube)", pinned: "Pinned", noPosts: "No posts yet", showFeed: "Show all posts", hideFeed: "Hide posts",
    commentPh: "Write a comment", like: "Like", comment: "Comment", share: "Share",
    copyLink: "Copy link", copied: "Link copied", liked: "Already liked", posted: "Posted", storyPosted: "Story posted",
    login: "Log in first", deleteQ: "Delete this post?", deleted: "Deleted",
    domain: "Topic", general: "General", sport: "Sport", tech: "Tech", music: "Music", business: "Business",
    deleteMode: "Delete mode on: tap the bin on your posts", locFail: "Location unavailable", close: "Close",
    pubSettings: "Posting settings",
    tooBigVideo: "Video too large (max 50 MB)", tooBigImage: "Image too large (max 5 MB)", netFail: "Upload failed, check your connection and retry",
    uploading: "Uploading…", addFile: "Choose another file", expiresIn: "Expires in", hoursShort: "h",
  },
} as const;
type Copy = Record<keyof (typeof COPY)["ar"], string>;

const DOMAINS = ["general", "sport", "tech", "music", "business"] as const;

function ytId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]{11})/);
  return m ? m[1] : null;
}
function isVideoUrl(url: string) { return /\.(mp4|webm|mov)(\?|#|$)/i.test(url); }

function when(iso: string, lang: string) {
  try {
    return new Date(iso).toLocaleString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
}

// The app has a global `button { min-height: 44px }` rule; small round buttons opt out.
const noMin: React.CSSProperties = { minWidth: 0, minHeight: 0 };

export default function ActusTab({ username, lang, isOnline, onOffline, command, showToast, onlineUsers = [], query = "", searchInputRef, onShareToUser }: {
  onShareToUser?: (username: string, text: string) => void;
  query?: string; searchInputRef?: React.RefObject<HTMLInputElement | null>;
  username: string; lang: string; isOnline: boolean; onOffline: () => void; onlineUsers?: string[];
  command: ActusCommand | null; showToast: (m: string) => void;
}) {
  // A command that was already sent before this tab mounted must not run again.
  const handledCmd = useRef<number | null>(command?.id ?? null);
  const t: Copy = (COPY as unknown as Record<string, Copy>)[lang] ?? COPY.ar;
  const [stories, setStories] = useState<Story[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [text, setText] = useState("");
  const [mediaKind, setMediaKind] = useState<null | "photo" | "video">(null);
  const [mediaUrl, setMediaUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [domain, setDomain] = useState<string>("general");
  const [showPubSettings, setShowPubSettings] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [storyDraft, setStoryDraft] = useState<null | string>(null);
  const [storyImage, setStoryImage] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const storyPhotoInput = useRef<HTMLInputElement>(null);
  const anyInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  // The file picked in the composer: shown in the bottom sheet with its upload bar until posted or cancelled.
  const [upload, setUpload] = useState<null | { kind: "photo" | "video"; preview: string; pct: number }>(null);
  const uploadXhr = useRef<XMLHttpRequest | null>(null);
  const [showViewers, setShowViewers] = useState(false);
  const [viewer, setViewer] = useState<null | { name: string; items: Story[]; idx: number }>(null);
  const viewerRef = useRef(viewer);
  viewerRef.current = viewer;
  const [trace, setTrace] = useState<string[]>([]);
  const [contacts, setContacts] = useState<string[]>([]);
  const [lastAt, setLastAt] = useState<Record<string, string>>({});
  const [friends, setFriends] = useState<Set<string>>(new Set());
  const [profileOpen, setProfileOpen] = useState<string | null>(null);
  const [showFeed, setShowFeed] = useState(false);
  const [likedPosts, setLikedPosts] = useState<Set<number>>(new Set());
  const [openComments, setOpenComments] = useState<number | null>(null);
  const [comments, setComments] = useState<Record<number, Comment[]>>({});
  const [commentText, setCommentText] = useState("");
  const composeRef = useRef<HTMLTextAreaElement>(null);
  const composeBoxRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      fetch(api("/api/stories/feed"), { credentials: "include" }).then(r => r.ok ? r.json() : { stories: [] }).catch(() => ({ stories: [] })),
      fetch(api("/api/social/v2/feed?limit=50&maxAgeHours=48"), { credentials: "include" }).then(r => r.ok ? r.json() : { posts: [] }).catch(() => ({ posts: [] })),
    ]);
    setStories(s.stories ?? []);
    setPosts(p.posts ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);
  // Near real-time: refresh stories/posts and the contacts row every 20s while the page is visible.
  const refreshCircle = useCallback(() => {
    if (!username) return;
    fetch(api("/api/stories/circle"), { credentials: "include" }).then(r => r.ok ? r.json() : null)
      .then(j => { if (j) { setContacts((j.contacts ?? []).map((c: { username: string }) => c.username)); setLastAt(Object.fromEntries((j.contacts ?? []).map((c: { username: string; lastAt: string }) => [c.username, c.lastAt]))); } }).catch(() => {});
  }, [username]);
  useEffect(() => {
    const iv = setInterval(() => { if (document.visibilityState === "visible" && !viewerRef.current) { void load(); refreshCircle(); } }, 20000);
    return () => clearInterval(iv);
  }, [load, refreshCircle]);
  // Search trace: load my past searches, and save new ones (debounced) so they feed the similarity score.
  useEffect(() => {
    if (!username) return;
    fetch(api("/api/stories/trace"), { credentials: "include" }).then(r => r.ok ? r.json() : { terms: [] })
      .then(j => setTrace(j.terms ?? [])).catch(() => {});
  }, [username]);
  useEffect(() => {
    const term = query.trim().toLowerCase();
    if (!username || term.length < 2) return;
    const h = setTimeout(() => {
      void fetch(api("/api/stories/trace"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ term }) }).catch(() => {});
      setTrace(t => [term, ...t.filter(x => x !== term)].slice(0, 30));
    }, 1500);
    return () => clearTimeout(h);
  }, [query, username]);
  // Horizontal row = people I exchanged messages or calls with.
  useEffect(() => {
    if (!username) return;
    fetch(api("/api/stories/circle"), { credentials: "include" }).then(r => r.ok ? r.json() : { contacts: [] })
      .then(j => { setContacts((j.contacts ?? []).map((c: { username: string }) => c.username)); setLastAt(Object.fromEntries((j.contacts ?? []).map((c: { username: string; lastAt: string }) => [c.username, c.lastAt]))); }).catch(() => {});
  }, [username]);
  // Friends = mutual follows. Used to personalise the profiles row.
  useEffect(() => {
    if (!username) return;
    fetch(api(`/api/social/v2/user/${encodeURIComponent(username)}/friends`), { credentials: "include" })
      .then(r => r.ok ? r.json() : { friends: [] })
      .then(j => setFriends(new Set<string>((j.friends ?? []).map((f: { username: string }) => f.username))))
      .catch(() => {});
  }, [username]);

  // Commands coming from the page menus (three lines / three dots)
  useEffect(() => {
    if (!command || command.id === handledCmd.current) return;
    handledCmd.current = command.id;
    switch (command.name) {
      case "search": scrollRef.current?.scrollTo({ top: 0 }); setTimeout(() => searchInputRef?.current?.focus(), 60); break;
      case "compose": setProfileOpen(username); setTimeout(() => composeRef.current?.focus(), 250); break;
      case "story": setProfileOpen(username); setStoryDraft(""); break;
      case "publishSettings": setProfileOpen(username); setShowPubSettings(true); break;
      case "deleteMode": setDeleteMode(v => { if (!v) showToast(t.deleteMode); return !v; }); break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.id]);

  const needle = query.trim().toLowerCase();
  const myStories = stories.filter(s => s.username === username);
  const byTime = (name: string) => stories.filter(s => s.username === name).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  // Auto-play: each story shows for a time based on its length, records one view, then moves on and
  // closes by itself at the end, so nobody has to keep the screen open or tap through.
  const viewerKey = viewer ? `${viewer.name}:${viewer.items[viewer.idx]?.id}` : "";
  useEffect(() => {
    if (!viewer) return;
    const s = viewer.items[viewer.idx];
    if (!s) { setViewer(null); return; }
    setProgress(0); setShowViewers(s.username === username);
    if (s.username !== username) {
      void fetch(api(`/api/stories/${s.id}/view`), { method: "POST", credentials: "include" }).then(r => r.ok ? r.json() : null).then(j => {
        if (j) setStories(list => list.map(x => x.id === s.id ? { ...x, viewCount: j.viewCount } : x));
      }).catch(() => {});
    }
    // a video story is not cut off by the clock: it moves on when the video ends
    if (splitVideoLinks(s.content).videos.length) return;
    const total = Math.min(15000, Math.max(5000, 3000 + (s.content?.length ?? 0) * 60));
    const t0 = Date.now();
    const iv = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / total);
      setProgress(p);
      if (p >= 1) {
        clearInterval(iv);
        setViewer(v => v && v.idx + 1 < v.items.length ? { ...v, idx: v.idx + 1 } : null);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerKey]);
  const otherGroups = useMemo(() => {
    const m = new Map<string, Story[]>();
    for (const s of stories) {
      if (s.username === username) continue;
      if (needle && !s.username.toLowerCase().includes(needle) && !s.content.toLowerCase().includes(needle)) continue;
      m.set(s.username, [...(m.get(s.username) ?? []), s]);
    }
    return [...m.entries()];
  }, [stories, username, needle]);

  // Top row = people who posted (post or story) plus people online right now.
  const profiles = useMemo(() => {
    const names = new Set<string>(onlineUsers);
    for (const x of stories) names.add(x.username);
    for (const x of posts) names.add(x.username);
    const stCount = (n: string) => stories.filter(x => x.username === n).length;
    const poCount = (n: string) => posts.filter(x => x.username === n).length;
    return [...names].filter(n => n && n !== username && !n.endsWith("@guest.invalid") && (!needle || n.toLowerCase().includes(needle)))
      .map(n => ({ name: n, stories: stCount(n), posts: poCount(n), friend: contacts.includes(n), shared: false }))
      .sort((x, y) => (y.stories + y.posts) - (x.stories + x.posts) || Number(onlineUsers.includes(y.name)) - Number(onlineUsers.includes(x.name)));
  }, [contacts, stories, posts, username, needle, onlineUsers]);

  // Vertical list = my friends (Messenger contacts), online ones first.
  const discover = useMemo(() => contacts
    .filter(n => n !== username && (!needle || n.toLowerCase().includes(needle)))
    .map(n => ({ name: n, online: onlineUsers.includes(n), shared: false }))
    .sort((x, y) => Number(y.online) - Number(x.online)), [contacts, username, onlineUsers, needle]);

  const visiblePosts = useMemo(() => {
    const f = posts.filter(p => !needle || p.content.toLowerCase().includes(needle) || p.username.toLowerCase().includes(needle));
    const pinned = f.find(p => p.username === username);
    return { pinned, rest: f.filter(p => p !== pinned) };
  }, [posts, needle, username]);

  // Gallery/camera picker -> /api/social/v2/media (R2). Returns the stored image URL or null (toast shown).
  // XMLHttpRequest because fetch cannot report how much of the file has been sent.
  async function uploadPhoto(file: File | undefined, onProgress?: (pct: number) => void, xhr = new XMLHttpRequest()): Promise<string | null> {
    if (!file) return null;
    if (!isOnline) { onOffline(); return null; }
    const form = new FormData();
    form.append("image", file);
    setBusy(true);
    if (!onProgress) showToast(t.uploading);
    const done = await new Promise<"load" | "error" | "abort">(resolve => {
      xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress?.(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => resolve("load");
      xhr.onerror = () => resolve("error");
      xhr.onabort = () => resolve("abort");
      xhr.open("POST", api("/api/social/v2/media"));
      xhr.withCredentials = true;
      xhr.send(form);
    });
    setBusy(false);
    if (done === "abort") return null;
    if (done === "error") { showToast(t.netFail); return null; }
    let j: { url?: string; error?: string } = {};
    try { j = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
    if (xhr.status >= 200 && xhr.status < 300 && j.url) return j.url;
    showToast(xhr.status === 401 ? t.login : (j.error ?? t.netFail));
    return null;
  }

  function clearUpload() {
    uploadXhr.current?.abort();
    uploadXhr.current = null;
    setUpload(null); setMediaKind(null); setMediaUrl("");
  }

  async function pickMedia(kind: "photo" | "video", file: File | undefined) {
    if (!file) return;
    if (!isOnline) { onOffline(); return; }
    clearUpload();
    const xhr = new XMLHttpRequest();
    uploadXhr.current = xhr;
    setUpload({ kind, preview: URL.createObjectURL(file), pct: 0 });
    const url = await uploadPhoto(file, pct => setUpload(u => u && { ...u, pct }), xhr);
    if (uploadXhr.current !== xhr) return; // cancelled, or another file was picked
    if (!url) { clearUpload(); return; }
    setMediaKind(kind); setMediaUrl(url);
    setUpload(u => u && { ...u, pct: 100 });
  }

  // Free the local preview once the sheet no longer shows it.
  useEffect(() => {
    const src = upload?.preview;
    return () => { if (src) URL.revokeObjectURL(src); };
  }, [upload?.preview]);

  async function publishPost() {
    if (!isOnline) { onOffline(); return; }
    if ((!text.trim() && !mediaUrl.trim()) || busy) return;
    setBusy(true);
    const body: Record<string, unknown> = { content: text.trim(), domain };
    if (mediaKind && mediaUrl.trim()) body.mediaUrl = mediaUrl.trim();
    const r = await fetch(api("/api/social/v2/post"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (r?.ok) {
      setText(""); clearUpload(); showToast(t.posted); await load();
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const j = await r?.json().catch(() => ({} as { error?: string }));
      showToast(r?.status === 401 ? t.login : (j?.error ?? "Error"));
    }
  }

  async function publishStory() {
    if (!isOnline) { onOffline(); return; }
    if (!storyDraft?.trim() || busy) return;
    setBusy(true);
    const r = await fetch(api("/api/stories"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: storyDraft.trim(), imageUrl: storyImage || undefined }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setStoryDraft(null); setStoryImage(""); showToast(t.storyPosted); await load(); }
    else { const j = await r?.json().catch(() => ({} as { error?: string })); showToast(j?.error ?? "Error"); }
  }

  function addLocation() {
    if (!navigator.geolocation) { showToast(t.locFail); return; }
    navigator.geolocation.getCurrentPosition(
      pos => setText(v => `${v}${v && !v.endsWith("\n") ? "\n" : ""}📍 https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`),
      () => showToast(t.locFail), { timeout: 8000 });
  }

  async function like(p: Post) {
    if (!isOnline) { onOffline(); return; }
    const r = await fetch(api(`/api/social/v2/post/${p.id}/like`), { method: "POST", credentials: "include" }).catch(() => null);
    if (!r?.ok) return;
    const j = await r.json();
    setLikedPosts(s => new Set(s).add(p.id));
    if (j.alreadyLiked) { showToast(t.liked); return; }
    setPosts(list => list.map(x => x.id === p.id ? { ...x, likes: j.likes ?? x.likes + 1 } : x));
  }

  async function toggleComments(p: Post) {
    if (openComments === p.id) { setOpenComments(null); return; }
    setOpenComments(p.id); setCommentText("");
    const r = await fetch(api(`/api/social/v2/post/${p.id}/comments`), { credentials: "include" }).catch(() => null);
    if (r?.ok) { const j = await r.json(); setComments(c => ({ ...c, [p.id]: j.comments ?? [] })); }
  }

  async function sendComment(p: Post) {
    if (!isOnline) { onOffline(); return; }
    if (!commentText.trim()) return;
    const r = await fetch(api(`/api/social/v2/post/${p.id}/comment`), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: commentText.trim() }) }).catch(() => null);
    if (r?.ok) {
      const j = await r.json();
      setComments(c => ({ ...c, [p.id]: [...(c[p.id] ?? []), j.comment] }));
      setPosts(list => list.map(x => x.id === p.id ? { ...x, commentCount: (x.commentCount ?? 0) + 1 } : x));
      setCommentText("");
    } else {
      const j = await r?.json().catch(() => ({} as { error?: string }));
      showToast(r?.status === 401 ? t.login : (j?.error ?? "Error"));
    }
  }

  const [shareFor, setShareFor] = useState<Post | null>(null);
  const shareUrl = (p: Post) => `${window.location.origin}/messages?tab=actus&post=${p.id}`;
  function share(p: Post) { setShareFor(p); }
  function shareToGdna(p: Post, to: string) {
    const media = p.imageUrl ? (p.imageUrl.startsWith("http") ? p.imageUrl : `${window.location.origin}${p.imageUrl}`) : "";
    const body = [`@${p.username}: ${p.content}`.trim(), media, shareUrl(p)].filter(Boolean).join("\n");
    setShareFor(null);
    onShareToUser?.(to, body);
  }
  const gdnaPeople = Array.from(new Set([...friends, ...contacts])).filter(u => u && u !== username);
  async function nativeShare(p: Post) {
    try { await navigator.share({ title: p.username, text: p.content, url: shareUrl(p) }); setShareFor(null); } catch { /* cancelled */ }
  }
  async function copyShare(p: Post) {
    try { await navigator.clipboard.writeText(`${p.content}\n${shareUrl(p)}`); showToast(t.copied); setShareFor(null); } catch { /* blocked */ }
  }

  // Deep link: /messages?tab=actus&post=ID opens that single post in a modal.
  const [linkedPost, setLinkedPost] = useState<Post | null>(null);
  const [linkedMissing, setLinkedMissing] = useState(false);
  const linkedDone = useRef(false);
  useEffect(() => {
    if (linkedDone.current) return;
    const id = Number(new URLSearchParams(window.location.search).get("post"));
    if (!Number.isInteger(id) || id <= 0) return;
    linkedDone.current = true;
    fetch(api(`/api/social/v2/post/${id}`), { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(j => { if (j?.post) setLinkedPost(j.post as Post); else setLinkedMissing(true); })
      .catch(() => setLinkedMissing(true));
  }, []);
  function closeLinked() {
    setLinkedPost(null); setLinkedMissing(false);
    const q = new URLSearchParams(window.location.search); q.delete("post");
    const qs = q.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
  }

  // Content shared INTO the site from other apps (Web Share Target) opens the composer prefilled.
  const incomingDone = useRef(false);
  useEffect(() => {
    if (incomingDone.current || !username) return;
    const incoming = readIncomingShare(window.location.search);
    if (!incoming) return;
    incomingDone.current = true;
    setText(incoming); setProfileOpen(username);
    window.history.replaceState(null, "", window.location.pathname);
  }, [username]);

  async function remove(p: Post) {
    if (!window.confirm(t.deleteQ)) return;
    const r = await fetch(api(`/api/social/v2/post/${p.id}`), { method: "DELETE", credentials: "include" }).catch(() => null);
    if (r?.ok) { setPosts(list => list.filter(x => x.id !== p.id)); showToast(t.deleted); }
  }

  const circle = (key: string, label: string, child: React.ReactNode, onClick: () => void, ring: boolean, testid: string) => (
    <button key={key} type="button" onClick={onClick} data-testid={testid}
      style={{ ...noMin, background: "none", border: 0, padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, cursor: "pointer", flexShrink: 0, width: 66 }}>
      <span style={{ width: 62, height: 62, borderRadius: "50%", padding: 2.5, boxSizing: "border-box", border: ring ? `2px solid ${GOLD}` : `2px dashed ${GOLD_A(0.5)}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {child}
      </span>
      <span style={{ fontSize: 11.5, color: "#ddd", maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
    </button>
  );

  const renderPost = (p: Post, pinned: boolean) => {
    const mine = p.username === username;
    const media = p.imageUrl;
    const yt = media ? ytId(media) : null;
    const linked = splitVideoLinks(p.content);
    return (
      <article key={p.id} data-testid={`post-${p.id}`}
        style={{ background: "#121212", border: `1px solid ${pinned ? GOLD_A(0.6) : "#ffffff14"}`, borderRadius: 18, padding: 14, margin: "0 8px 14px", overflow: "hidden" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <Avatar name={p.username} size={42} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p title={p.username} style={{ margin: 0, fontWeight: 800, color: "#fff", fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.username}</p>
            <p style={{ margin: 0, fontSize: 12, color: "#ffffff70" }}>{when(p.createdAt, lang)} · {t.expiresIn} {Math.max(1, Math.ceil(48 - (Date.now() - new Date(p.createdAt).getTime()) / 3600000))}{t.hoursShort}</p>
          </div>
          {pinned && <span data-testid="post-pinned-badge" style={{ fontSize: 11, color: "#000", background: GOLD, borderRadius: 999, padding: "2px 10px", fontWeight: 800 }}>{t.pinned}</span>}
          {deleteMode && mine && (
            <button type="button" aria-label="delete" data-testid={`post-delete-${p.id}`} onClick={() => void remove(p)}
              style={{ ...noMin, width: 34, height: 34, padding: 0, borderRadius: "50%", border: "1px solid #ef444480", background: "#ef444418", color: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <Trash2 size={16} />
            </button>
          )}
        </header>
        <p dir="auto" style={{ margin: "0 0 10px", color: "#f1f1f1", fontSize: 15.5, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{linked.text}</p>
        <LinkedVideos urls={linked.videos.filter(u => u !== media)} />
        {media && (yt
          ? <a href={media} target="_blank" rel="noreferrer noopener"><img src={`https://img.youtube.com/vi/${yt}/hqdefault.jpg`} alt="" style={{ width: "calc(100% + 28px)", maxWidth: "none", margin: "0 -14px 10px", display: "block" }} /></a>
          : isVideoUrl(media)
            ? <video src={media} controls playsInline preload="metadata" style={{ width: "calc(100% + 28px)", maxWidth: "none", margin: "0 -14px 10px", display: "block", background: "#000" }} />
            : <img src={media} alt="" loading="lazy" style={{ width: "calc(100% + 28px)", maxWidth: "none", margin: "0 -14px 10px", maxHeight: 420, objectFit: "cover", display: "block" }} />)}
        <footer style={{ display: "flex", alignItems: "center", justifyContent: "space-around", borderTop: "1px solid #ffffff12", paddingTop: 8 }}>
          {([
            ["like", <Heart key="h" size={19} fill={likedPosts.has(p.id) ? GOLD : "none"} />, `${p.likes}`, () => void like(p), t.like],
            ["comment", <MessageCircle key="c" size={19} />, `${p.commentCount ?? 0}`, () => void toggleComments(p), t.comment],
            ["share", <Share2 key="s" size={19} />, "", () => void share(p), t.share],
          ] as [string, React.ReactNode, string, () => void, string][]).map(([k, icon, n, fn, label]) => (
            <button key={k} type="button" onClick={fn} aria-label={label} data-testid={`post-${k}-${p.id}`}
              style={{ ...noMin, background: "none", border: 0, color: k === "like" && likedPosts.has(p.id) ? GOLD : "#cfcfcf", display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer", padding: "6px 10px" }}>
              {icon}<span>{n || label}</span>
            </button>
          ))}
        </footer>
        {openComments === p.id && (
          <div data-testid={`comments-${p.id}`} style={{ marginTop: 10, borderTop: "1px solid #ffffff12", paddingTop: 10 }}>
            {(comments[p.id] ?? []).map(c => (
              <div key={c.id} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <Avatar name={c.username} size={28} />
                <div style={{ background: "#1c1c1c", borderRadius: 12, padding: "6px 10px", minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 800, color: GOLD }}>{c.username}</p>
                  <p dir="auto" style={{ margin: 0, fontSize: 14, color: "#eee", overflowWrap: "anywhere" }}>{c.content}</p>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8 }}>
              <input value={commentText} onChange={e => setCommentText(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void sendComment(p); }}
                placeholder={t.commentPh} dir="auto" data-testid={`comment-input-${p.id}`}
                style={{ flex: 1, minWidth: 0, height: 40, background: "#0d0d0d", border: `1px solid ${GOLD_A(0.4)}`, borderRadius: 999, padding: "0 14px", color: "#fff", fontSize: 15, outline: "none" }} />
              <button type="button" onClick={() => void sendComment(p)} disabled={!commentText.trim()} aria-label={t.comment} data-testid={`comment-send-${p.id}`}
                style={{ ...noMin, width: 40, height: 40, padding: 0, borderRadius: "50%", border: 0, background: commentText.trim() ? GOLD : "#222", color: commentText.trim() ? "#000" : "#666", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <Send size={17} />
              </button>
            </div>
          </div>
        )}
      </article>
    );
  };

  const canPublish = !!(text.trim() || mediaUrl.trim());

  const chip = (active: boolean): React.CSSProperties => ({ ...noMin, padding: "6px 14px", borderRadius: 999, border: `1px solid ${GOLD_A(active ? 1 : 0.35)}`, background: active ? GOLD : "transparent", color: active ? "#000" : GOLD, fontSize: 13, fontWeight: 700, cursor: "pointer" });

  return (
    <>
      <div ref={scrollRef} data-testid="actus-scroll" style={{ flex: 1, overflowY: "auto", paddingBottom: 100 }}>
        {/* Profiles row, Messenger style: big round avatars, "+" on mine, green dot for online */}
        <div data-testid="stories-row" style={{ display: "flex", gap: 14, overflowX: "auto", padding: "4px 14px 10px" }}>
          <button type="button" data-testid="story-me" onClick={() => setProfileOpen(username)}
            style={{ ...noMin, background: "none", border: 0, padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, cursor: "pointer", flexShrink: 0, width: 64 }}>
            <span style={{ position: "relative", width: 44, height: 44, display: "block" }}>
              <span style={{ display: "block", width: 44, height: 44, borderRadius: "50%", overflow: "hidden", border: myStories.length ? `2.5px solid ${GOLD}` : "none", boxSizing: "border-box" }}><Avatar name={username} size={44} /></span>
              <span data-testid="story-add" style={{ position: "absolute", bottom: 0, insetInlineEnd: 0, width: 18, height: 18, borderRadius: "50%", background: "#1a1a1a", border: "2px solid #000", display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={14} style={{ color: "#fff" }} /></span>
            </span>
            <span style={{ fontSize: 12.5, color: "#ddd", maxWidth: 64, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.addStory}</span>
          </button>
          {profiles.map(u => {
            const online = onlineUsers.includes(u.name);
            const fresh = u.stories + u.posts;
            return (
              <button key={u.name} type="button" data-testid={`profile-${u.name}`} onClick={() => setProfileOpen(u.name)}
                style={{ ...noMin, background: "none", border: 0, padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, cursor: "pointer", flexShrink: 0, width: 64 }}>
                <span style={{ position: "relative", width: 44, height: 44, display: "block" }}>
                  <span style={{ display: "block", width: 44, height: 44, borderRadius: "50%", overflow: "hidden", border: fresh ? `2.5px solid ${GOLD}` : "none", boxSizing: "border-box" }}><Avatar name={u.name} size={44} /></span>
                  {online && <span data-testid={`online-${u.name}`} style={{ position: "absolute", bottom: 2, insetInlineEnd: 2, width: 12, height: 12, borderRadius: "50%", background: "#22c55e", border: "2px solid #000" }} />}
                  {fresh > 0 && <span style={{ position: "absolute", top: -2, insetInlineStart: -2, minWidth: 20, height: 20, borderRadius: 10, background: GOLD, color: "#000", fontSize: 11, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>{fresh}</span>}
                </span>
                <span style={{ fontSize: 12.5, color: "#ddd", maxWidth: 64, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name}</span>
                {lastAt[u.name] && <span style={{ fontSize: 10.5, color: "#ffffff60", marginTop: -4 }}>{when(lastAt[u.name], lang)}</span>}
              </button>
            );
          })}
        </div>

        {/* Vertical list: online public users and people with the same interests */}
        {discover.length > 0 && (
          <div data-testid="discover-list" style={{ padding: "0 14px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
            {discover.map(u => (
              <button key={u.name} type="button" data-testid={`discover-${u.name}`}
                onClick={() => stories.some(x => x.username === u.name) ? setViewer({ name: u.name, items: byTime(u.name), idx: 0 }) : setProfileOpen(u.name)}
                style={{ ...noMin, background: "none", border: 0, padding: "6px 0", display: "flex", alignItems: "center", gap: 12, cursor: "pointer", textAlign: "start" }}>
                <span style={{ position: "relative", width: 48, height: 48, display: "block", flexShrink: 0 }}>
                  <span style={{ display: "block", width: 48, height: 48, borderRadius: "50%", overflow: "hidden" }}><Avatar name={u.name} size={48} /></span>
                  {u.online && <span style={{ position: "absolute", bottom: 0, insetInlineEnd: 0, width: 14, height: 14, borderRadius: "50%", background: "#22c55e", border: "2.5px solid #000" }} />}
                </span>
                <span style={{ flex: 1, color: "#fff", fontSize: 15, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name}</span>
                <span style={{ fontSize: 12, color: u.online ? "#22c55e" : "#ffffff70" }}>{u.online ? "online" : ""}{u.shared ? (u.online ? " · " : "") + "#" : ""}</span>
              </button>
            ))}
          </div>
        )}

      </div>

      {/* Profile sheet: opened by tapping a profile */}
      {profileOpen && (() => {
        const items = stories.filter(x => x.username === profileOpen);
        const ps = posts.filter(x => x.username === profileOpen);
        return (
          <div role="dialog" data-testid="profile-sheet" style={{ position: "absolute", inset: 0, zIndex: 20, background: "#050505", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 14, borderBottom: "1px solid #ffffff14" }}>
              <Avatar name={profileOpen} size={44} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 800, color: "#fff" }}>{profileOpen}</p>
                <p style={{ margin: 0, fontSize: 12, color: onlineUsers.includes(profileOpen) ? "#22c55e" : "#ffffff70" }}>{onlineUsers.includes(profileOpen) ? "● online" : ""}</p>
              </div>
              {profileOpen === username && (
                <button type="button" data-testid="profile-add-story" onClick={() => setStoryDraft("")} style={{ ...chip(false), display: "flex", alignItems: "center", gap: 4 }}><Plus size={15} />{t.addStory}</button>
              )}
              {items.length > 0 && (
                <button type="button" data-testid="profile-stories" onClick={() => { setViewer({ name: profileOpen, items, idx: 0 }); }}
                  style={{ ...chip(true) }}>Story ({items.length})</button>
              )}
              <button type="button" onClick={() => setProfileOpen(null)} aria-label={t.close} data-testid="profile-close"
                style={{ ...noMin, width: 40, height: 40, padding: 0, borderRadius: "50%", border: 0, background: "#ffffff14", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={20} /></button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", paddingTop: 12 }}>
              <div style={{ width: "100%", maxWidth: 860, margin: "0 auto" }}>
              {profileOpen === username && (
                <>
        {/* Publish settings */}
            {showPubSettings && (
              <div data-testid="publish-settings" style={{ margin: "0 16px 12px", padding: 12, borderRadius: 16, border: `1px solid ${GOLD_A(0.3)}`, background: "#121212" }}>
                <p style={{ margin: "0 0 8px", color: GOLD, fontWeight: 800, fontSize: 14 }}>{t.pubSettings} · {t.domain}</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {DOMAINS.map(d => <button key={d} type="button" data-testid={`domain-${d}`} onClick={() => setDomain(d)} style={chip(domain === d)}>{t[d]}</button>)}
                </div>
              </div>
            )}
    
            {/* Compose box */}
            <div ref={composeBoxRef} data-testid="compose-box" style={{ margin: "0 16px 16px", padding: 14, borderRadius: 18, border: `1px solid ${GOLD_A(0.45)}`, background: "#121212" }}>
              <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <Avatar name={username} size={42} />
                <textarea ref={composeRef} value={text} onChange={e => setText(e.target.value)} placeholder={t.write} rows={2} dir="auto" data-testid="compose-input"
                  style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", color: "#fff", fontSize: 16, resize: "none", fontFamily: "inherit", lineHeight: 1.5, paddingTop: 8 }} />
              </div>
              <input ref={photoInput} type="file" accept="image/*" style={{ display: "none" }} data-testid="compose-photo-input"
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void pickMedia("photo", f); }} />
              <input ref={videoInput} type="file" accept="video/mp4,video/quicktime,video/webm,video/*" style={{ display: "none" }} data-testid="compose-video-input"
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void pickMedia("video", f); }} />
              {mediaKind && !mediaUrl.startsWith("/api/social/v2/media/") && (
                <input value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} placeholder={t.mediaPh} dir="ltr" data-testid="compose-media-url"
                  style={{ width: "100%", boxSizing: "border-box", marginTop: 8, height: 40, background: "#0d0d0d", border: `1px solid ${GOLD_A(0.4)}`, borderRadius: 12, padding: "0 12px", color: "#fff", fontSize: 14, outline: "none" }} />
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                {([
                  ["photo", <Camera key="p" size={17} />, t.photo, () => photoInput.current?.click(), upload?.kind === "photo"],
                  ["video", <Video key="v" size={17} />, t.video, () => videoInput.current?.click(), upload?.kind === "video"],
                  ["place", <MapPin key="m" size={17} />, t.place, addLocation, false],
                ] as [string, React.ReactNode, string, () => void, boolean][]).map(([k, icon, label, fn, on]) => (
                  <button key={k} type="button" onClick={fn} data-testid={`compose-${k}`} style={{ ...chip(on), display: "flex", alignItems: "center", gap: 5 }}>{icon}{label}</button>
                ))}
              </div>
              {!upload && (
                <button type="button" onClick={() => void publishPost()} disabled={!canPublish || busy} data-testid="compose-publish"
                  style={{ ...noMin, width: "100%", marginTop: 12, height: 46, borderRadius: 999, border: 0, background: canPublish ? GOLD : "#222", color: canPublish ? "#000" : "#666", fontWeight: 900, fontSize: 16, cursor: canPublish && !busy ? "pointer" : "default" }}>
                  {busy ? "…" : t.publish}
                </button>
              )}
            </div>
    
                    </>
              )}
              {ps.map(p => renderPost(p, false))}
              {ps.length === 0 && <p style={{ color: "#666", textAlign: "center", marginTop: 24, fontSize: 14 }}>{t.noPosts}</p>}
              </div>
            </div>
            {profileOpen === username && upload && (
              <div data-testid="upload-sheet" style={{ width: "100%", maxWidth: 860, margin: "0 auto", boxSizing: "border-box", padding: 12, background: "#121212", border: `1px solid ${GOLD_A(0.45)}`, borderBottom: 0, borderRadius: "20px 20px 0 0" }}>
                <div style={{ position: "relative", marginBottom: 10, minHeight: 44 }}>
                  {upload.kind === "video"
                    ? <video src={upload.preview} controls playsInline data-testid="compose-video-preview" style={{ width: "100%", maxHeight: "45vh", borderRadius: 12, display: "block", background: "#000" }} />
                    : <img src={upload.preview} alt="" data-testid="compose-photo-preview" style={{ width: "100%", maxHeight: "45vh", objectFit: "contain", borderRadius: 12, display: "block", background: "#000" }} />}
                  <button type="button" onClick={clearUpload} aria-label={t.close} data-testid="upload-cancel"
                    style={{ ...noMin, position: "absolute", top: 6, insetInlineEnd: 6, width: 32, height: 32, padding: 0, borderRadius: "50%", border: 0, background: "#000000b3", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={17} /></button>
                </div>
                <input ref={anyInput} type="file" accept="image/*,video/*" style={{ display: "none" }} data-testid="upload-add-input"
                  onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void pickMedia(f?.type.startsWith("video/") ? "video" : "photo", f); }} />
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button type="button" onClick={() => anyInput.current?.click()} aria-label={t.addFile} title={t.addFile} data-testid="upload-add"
                    style={{ ...noMin, width: 44, height: 44, flexShrink: 0, padding: 0, borderRadius: "50%", border: 0, background: GOLD, color: "#000", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Plus size={24} /></button>
                  <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload.pct} data-testid="upload-progress" style={{ flex: 1, height: 8, borderRadius: 4, background: "#2a2a2a", overflow: "hidden" }}>
                    <div style={{ width: `${upload.pct}%`, height: "100%", background: GOLD, transition: "width .2s" }} />
                  </div>
                  <span dir="ltr" style={{ color: "#ddd", fontSize: 13, minWidth: 38, textAlign: "center" }}>{upload.pct}%</span>
                  <button type="button" onClick={() => void publishPost()} disabled={!mediaKind || busy} data-testid="compose-publish"
                    style={{ ...noMin, height: 44, padding: "0 28px", borderRadius: 999, border: 0, background: mediaKind ? GOLD : "#222", color: mediaKind ? "#000" : "#666", fontWeight: 900, fontSize: 16, cursor: mediaKind && !busy ? "pointer" : "default" }}>
                    {mediaKind && busy ? "…" : t.publish}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {(linkedPost || linkedMissing) && (
        <div role="dialog" data-testid="linked-post" style={{ position: "absolute", inset: 0, zIndex: 25, background: "#050505", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "flex-end", padding: 12 }}>
            <button type="button" onClick={closeLinked} aria-label={t.close} data-testid="linked-post-close"
              style={{ ...noMin, width: 40, height: 40, padding: 0, borderRadius: "50%", border: 0, background: "#ffffff14", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={20} /></button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {linkedPost ? renderPost(linkedPost, false) : <p style={{ color: "#888", textAlign: "center", marginTop: 40 }}>{t.noPosts}</p>}
          </div>
        </div>
      )}

      {shareFor && (
        <div role="dialog" data-testid="share-sheet" onClick={() => setShareFor(null)}
          style={{ position: "absolute", inset: 0, zIndex: 30, background: "#000000b3", display: "flex", alignItems: "flex-end" }}>
          <div onClick={e => e.stopPropagation()} style={{ width: "100%", background: "#121212", borderTop: `1px solid ${GOLD_A(0.45)}`, borderRadius: "20px 20px 0 0", padding: 16, paddingBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", margin: "0 0 12px" }}>
              <p style={{ flex: 1, margin: 0, color: GOLD, fontWeight: 800, textAlign: "center" }}>{t.share}</p>
              <button type="button" onClick={() => setShareFor(null)} aria-label={t.close} data-testid="share-close"
                style={{ ...noMin, background: "none", border: 0, color: "#888", padding: 6, cursor: "pointer" }}><X size={20} /></button>
            </div>
            {onShareToUser && gdnaPeople.length > 0 && (
              <div data-testid="share-gdna" style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 12, marginBottom: 12, borderBottom: "1px solid #ffffff14" }}>
                {gdnaPeople.map(u => (
                  <button key={u} type="button" data-testid={`share-user-${u}`} onClick={() => shareToGdna(shareFor, u)}
                    style={{ ...noMin, background: "none", border: 0, padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, cursor: "pointer", flexShrink: 0, width: 62 }}>
                    <Avatar name={u} size={46} />
                    <span style={{ fontSize: 11.5, color: "#ddd", maxWidth: 62, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u}</span>
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {SHARE_TARGETS.map(tg => (
                <a key={tg.id} href={tg.href(shareFor.content.slice(0, 200), shareUrl(shareFor))} target="_blank" rel="noopener noreferrer" data-testid={`share-${tg.id}`}
                  onClick={() => setShareFor(null)}
                  style={{ textDecoration: "none", textAlign: "center", padding: "12px 6px", borderRadius: 14, background: "#1c1c1c", border: `1px solid ${tg.color}55`, color: tg.color, fontWeight: 700, fontSize: 13.5 }}>{tg.label}</a>
              ))}
              <button type="button" data-testid="share-copy" onClick={() => void copyShare(shareFor)} style={{ ...noMin, padding: "12px 6px", borderRadius: 14, background: "#1c1c1c", border: `1px solid ${GOLD_A(0.5)}`, color: GOLD, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>{t.copyLink}</button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button type="button" data-testid="share-native" onClick={() => void nativeShare(shareFor)} style={{ ...noMin, padding: "12px 6px", borderRadius: 14, background: "#1c1c1c", border: "1px solid #ffffff30", color: "#fff", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>•••</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Story composer */}
      {storyDraft !== null && (
        <div role="dialog" data-testid="story-composer" style={{ position: "absolute", inset: 0, zIndex: 20, background: "#000000e6", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ width: "100%", background: "#141414", border: `1px solid ${GOLD_A(0.5)}`, borderRadius: 20, padding: 16 }}>
            <textarea value={storyDraft} onChange={e => setStoryDraft(e.target.value)} placeholder={t.storyPh} rows={4} maxLength={400} dir="auto" autoFocus data-testid="story-input"
              style={{ width: "100%", boxSizing: "border-box", background: "#0d0d0d", border: `1px solid ${GOLD_A(0.4)}`, borderRadius: 12, padding: 12, color: "#fff", fontSize: 16, resize: "none", outline: "none", fontFamily: "inherit" }} />
            <input ref={storyPhotoInput} type="file" accept="image/*" style={{ display: "none" }} data-testid="story-photo-input"
              onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; const url = await uploadPhoto(f); if (url) setStoryImage(url); }} />
            {storyImage && <img src={storyImage} alt="" data-testid="story-photo-preview" style={{ width: "100%", maxHeight: 200, objectFit: "cover", borderRadius: 12, marginTop: 8, display: "block" }} />}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" onClick={() => storyPhotoInput.current?.click()} disabled={busy} data-testid="story-photo"
                style={{ ...chip(!!storyImage), display: "flex", alignItems: "center", gap: 5 }}><Camera size={17} />{t.photo}</button>
              <button type="button" onClick={() => void publishStory()} disabled={!storyDraft.trim() || busy} data-testid="story-publish"
                style={{ ...noMin, flex: 1, height: 44, borderRadius: 999, border: 0, background: storyDraft.trim() ? GOLD : "#222", color: storyDraft.trim() ? "#000" : "#666", fontWeight: 900, fontSize: 15, cursor: "pointer" }}>{t.storyPublish}</button>
              <button type="button" onClick={() => { setStoryDraft(null); setStoryImage(""); }} aria-label={t.close} data-testid="story-cancel"
                style={{ ...noMin, width: 44, height: 44, padding: 0, borderRadius: "50%", border: `1px solid ${GOLD_A(0.4)}`, background: "transparent", color: GOLD, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={18} /></button>
            </div>
          </div>
        </div>
      )}

      {/* Story viewer */}
      {viewer && (() => {
        const s = viewer.items[viewer.idx];
        return (
          <div role="dialog" data-testid="story-viewer" onClick={() => viewer.idx + 1 < viewer.items.length ? setViewer({ ...viewer, idx: viewer.idx + 1 }) : setViewer(null)}
            style={{ position: "absolute", inset: 0, zIndex: 20, background: "#050505", display: "flex", flexDirection: "column", padding: 18 }}>
            <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
              {viewer.items.map((_, i) => <span key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: "#ffffff30", overflow: "hidden" }}><span style={{ display: "block", height: "100%", background: GOLD, width: `${i < viewer.idx ? 100 : i === viewer.idx ? progress * 100 : 0}%` }} /></span>)}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Avatar name={viewer.name} size={40} />
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontWeight: 800, color: "#fff" }}>{viewer.name}</p>
                <p style={{ margin: 0, fontSize: 12, color: "#ffffff70" }}>{when(s.createdAt, lang)}</p>
              </div>
              <button type="button" onClick={e => { e.stopPropagation(); setViewer(null); }} aria-label={t.close} data-testid="story-close"
                style={{ ...noMin, width: 40, height: 40, padding: 0, borderRadius: "50%", border: 0, background: "#ffffff14", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={20} /></button>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              {s.imageUrl && <img src={s.imageUrl} alt="" style={{ maxWidth: "100%", maxHeight: "50vh", borderRadius: 12, marginBottom: 12 }} />}
              <LinkedVideos autoPlay urls={splitVideoLinks(s.content).videos} style={{ maxHeight: "50vh" }}
                onEnded={() => setViewer(v => v && v.idx + 1 < v.items.length ? { ...v, idx: v.idx + 1 } : null)} />
              <p dir="auto" style={{ color: "#fff", fontSize: 22, fontWeight: 700, textAlign: "center", lineHeight: 1.6, overflowWrap: "anywhere" }}>{splitVideoLinks(s.content).text}</p>
            </div>
            <button type="button" data-testid="story-like"
              onClick={async e => {
                e.stopPropagation();
                const r = await fetch(api(`/api/stories/${s.id}/like`), { method: "POST", credentials: "include" }).catch(() => null);
                if (!r?.ok) return;
                const j = await r.json();
                if (j.alreadyLiked) { showToast(t.liked); return; }
                const items = viewer.items.map(x => x.id === s.id ? { ...x, likes: j.likes ?? x.likes + 1 } : x);
                setViewer({ ...viewer, items });
                setStories(list => list.map(x => x.id === s.id ? { ...x, likes: j.likes ?? x.likes + 1 } : x));
              }}
              style={{ ...noMin, alignSelf: "center", display: "flex", alignItems: "center", gap: 8, height: 44, padding: "0 22px", borderRadius: 999, border: `1px solid ${GOLD_A(0.5)}`, background: "transparent", color: GOLD, fontSize: 15, cursor: "pointer" }}>
              <Heart size={18} />{s.likes}
            </button>
            <button type="button" data-testid="story-views" onClick={e => { e.stopPropagation(); if (s.username === username) setShowViewers(v => !v); }}
              style={{ ...noMin, alignSelf: "center", marginTop: 10, background: "none", border: 0, color: "#ffffffb0", fontSize: 14, cursor: s.username === username ? "pointer" : "default" }}>
              👁 {s.viewCount ?? 0}
            </button>
            {showViewers && s.username === username && (
              <div data-testid="story-viewers" onClick={e => e.stopPropagation()} style={{ maxHeight: 160, overflowY: "auto", margin: "8px auto 0", width: "100%", background: "#ffffff0d", borderRadius: 12, padding: 10 }}>
                <p style={{ margin: "0 0 6px", color: "#ffffff90", fontSize: 13 }}>{lang === "ar" ? "شوهد بواسطة" : lang === "fr" ? "Vu par" : "Seen by"}: {(s.viewers ?? []).join(", ") || "—"} · Total: {s.viewCount ?? 0}</p>
                {(s.viewers ?? []).length === 0 ? null
                  : (s.viewers ?? []).map(n => <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", color: "#fff", fontSize: 14 }}><Avatar name={n} size={26} />{n}</div>)}
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
}
