import { useState, useMemo } from "react";
import { apiPath } from "@/lib/network";

// Linked contacts never leave the device: they live in localStorage, one key per user. No server.
export const contactsKey = (userId) => `gdna.linkedContacts.${userId ?? "anon"}`;

export function loadLinkedContacts(userId) {
  try { return JSON.parse(localStorage.getItem(contactsKey(userId)) || "[]"); } catch { return []; }
}

export function unlinkContacts(userId) { localStorage.removeItem(contactsKey(userId)); }

const GOLD = "#d4af37";
const initials = (n) => (n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const digits = (s) => String(s || "").replace(/\D/g, "");

const roundBtn = (color) => ({ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
  background: color + "22", color, border: 0, cursor: "pointer", fontSize: 16, flexShrink: 0 });

function Action({ href, label, color, children }) {
  return (
    <a href={href} aria-label={label} title={label}
      style={{ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
        background: color + "22", color, textDecoration: "none", fontSize: 16 }}>{children}</a>
  );
}

// "My contacts" tab: the user picks contacts with the browser's native picker (it asks the OS for
// permission), they are saved on this device only, and are searchable / callable from here.
// A device contact only has a phone number. It is "activated" once the owner links it to a real
// citizen account (userId + username, stored with the contact on this device). Calls ride the
// existing signaling + Agora flow (onCall -> useCall.startCall); nothing is sent to the server
// except the citizen search the owner types in.
export default function ContactSync({ userId = /** @type {any} */ (undefined), st = {}, style = /** @type {any} */ ({}),
  onDm = /** @type {any} */ (undefined), onCall = /** @type {any} */ (undefined) }) {
  const [contacts, setContacts] = useState(() => loadLinkedContacts(userId));
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [linking, setLinking] = useState(/** @type {number|null} */ (null));
  const [cq, setCq] = useState("");
  const [found, setFound] = useState(/** @type {any[]} */ ([]));

  const save = (next) => { localStorage.setItem(contactsKey(userId), JSON.stringify(next)); setContacts(next); };

  async function searchCitizens(v) {
    setCq(v);
    if (v.trim().length < 2) { setFound([]); return; }
    try {
      const r = await fetch(apiPath(`/api/citizens?limit=5&search=${encodeURIComponent(v.trim())}`), { credentials: "include" });
      const j = r.ok ? await r.json() : {};
      setFound((j.citizens ?? []).filter(c => c.id !== userId));
    } catch { setFound([]); }
  }

  function linkAccount(i, citizen) {
    save(contacts.map((c, k) => k === i ? { ...c, userId: citizen.id, username: citizen.username } : c));
    setLinking(null); setCq(""); setFound([]);
  }

  function act(c, kind, video) {
    if (!c.userId || !c.username) { setMsg(st.contact_not_linked ?? "هاد الكونطاكت ما زال ما رابطش حسابو"); return; }
    setMsg("");
    if (kind === "dm") onDm?.(c.username); else onCall?.(c.username, video);
  }

  async function link() {
    const picker = navigator.contacts;
    if (!picker?.select) {
      setMsg(st.device_contacts_unavailable ?? "Device contacts are not supported by this browser (Chrome on Android).");
      return;
    }
    setBusy(true); setMsg("");
    try {
      const picked = await picker.select(["name", "tel"], { multiple: true });
      if (!picked.length) return;
      const prev = new Map(contacts.filter(c => c.userId).map(c => [digits(c.tel[0]), c]));
      const next = picked
        .map(c => ({ name: c.name?.[0] ?? "", tel: (c.tel ?? []).slice(0, 5) }))
        .filter(c => c.tel.length)
        .map(c => { const old = prev.get(digits(c.tel[0])); return old ? { ...c, userId: old.userId, username: old.username } : c; });
      save(next);
    } catch (e) {
      if (e?.name !== "AbortError") setMsg(st.contact_share_failed ?? "Could not link contacts.");
    } finally { setBusy(false); }
  }

  function unlink() { unlinkContacts(userId); setContacts([]); setMsg(""); }

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return contacts;
    return contacts.filter(c => c.name.toLowerCase().includes(s) || c.tel.some(t => digits(t).includes(digits(s) || "\u0000")));
  }, [contacts, q]);

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, ...style }}>
      <div style={{ margin: "4px 14px 10px", padding: 14, borderRadius: 16, background: `linear-gradient(135deg, ${GOLD}22, #161616 70%)`,
        border: `1px solid ${GOLD}33` }}>
        <p style={{ margin: 0, color: "#fff", fontWeight: 800, fontSize: 14 }}>🔒 {st.contacts_private_title ?? "جهات اتصالك خاصة بك"}</p>
        <p style={{ margin: "4px 0 10px", color: "#aaa", fontSize: 12, lineHeight: 1.5 }}>
          {st.contacts_private_desc ?? "كتبقى فهاتفك فقط. ما كتصيفطش للسيرفر وما كيشوفها حد."}
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={link} disabled={busy} data-testid="button-link-contacts"
            style={{ flex: 1, padding: "10px 12px", borderRadius: 12, border: 0, background: GOLD, color: "#000", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
            {busy ? "…" : (contacts.length ? (st.relink_contacts ?? "تحديث الربط") : (st.link_phone_contacts ?? "ربط جهات اتصال الهاتف"))}
          </button>
          {contacts.length > 0 && (
            <button onClick={unlink} data-testid="button-unlink-contacts"
              style={{ padding: "10px 14px", borderRadius: 12, border: "1px solid #ffffff25", background: "none", color: "#bbb", fontSize: 13, cursor: "pointer" }}>
              {st.unlink_contacts ?? "إلغاء الربط"}
            </button>
          )}
        </div>
        {msg && <p role="status" style={{ margin: "8px 0 0", fontSize: 12, color: "#f59e0b" }}>{msg}</p>}
      </div>

      {contacts.length > 0 && (
        <div style={{ padding: "0 14px 8px" }}>
          <input value={q} onChange={e => setQ(e.target.value)} dir="auto" data-testid="input-search-linked"
            placeholder={st.search_contacts ?? "Search…"}
            style={{ width: "100%", boxSizing: "border-box", background: "#161616", border: "1px solid #ffffff18", borderRadius: 12,
              padding: "10px 12px", color: "#fff", fontSize: 15, outline: "none" }} />
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "0 8px 12px" }}>
        {contacts.length === 0 && <p style={{ color: "#555", fontSize: 13, textAlign: "center", marginTop: 20 }}>{st.no_linked_contacts ?? "ما كاين حتى كونطاكت مربوط."}</p>}
        {contacts.length > 0 && shown.length === 0 && <p style={{ color: "#555", fontSize: 13, textAlign: "center", marginTop: 20 }}>{st.no_contacts ?? "—"}</p>}
        {shown.map((c, i) => {
          const tel = c.tel[0];
          return (
            <div key={digits(tel) + i} style={{ borderBottom: "1px solid #ffffff08" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 8px" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{initials(c.name)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name || "—"}</p>
                <p dir="ltr" style={{ margin: 0, color: "#888", fontSize: 12, textAlign: "start" }}>{tel}</p>
              </div>
              {c.userId ? <>
                <button onClick={() => act(c, "dm")} aria-label={st.message ?? "Message"} data-testid={`button-dm-${i}`} style={roundBtn("#d4af37")}>💬</button>
                <button onClick={() => act(c, "call", false)} aria-label={st.voice_call ?? "Call"} data-testid={`button-call-${i}`} style={roundBtn("#22c55e")}>📞</button>
                <button onClick={() => act(c, "call", true)} aria-label={st.video_call ?? "Video"} data-testid={`button-video-${i}`} style={roundBtn("#3b82f6")}>🎥</button>
              </> : <>
                <Action href={`sms:${tel}`} label="SMS" color="#d4af37">💬</Action>
                <button onClick={() => act(c, "call", false)} aria-label={st.voice_call ?? "Call"} style={{ ...roundBtn("#22c55e"), opacity: 0.4 }}>📞</button>
                <button onClick={() => act(c, "call", true)} aria-label={st.video_call ?? "Video"} style={{ ...roundBtn("#3b82f6"), opacity: 0.4 }}>🎥</button>
                <button onClick={() => { setLinking(linking === i ? null : i); setCq(""); setFound([]); }} data-testid={`button-link-account-${i}`}
                  style={{ ...roundBtn(GOLD), width: "auto", borderRadius: 12, padding: "0 10px", fontSize: 12, fontWeight: 800 }}>{st.link_account ?? "ربط الحساب"}</button>
              </>}
            </div>
              {linking === i && !c.userId && (
                <div style={{ padding: "0 8px 10px" }}>
                  <input value={cq} onChange={e => searchCitizens(e.target.value)} dir="auto" autoFocus data-testid="input-link-citizen"
                    placeholder={st.search_contacts ?? "Search…"}
                    style={{ width: "100%", boxSizing: "border-box", background: "#161616", border: "1px solid #ffffff18", borderRadius: 10, padding: "8px 10px", color: "#fff", fontSize: 14 }} />
                  {found.map(f => (
                    <button key={f.id} onClick={() => linkAccount(i, f)}
                      style={{ display: "block", width: "100%", textAlign: "start", background: "none", border: 0, color: "#fff", padding: "8px 4px", cursor: "pointer" }}>{f.username}</button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
