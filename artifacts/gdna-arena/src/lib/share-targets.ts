/** Outbound share targets (web intents) and inbound share-target parsing. */
export type ShareTarget = { id: string; label: string; color: string; href: (text: string, url: string) => string };

const e = encodeURIComponent;
const join = (text: string, url: string) => [text, url].filter(Boolean).join("\n");

export const SHARE_TARGETS: ShareTarget[] = [
  // Straight to C&M (the chats both sites share), which asks who receives it. Same tab: already signed in here.
  { id: "arena-clips", label: "Arena-Clips", color: "#FFD700", href: (t, u) => `/messages?text=${e(join(t, u))}` },
  { id: "whatsapp", label: "WhatsApp", color: "#25D366", href: (t, u) => `https://wa.me/?text=${e(join(t, u))}` },
  { id: "facebook", label: "Facebook", color: "#1877F2", href: (t, u) => `https://www.facebook.com/sharer/sharer.php?u=${e(u)}&quote=${e(t)}` },
  { id: "x", label: "X", color: "#ffffff", href: (t, u) => `https://twitter.com/intent/tweet?text=${e(t)}&url=${e(u)}` },
  { id: "telegram", label: "Telegram", color: "#26A5E4", href: (t, u) => `https://t.me/share/url?url=${e(u)}&text=${e(t)}` },
  { id: "linkedin", label: "LinkedIn", color: "#0A66C2", href: (_t, u) => `https://www.linkedin.com/sharing/share-offsite/?url=${e(u)}` },
  { id: "reddit", label: "Reddit", color: "#FF4500", href: (t, u) => `https://www.reddit.com/submit?url=${e(u)}&title=${e(t || u)}` },
  { id: "pinterest", label: "Pinterest", color: "#E60023", href: (t, u) => `https://www.pinterest.com/pin/create/button/?url=${e(u)}&description=${e(t)}` },
  { id: "email", label: "Email", color: "#999999", href: (t, u) => `mailto:?subject=${e(t.slice(0, 80) || "GDNA")}&body=${e(join(t, u))}` },
  { id: "sms", label: "SMS", color: "#34C759", href: (t, u) => `sms:?&body=${e(join(t, u))}` },
];

/** Reads content shared INTO the app (Web Share Target: ?title=&text=&url=). */
export function readIncomingShare(search: string): string | null {
  const q = new URLSearchParams(search);
  const parts = [q.get("title"), q.get("text"), q.get("url")].map(s => (s ?? "").trim()).filter(Boolean);
  const uniq = parts.filter((p, i) => parts.indexOf(p) === i && !parts.some((o, j) => j !== i && o.length > p.length && o.includes(p)));
  return uniq.length ? uniq.join("\n") : null;
}
