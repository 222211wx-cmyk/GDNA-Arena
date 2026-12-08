import { useState } from "react";
// Linked contacts never leave the device: they live in localStorage, one key per user.
export const contactsKey = (userId) => `gdna.linkedContacts.${userId ?? "anon"}`;

export function loadLinkedContacts(userId) {
  try { return JSON.parse(localStorage.getItem(contactsKey(userId)) || "[]"); } catch { return []; }
}

export function unlinkContacts(userId) { localStorage.removeItem(contactsKey(userId)); }

// "Link phone contacts": the browser asks for Contacts permission when select() opens,
// then the picked contacts are saved on this device only (no server).
export default function ContactSync({ userId = /** @type {any} */ (undefined), st = {}, onLinked = (/** @type {any} */ _c) => {}, style = /** @type {any} */ ({}) }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [count, setCount] = useState(() => loadLinkedContacts(userId).length);

  async function link() {
    const picker = navigator.contacts;
    if (!picker?.select) {
      setMsg(st.device_contacts_unavailable ?? "Device contacts are not supported by this browser.");
      return;
    }
    setBusy(true); setMsg("");
    try {
      const picked = await picker.select(["name", "tel"], { multiple: true });
      if (!picked.length) return;
      const contacts = picked
        .map(c => ({ name: c.name?.[0] ?? "", tel: (c.tel ?? []).slice(0, 5) }))
        .filter(c => c.tel.length);
      localStorage.setItem(contactsKey(userId), JSON.stringify(contacts));
      setCount(contacts.length);
      setMsg((st.contacts_linked ?? "Contacts linked") + ` (${contacts.length})`);
      onLinked(contacts);
    } catch (e) {
      if (e?.name !== "AbortError") setMsg(st.contact_share_failed ?? "Could not link contacts.");
    } finally { setBusy(false); }
  }

  function unlink() { unlinkContacts(userId); setCount(0); setMsg(""); }

  return (
    <div style={{ padding: "0 14px 8px", ...style }}>
      <button onClick={link} disabled={busy} data-testid="button-link-contacts"
        style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(255,255,255,.15)",
          background: "#161616", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
        {busy ? "…" : (st.link_phone_contacts ?? "ربط جهات اتصال الهاتف")}{count ? ` · ${count}` : ""}
      </button>
      {count > 0 && <button onClick={unlink} data-testid="button-unlink-contacts"
        style={{ marginTop: 6, background: "none", border: 0, color: "#999", fontSize: 12, cursor: "pointer" }}>
        {st.unlink_contacts ?? "إلغاء الربط"}</button>}
      {msg && <p role="status" style={{ margin: "6px 2px 0", fontSize: 12, color: "#999" }}>{msg}</p>}
    </div>
  );
}
