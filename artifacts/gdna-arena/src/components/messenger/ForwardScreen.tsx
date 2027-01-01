import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, Link2, Newspaper, Send, Users } from "lucide-react";
import Avatar from "../social/Avatar";
import { SHARE_TARGETS } from "../../lib/share-targets";

/** "Forward to…": what was shared goes to one or several chats, or to a social network, from one screen. */
export type ForwardRoom = { id: number; name: string; group: boolean };
type Props = {
  /** What was shared: usually a title and a link. */
  text: string;
  rooms: ForwardRoom[];
  username: string;
  lang: string;
  labels: { title: string; recent: string; search: string; message: string; send: string; back: string; failed: string };
  onPost: () => void;
  onClose: () => void;
  /** Every recipient got it. `roomId` is set when there was only one. */
  onSent: (roomId: number | null) => void;
};

const MEMBERS: Record<string, string> = { fr: "Membres", ar: "الأعضاء", en: "Members", es: "Miembros", de: "Mitglieder" };
const GOLD = "#FFD700";
const post = (path: string, body: unknown) => fetch(path, {
  method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

/** The video inside the shared text, sent as a playable video rather than a bare link. */
export const sharedVideo = (text: string) => text.match(/https:\/\/[^\s]+\.(?:mp4|mov|webm|m4v)(?:\?[^\s]*)?(?=\s|$)/i)?.[0];

type Pick = { key: string; name: string; roomId?: number; group?: boolean };

export default function ForwardScreen({ text, rooms, username, lang, labels, onPost, onClose, onSent }: Props) {
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const [picked, setPicked] = useState<Pick[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const q = query.trim().toLowerCase();

  useEffect(() => {
    const ctl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/citizens?search=${encodeURIComponent(q)}&limit=50`, { credentials: "include", signal: ctl.signal })
        .then(r => r.ok ? r.json() : null)
        .then(j => { if (j) setMembers(((j.citizens ?? []) as { username: string }[]).map(c => c.username)); })
        .catch(() => {});
    }, q ? 250 : 0);
    return () => { window.clearTimeout(t); ctl.abort(); };
  }, [q]);

  const recent: Pick[] = rooms.filter(r => r.name.toLowerCase().includes(q)).map(r => ({ key: `room:${r.id}`, name: r.name, roomId: r.id, group: r.group }));
  const known = new Set(rooms.filter(r => !r.group).map(r => r.name));
  const others: Pick[] = members.filter(u => u !== username && !known.has(u)).map(u => ({ key: `user:${u}`, name: u }));
  const toggle = (p: Pick) => { setError(""); setPicked(list => list.some(x => x.key === p.key) ? list.filter(x => x.key !== p.key) : [...list, p]); };

  async function send() {
    if (sending || !picked.length) return;
    setSending(true); setError("");
    const video = sharedVideo(text);
    const failed: Pick[] = [];
    let only: number | null = null;
    for (const p of picked) {
      try {
        let roomId = p.roomId;
        if (!roomId) {
          const r = await post("/api/messages/rooms", { type: "direct", targetUsername: p.name });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error);
          roomId = (await r.json()).room.id as number;
        }
        const bodies = [video ? { content: text, type: "video", videoUrl: video } : { content: text, type: "text" },
          ...(note.trim() ? [{ content: note.trim(), type: "text" }] : [])];
        for (const body of bodies) {
          const r = await post(`/api/messages/rooms/${roomId}/send`, body);
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error);
        }
        only = roomId;
      } catch (e) {
        failed.push(p);
        setError((e as Error).message || labels.failed);
      }
    }
    setSending(false);
    // whoever did not get it stays selected, so one more press retries only them
    if (failed.length) setPicked(failed);
    else onSent(picked.length === 1 ? only : null);
  }

  const row = (p: Pick) => {
    const on = picked.some(x => x.key === p.key);
    return (
      <button key={p.key} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(p)} data-testid={`forward-to-${p.name}`}
        style={{ ...plain, display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "9px 16px", textAlign: "start", background: on ? "#ffffff0d" : "transparent" }}>
        {p.group ? <span style={circle("#222")}><Users size={20} color="#aaa" /></span> : <Avatar name={p.name} size={46} />}
        <span dir="auto" style={{ flex: 1, minWidth: 0, color: "#fff", fontSize: 16, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
        <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${on ? GOLD : "#666"}`, background: on ? GOLD : "transparent" }}>
          {on && <Check size={15} color="#000" strokeWidth={3.5} />}
        </span>
      </button>
    );
  };
  const heading = (label: string) => <p style={{ margin: 0, padding: "12px 16px 4px", color: "#999", fontSize: 13, fontWeight: 800 }}>{label}</p>;
  const url = text.match(/https?:\/\/\S+/)?.[0] ?? "";
  const video = sharedVideo(text);

  // on the body: a moved or clipped ancestor would cut the send button off a phone screen
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={labels.title} data-testid="incoming-share" dir={lang === "ar" ? "rtl" : "ltr"}
      style={{ position: "fixed", inset: 0, zIndex: 10000, background: "#000", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 520, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 52px" }}>
          <button type="button" onClick={onClose} aria-label={labels.back} data-testid="incoming-share-cancel" style={{ ...plain, width: 40, height: 40, color: "#fff" }}><ArrowLeft style={{ transform: lang === "ar" ? "scaleX(-1)" : undefined }} /></button>
          <h2 style={{ margin: 0, color: GOLD, fontSize: 19, fontWeight: 900 }}>{labels.title}{picked.length > 0 && <span style={{ color: "#fff", fontSize: 14 }}> · {picked.length}</span>}</h2>
        </div>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={labels.search} data-testid="forward-search" style={{ ...field, margin: "0 16px 8px" }} />
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div data-testid="forward-social" style={{ display: "flex", gap: 10, overflowX: "auto", padding: "4px 16px 10px", borderBottom: "1px solid #ffffff14" }}>
            {SHARE_TARGETS.filter(t => t.id !== "arena-clips").map(t => (
              <a key={t.id} href={t.href(text.replace(url, "").trim(), url)} target="_blank" rel="noopener noreferrer" data-testid={`forward-social-${t.id}`}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flexShrink: 0, width: 60, textDecoration: "none", color: "#ddd", fontSize: 11.5 }}>
                <span style={{ ...circle("#1c1c1c"), border: `1px solid ${t.color}`, color: t.color, fontWeight: 900, fontSize: 18 }}>{t.label[0]}</span>
                {t.label}
              </a>
            ))}
          </div>
          <button type="button" onClick={onPost} data-testid="incoming-share-post"
            style={{ ...plain, display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "10px 16px", color: "#fff", fontSize: 16, fontWeight: 700 }}>
            <span style={circle(GOLD)}><Newspaper size={20} color="#000" /></span>Actus
          </button>
          {recent.length > 0 && <>{heading(labels.recent)}{recent.map(row)}</>}
          {others.length > 0 && <>{heading(MEMBERS[lang] ?? MEMBERS.en)}{others.map(row)}</>}
        </div>
        <div style={{ borderTop: "1px solid #ffffff1f", padding: "10px 12px calc(10px + env(safe-area-inset-bottom))", background: "#0d0d0d" }}>
          {error && <p role="alert" style={{ margin: "0 0 6px", color: "#ff6b6b", fontSize: 13 }}>{error}</p>}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {video
              ? <video src={`${video}#t=0.1`} muted playsInline preload="metadata" data-testid="forward-preview" style={{ width: 46, height: 46, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} />
              : <span data-testid="forward-preview" title={text} style={{ ...circle("#222"), borderRadius: 8 }}><Link2 size={20} color={GOLD} /></span>}
            <input value={note} onChange={e => setNote(e.target.value)} placeholder={labels.message} data-testid="forward-note" style={{ ...field, flex: 1, minWidth: 0 }} />
            <button type="button" onClick={() => void send()} disabled={!picked.length || sending} aria-label={labels.send} data-testid="forward-send"
              style={{ ...plain, ...circle(GOLD), width: 52, height: 52, opacity: !picked.length || sending ? 0.35 : 1 }}>
              <Send size={22} color="#000" style={{ transform: lang === "ar" ? "scaleX(-1)" : undefined }} />
            </button>
          </div>
          <p dir="auto" style={{ margin: "6px 0 0", color: "#bbb", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {picked.length ? picked.map(p => p.name).join(", ") : text}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const plain: CSSProperties = { border: 0, background: "transparent", cursor: "pointer", padding: 0, minHeight: 0 };
const field: CSSProperties = { boxSizing: "border-box", height: 42, borderRadius: 999, border: "1px solid #ffffff24", background: "#161616", color: "#fff", padding: "0 16px", fontSize: 16, outline: "none" };
const circle = (background: string): CSSProperties => ({ width: 46, height: 46, borderRadius: "50%", background, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" });
