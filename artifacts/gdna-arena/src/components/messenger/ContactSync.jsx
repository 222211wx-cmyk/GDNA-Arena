import { useState, useMemo } from "react";

// Linked contacts never leave the device: they live in localStorage, one key per user. No server.
export const contactsKey = (userId) => `gdna.linkedContacts.${userId ?? "anon"}`;

export function loadLinkedContacts(userId) {
  try { return JSON.parse(localStorage.getItem(contactsKey(userId)) || "[]"); } catch { return []; }
}

export function unlinkContacts(userId) { localStorage.removeItem(contactsKey(userId)); }

const GOLD = "#d4af37";
const initials = (n) => (n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const digits = (s) => String(s || "").replace(/\D/g, "");

function Action({ href, label, color, children }) {
  return (
    <a href={href} aria-label={label} title={label}
      style={{ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
        background: color + "22", color, textDecoration: "none", fontSize: 16 }}>{children}</a>
  );
}

// "My contacts" tab: the user picks contacts with the browser's native picker (it asks the OS for
// permission), they are saved on this device only, and are searchable / callable from here.
export default function ContactSync({ userId = /** @type {any} */ (undefined), st = {}, style = /** @type {any} */ ({}) }) {
  const [contacts, setContacts] = useState(() => loadLinkedContacts(userId));
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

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
      const next = picked
        .map(c => ({ name: c.name?.[0] ?? "", tel: (c.tel ?? []).slice(0, 5) }))
        .filter(c => c.tel.length);
      localStorage.setItem(contactsKey(userId), JSON.stringify(next));
      setContacts(next);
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
            <div key={digits(tel) + i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 8px", borderBottom: "1px solid #ffffff08" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{initials(c.name)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name || "—"}</p>
                <p dir="ltr" style={{ margin: 0, color: "#888", fontSize: 12, textAlign: "start" }}>{tel}</p>
              </div>
              <Action href={`sms:${tel}`} label={st.message ?? "SMS"} color="#d4af37">💬</Action>
              <Action href={`tel:${tel}`} label={st.voice_call ?? "Call"} color="#22c55e">📞</Action>
            </div>
          );
        })}
      </div>
    </div>
  );
}
