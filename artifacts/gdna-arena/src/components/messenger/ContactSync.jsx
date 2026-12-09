import { useState, useMemo } from "react";

// Contacts never leave the device: they live in localStorage, one key per user. No server.
export const contactsKey = (userId) => `gdna.linkedContacts.${userId ?? "anon"}`;

export function loadLinkedContacts(userId) {
  try { return JSON.parse(localStorage.getItem(contactsKey(userId)) || "[]"); } catch { return []; }
}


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

// "My contacts" tab: the browser's native Contact Picker asks the OS for permission. Once allowed,
// the list is shown sorted by name with message (SMS), call (tel:) and video (WhatsApp) actions.
// Browsers without a picker get a plain name + number form. Nothing is sent to the server.
export default function ContactSync({ userId = /** @type {any} */ (undefined), st = {}, style = /** @type {any} */ ({}) }) {
  const [contacts, setContacts] = useState(() => loadLinkedContacts(userId));
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const supported = typeof navigator !== "undefined" && !!navigator.contacts?.select;

  const save = (next) => {
    const sorted = [...next].sort((a, b) => (a.name || "\uffff").localeCompare(b.name || "\uffff", undefined, { sensitivity: "base" }));
    try { localStorage.setItem(contactsKey(userId), JSON.stringify(sorted)); } catch {}
    setContacts(sorted);
  };

  async function pick() {
    setMsg("");
    try {
      const picked = await navigator.contacts.select(["name", "tel"], { multiple: true });
      const add = picked.map(c => ({ name: c.name?.[0] ?? "", tel: (c.tel ?? []).slice(0, 5) })).filter(c => c.tel.length);
      const seen = new Set(contacts.map(c => digits(c.tel[0])));
      save([...contacts, ...add.filter(c => !seen.has(digits(c.tel[0])))]);
    } catch (e) {
      if (e?.name !== "AbortError") setMsg(st.contact_share_failed ?? "تعذر جلب جهات الاتصال.");
    }
  }

  function addManual(e) {
    e.preventDefault();
    if (digits(phone).length < 5) return;
    save([...contacts, { name: name.trim(), tel: [phone.trim()] }]);
    setName(""); setPhone("");
  }

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return contacts;
    return contacts.filter(c => c.name.toLowerCase().includes(s) || c.tel.some(t => digits(t).includes(digits(s) || "\u0000")));
  }, [contacts, q]);

  const input = { width: "100%", boxSizing: "border-box", background: "#161616", border: "1px solid #ffffff18", borderRadius: 12,
    padding: "10px 12px", color: "#fff", fontSize: 15, outline: "none" };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, ...style }}>
      {contacts.length === 0 && (
        <div style={{ margin: "4px 14px 10px", padding: 14, borderRadius: 16, background: `linear-gradient(135deg, ${GOLD}22, #161616 70%)`, border: `1px solid ${GOLD}33` }}>
          <p style={{ margin: "0 0 10px", color: "#aaa", fontSize: 12, lineHeight: 1.5 }}>
            {st.contacts_private_desc ?? "كتبقى فهاتفك فقط. ما كتصيفطش للسيرفر وما كيشوفها حد."}
          </p>
          {supported ? (
            <button onClick={pick} data-testid="button-pick-contacts"
              style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: 0, background: GOLD, color: "#000", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
              {st.pick_contacts ?? "عرض جهات الاتصال"}
            </button>
          ) : null}
        </div>
      )}

      {!supported && (
        <form onSubmit={addManual} style={{ display: "flex", gap: 8, padding: "0 14px 10px" }}>
          <input value={name} onChange={e => setName(e.target.value)} dir="auto" placeholder={st.name ?? "الاسم"} data-testid="input-contact-name" style={{ ...input, flex: 1, minWidth: 0 }} />
          <input value={phone} onChange={e => setPhone(e.target.value)} dir="ltr" type="tel" placeholder={st.phone ?? "الرقم"} data-testid="input-contact-phone" style={{ ...input, flex: 1, minWidth: 0 }} />
          <button type="submit" data-testid="button-add-contact" style={{ ...roundBtn(GOLD), width: 44, height: 44, borderRadius: 12 }}>+</button>
        </form>
      )}
      {msg && <p role="status" style={{ margin: "0 14px 8px", fontSize: 12, color: "#f59e0b" }}>{msg}</p>}

      {contacts.length > 0 && (
        <div style={{ padding: "0 14px 8px" }}>
          <input value={q} onChange={e => setQ(e.target.value)} dir="auto" data-testid="input-search-linked" placeholder={st.search_contacts ?? "Search…"} style={input} />
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "0 8px 12px" }}>
        {contacts.length > 0 && shown.length === 0 && <p style={{ color: "#555", fontSize: 13, textAlign: "center", marginTop: 20 }}>{st.no_contacts ?? "—"}</p>}
        {shown.map((c, i) => {
          const tel = c.tel[0];
          const num = digits(tel);
          return (
            <div key={num + i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 8px", borderBottom: "1px solid #ffffff08" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{initials(c.name)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name || "—"}</p>
                <p dir="ltr" style={{ margin: 0, color: "#888", fontSize: 12, textAlign: "start" }}>{tel}</p>
              </div>
              <Action href={`sms:${tel}`} label={st.message ?? "Message"} color="#d4af37">💬</Action>
              <Action href={`tel:${tel}`} label={st.voice_call ?? "Call"} color="#22c55e">📞</Action>
              <Action href={`https://wa.me/${num}`}  label={st.video_call ?? "Video"} color="#3b82f6">🎥</Action>
            </div>
          );
        })}
      </div>
    </div>
  );
}
