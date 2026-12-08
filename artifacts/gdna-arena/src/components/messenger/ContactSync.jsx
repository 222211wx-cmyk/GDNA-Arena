import { useState } from "react";
import { api } from "../social/social-i18n";

export const CONTACTS_KEY = "gdna.linkedContacts";

export function loadLinkedContacts() {
  try { return JSON.parse(localStorage.getItem(CONTACTS_KEY) || "[]"); } catch { return []; }
}

// "Link phone contacts": the browser asks for Contacts permission when select() opens,
// then the picked contacts go to localStorage and to the server (POST /api/contacts/activate).
export default function ContactSync({ st = {}, onLinked = (/** @type {any} */ _c) => {}, style = /** @type {any} */ ({}) }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [count, setCount] = useState(() => loadLinkedContacts().length);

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
      localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
      setCount(contacts.length);
      const res = await fetch(api("/api/contacts/activate"), {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contacts }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "sync failed");
      setMsg((st.contacts_linked ?? "Contacts linked") + ` (${contacts.length})`);
      onLinked(contacts);
    } catch (e) {
      if (e?.name !== "AbortError") setMsg(st.contact_share_failed ?? "Could not link contacts.");
    } finally { setBusy(false); }
  }

  return (
    <div style={{ padding: "0 14px 8px", ...style }}>
      <button onClick={link} disabled={busy} data-testid="button-link-contacts"
        style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(255,255,255,.15)",
          background: "#161616", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
        {busy ? "…" : (st.link_phone_contacts ?? "ربط جهات اتصال الهاتف")}{count ? ` · ${count}` : ""}
      </button>
      {msg && <p role="status" style={{ margin: "6px 2px 0", fontSize: 12, color: "#999" }}>{msg}</p>}
    </div>
  );
}
