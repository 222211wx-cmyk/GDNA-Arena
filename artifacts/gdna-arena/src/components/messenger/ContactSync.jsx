import { useState, useMemo, useEffect, useCallback } from "react";
import { MessageCircle, Phone, Video, Mic, Link2 } from "lucide-react";
import { apiPath } from "@/lib/network";

// Contacts are NOT citizens. They are a private list owned by ONE account and stored on the server
// (/api/contacts, every query scoped to the session user) so they survive a device change. Registered
// citizens only appear here after "Add Friend" (picked from the phone) or an accepted "Invite a Friend".
// The old per-device list ("gdna.contacts.<id>") is only read once, to move it to the account.
const byName = (list) => [...list].sort((a, b) => (a.name || "\uffff").localeCompare(b.name || "\uffff", "ar", { sensitivity: "base" }));
export const CONTACTS_PREFIX = "gdna.contacts";
export const contactsKey = (userId) => `${CONTACTS_PREFIX}.${userId}`;
const LEGACY_KEY = "gdna.contacts"; // old shared key: owner unknown, so never shown to anyone
const QUARANTINE_KEY = "gdna.contacts.legacy-unassigned";
const OLD_KEY = (userId) => `gdna.linkedContacts.${userId ?? "anon"}`;

function quarantineLegacy() {
  try {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy !== null) {
      if (!localStorage.getItem(QUARANTINE_KEY)) localStorage.setItem(QUARANTINE_KEY, legacy);
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch {}
}

export function loadContacts(userId) {
  if (userId == null) return [];
  try {
    quarantineLegacy();
    const cur = localStorage.getItem(contactsKey(userId));
    if (cur) return byName(JSON.parse(cur));
    const old = localStorage.getItem(OLD_KEY(userId));
    if (old) { localStorage.setItem(contactsKey(userId), old); localStorage.removeItem(OLD_KEY(userId)); return byName(JSON.parse(old)); }
  } catch {}
  return [];
}

// Privacy, four separate sections. Everything is saved on this device ("gdna.contactPrivacy").
//  1. Personal info: name + avatar + cover are always visible; the rest is opt-in (default off).
//  2. Messages and calls between two people: always on, nothing to configure.
//  3. Community: its own section, not affected by the others.
//  4. Family group: opt-in; the owner picks members from their contacts with "+".
// After a confirmed change in 1 or 4, only what is enabled is POSTed to /api/contacts/privacy.
export const privacyKey = (userId) => `gdna.contactPrivacy.${userId}`;
export const DEFAULT_PRIVACY = {
  personal: { status: false, phone: false, email: false, gallery: false, posts: false },
  family: { enabled: false, members: /** @type {string[]} */ ([]) },
};
export function loadPrivacy(userId) {
  try {
    try { localStorage.removeItem("gdna.contactPrivacy"); } catch {} // old shared key
    const j = userId == null ? {} : JSON.parse(localStorage.getItem(privacyKey(userId)) || "{}");
    return { personal: { ...DEFAULT_PRIVACY.personal, ...(j.personal ?? {}) },
      family: { enabled: !!j.family?.enabled, members: Array.isArray(j.family?.members) ? j.family.members : [] } };
  } catch { return structuredClone(DEFAULT_PRIVACY); }
}
// Only enabled items. Values for status/phone/email come from the user's own profile.
export function sharePayload(p, profile = {}, contacts = []) {
  const personal = {};
  if (p.personal.status) personal.status = profile.status ?? null;
  if (p.personal.phone) personal.phone = profile.phone ?? null;
  if (p.personal.email) personal.email = profile.email ?? null;
  if (p.personal.gallery) personal.gallery = true;
  if (p.personal.posts) personal.posts = true;
  const out = {};
  if (Object.keys(personal).length) out.personal = personal;
  if (p.family.enabled) {
    // Only account IDs the owner typed leave the device, never phone numbers or names.
    const ids = contacts.filter(c => p.family.members.includes(ckey(c)) && c.accountId).map(c => c.accountId);
    out.family = { memberIds: ids };
  }
  return out;
}

// Section 3 (community) has no settings yet: it stays hidden until it does.
const hasSection3Settings = false;

// Group letter: Arabic alef variants collapse to "ا"; non-letters go under "#".
const letterOf = (n) => {
  const ch = (n || "").trim().charAt(0).replace(/[أإآٱ]/, "ا");
  return /\p{L}/u.test(ch) ? ch.toLocaleUpperCase() : "#";
};

const GOLD = "#d4af37";
const initials = (n) => (n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const digits = (s) => String(s || "").replace(/\D/g, "");
const ckey = (c) => digits(c.tel?.[0]) || c.accountId || "";
const fromServer = (r) => ({ id: r.id, name: r.name || r.contactUsername || "", tel: r.phoneLabel ? [r.phoneLabel] : [], accountId: r.contactUsername || "", city: r.city || "" });
const json = { "Content-Type": "application/json" };


const roundBtn = (color) => ({ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
  background: color + "22", color, border: 0, cursor: "pointer", fontSize: 16, flexShrink: 0 });

// "My contacts": the browser's native Contact Picker asks the OS for permission (Add Friend). Picked contacts
// are saved on the account (name + phone label only) and listed sorted by name, with search.
// Browsers without a picker get a plain name + number form. mode="call" shows call buttons only.
export default function ContactSync({ currentUserId = /** @type {any} */ (undefined), userId = currentUserId, st = {}, style = /** @type {any} */ ({}),
  onDm = /** @type {any} */ (undefined), onCall = /** @type {any} */ (undefined),
  profile = /** @type {any} */ ({}), onShare = /** @type {any} */ (undefined), onWipeWith = /** @type {any} */ (undefined), mode = "dm", addMode = false }) {
  const [open, setOpen] = useState(/** @type {any} */ (null));
  const [privacy, setPrivacy] = useState(() => loadPrivacy(userId));
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(/** @type {any} */ (null));
  const [addQ, setAddQ] = useState("");

  const [contacts, setContacts] = useState(/** @type {any[]} */ ([]));
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const supported = typeof navigator !== "undefined" && !!navigator.contacts?.select;

  const callOnly = mode === "call";
  const loadServer = useCallback(async () => {
    try {
      const r = await fetch(apiPath("/api/contacts"), { credentials: "include", cache: "no-store" });
      if (!r.ok) throw new Error("load");
      const list = (await r.json()).contacts.map(fromServer);
      setContacts(byName(list));
      return list;
    } catch { setMsg(st.action_failed ?? "Error"); return null; }
    finally { setLoaded(true); }
  }, [st.action_failed]);

  // Load from the account; move a pre-existing device-only list there once (then drop the local copy).
  useEffect(() => {
    if (userId == null) return;
    let alive = true;
    (async () => {
      const list = await loadServer();
      if (!alive || list == null) return;
      const local = loadContacts(userId);
      if (!local.length) return;
      const have = new Set(list.map(ckey));
      const missing = local.filter(c => !have.has(ckey(c)) && digits(c.tel?.[0]).length >= 5)
        .map(c => ({ name: c.name, phoneLabel: c.tel[0], accountUsername: c.accountId || "", city: c.city || "" }));
      const ok = !missing.length || (await fetch(apiPath("/api/contacts/bulk"), { method: "POST", credentials: "include", headers: json,
        body: JSON.stringify({ contacts: missing }) }).then(r => r.ok).catch(() => false));
      if (!ok) return;
      try { localStorage.removeItem(contactsKey(userId)); } catch {}
      if (missing.length && alive) await loadServer();
    })();
    return () => { alive = false; };
  }, [userId, loadServer]);

  async function addContact(nm, tel, accountUsername = "") {
    const r = await fetch(apiPath("/api/contacts"), { method: "POST", credentials: "include", headers: json,
      body: JSON.stringify({ name: nm, phoneLabel: tel, accountUsername }) });
    return r.ok;
  }

  // Sections 1 and 4 only: ask first, save on the device, then send the enabled items.
  function changePrivacy(next) {
    if (!window.confirm(st.privacy_confirm ?? "واش متأكد بغيتي تشارك؟")) return false;
    try { if (userId != null) localStorage.setItem(privacyKey(userId), JSON.stringify(next)); } catch {}
    setPrivacy(next);
    const payload = sharePayload(next, profile, contacts);
    fetch(apiPath("/api/contacts/privacy"), { method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => {});
    onShare?.(payload);
    return true;
  }
  const setPersonal = (k, v) => changePrivacy({ ...privacy, personal: { ...privacy.personal, [k]: v } });
  const setFamily = (patch) => changePrivacy({ ...privacy, family: { ...privacy.family, ...patch } });

  async function update(c, patch) {
    const body = {};
    if ("city" in patch) body.city = patch.city;
    if ("accountId" in patch) body.accountUsername = patch.accountId;
    if ("name" in patch) body.name = patch.name;
    const r = await fetch(apiPath(`/api/contacts/${c.id}`), { method: "PATCH", credentials: "include", headers: json, body: JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) { setMsg(r?.status === 404 ? (st.account_not_found ?? "Account not found") : r?.status === 409 ? (st.account_already_linked ?? "Account already linked to another contact") : (st.action_failed ?? "Error")); return; }
    const next = fromServer((await r.json()).contact);
    setMsg("");
    setContacts(prev => byName(prev.map(x => x.id === c.id ? next : x)));
    setOpen(next);
  }

  async function pick() {
    setMsg("");
    try {
      const props = ["name", "tel", "email", "icon"];
      let picked;
      try { picked = await navigator.contacts.select(props, { multiple: true }); }
      catch (e) { if (e?.name === "AbortError") throw e; picked = await navigator.contacts.select(["name", "tel"], { multiple: true }); }
      for (const c of picked) {
        if (!c.tel?.length) continue;
        await addContact(c.name?.[0] ?? "", c.tel[0]);
      }
      await loadServer();
    } catch (e) {
      if (e?.name !== "AbortError") setMsg(st.contact_share_failed ?? "تعذر جلب جهات الاتصال.");
    }
  }

  // Deleting a contact never touches the conversation unless the user explicitly picks "contact + conversation".
  //  scope "contact": remove the contact from this device only (the conversation stays).
  //  scope "chat-me": also leave/clear the 1-1 conversation for me.
  //  scope "chat-all": also wipe the 1-1 conversation for both sides (typed confirmation).
  const [delText, setDelText] = useState("");
  const DEL_WORDS = ["حذف", "delete", "supprimer", "eliminar", "löschen"];
  async function removeContact(c, scope) {
    if (scope !== "contact" && !DEL_WORDS.includes(delText.trim().toLowerCase())) return;
    if (scope !== "contact") {
      if (!c.accountId) { setMsg(st.contact_need_id ?? "دخل ID الحساب باش تخدم الأزرار"); return; }
      const ok = await onWipeWith?.(c.accountId.trim(), scope === "chat-all" ? "all" : "me");
      if (!ok) { setMsg(st.action_failed ?? "Error"); return; }
    }
    const del = await fetch(apiPath(`/api/contacts/${c.id}`), { method: "DELETE", credentials: "include" }).catch(() => null);
    if (!del?.ok) { setMsg(st.action_failed ?? "Error"); return; }
    setContacts(prev => prev.filter(x => x.id !== c.id));
    setDeleting(null); setDelText(""); setOpen(null); setMsg("");
  }

  async function addManual(e) {
    e.preventDefault();
    if (digits(phone).length < 5) return;
    if (!(await addContact(name.trim(), phone.trim()))) { setMsg(st.action_failed ?? "Error"); return; }
    setName(""); setPhone(""); setMsg("");
    await loadServer();
  }

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return contacts;
    return contacts.filter(c => c.name.toLowerCase().includes(s) || c.tel.some(t => digits(t).includes(digits(s) || "\u0000")));
  }, [contacts, q]);

  async function sendInvite(username, kind) {
    try {
      const r = await fetch(apiPath("/api/contacts/invites"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, kind }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.status === 401 ? "سجّل الدخول أولاً" : r.ok ? (kind === "host" ? "تم إرسال دعوة الاستضافة" : "تم إرسال طلب الصداقة") : (j.error ?? "تعذّر الإرسال"));
    } catch { setMsg("تعذّر الإرسال"); }
  }
  const deleteDialog = (
    <>
        {deleting && (() => { const typedOk = DEL_WORDS.includes(delText.trim().toLowerCase()); return (
          <div role="dialog" aria-modal="true" data-testid="contact-delete-dialog" onClick={() => setDeleting(null)}
            style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div onClick={e => e.stopPropagation()} style={{ background: "#161616", border: "1px solid #ef444466", borderRadius: 14, width: "min(92vw, 360px)", padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <p style={{ margin: 0, color: "#ef4444", fontWeight: 800 }}>{st.delete_contact ?? "حذف جهة الاتصال"}</p>
                <button type="button" onClick={() => setDeleting(null)} aria-label={st.close ?? "×"} data-testid="contact-delete-close"
                  style={{ background: "none", border: 0, color: "#888", fontSize: 20, cursor: "pointer" }}>×</button>
              </div>
              <p style={{ margin: "10px 0 0", color: "#bbb", fontSize: 12 }}>{st.contact_only_note ?? "حذف جهة الاتصال فقط: المحادثة كتبقى."}</p>
              <button type="button" onClick={() => removeContact(deleting, "contact")} data-testid="contact-delete-contact"
                style={{ width: "100%", marginTop: 8, padding: "10px 12px", borderRadius: 10, border: "1px solid #ef444466", background: "#ef4444", color: "#fff", fontWeight: 800, cursor: "pointer" }}>{st.delete_contact_only ?? "حذف جهة الاتصال فقط (المحادثة كتبقى)"}</button>
              <p style={{ margin: "14px 0 4px", color: "#ef4444", fontSize: 12, fontWeight: 700 }}>{st.contact_and_chat_note ?? "حذف جهة الاتصال + المحادثة 1-1 (اكتب «حذف»)"}</p>
              <input value={delText} onChange={e => setDelText(e.target.value)} dir="auto" data-testid="contact-delete-input"
                style={{ ...input, padding: "8px 10px" }} />
              <button type="button" disabled={!typedOk} onClick={() => removeContact(deleting, "chat-me")} data-testid="contact-delete-chat-me"
                style={{ width: "100%", marginTop: 8, padding: "10px 12px", borderRadius: 10, border: "1px solid #ef444466", background: typedOk ? "#ef4444" : "#ef444422", color: typedOk ? "#fff" : "#ef444488", fontWeight: 800, cursor: typedOk ? "pointer" : "not-allowed" }}>{st.delete_contact_chat_me ?? "جهة الاتصال + المحادثة، ليا فقط"}</button>
              <button type="button" disabled={!typedOk} onClick={() => removeContact(deleting, "chat-all")} data-testid="contact-delete-chat-all"
                style={{ width: "100%", marginTop: 8, padding: "10px 12px", borderRadius: 10, border: "1px solid #ef444466", background: typedOk ? "#ef4444" : "#ef444422", color: typedOk ? "#fff" : "#ef444488", fontWeight: 800, cursor: typedOk ? "pointer" : "not-allowed" }}>{st.delete_contact_chat_all ?? "جهة الاتصال + المحادثة، للجميع (عند الطرفين)"}</button>
            </div>
          </div>
        ); })()}
    </>
  );
  const card = { padding: 12, borderRadius: 12, background: "#161616", border: "1px solid #ffffff10" };
  const h4 = { margin: "0 0 6px", color: GOLD, fontSize: 14, fontWeight: 800 };
  const note = { margin: "0 0 6px", color: "#888", fontSize: 12, lineHeight: 1.5 };
  const rowStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", color: "#fff", fontSize: 14, cursor: "pointer" };
  const input = { width: "100%", boxSizing: "border-box", background: "#161616", border: "1px solid #ffffff18", borderRadius: 12,
    padding: "10px 12px", color: "#fff", fontSize: 15, outline: "none" };

  if (open) {
    const id = (open.accountId || "").trim();
    const go = (fn) => { if (!id) { setMsg(st.contact_need_id ?? "دخل ID الحساب باش تخدم الأزرار"); return; } setMsg(""); fn(); };
    const row = (label, value) => value ? (
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 4px", borderBottom: "1px solid #ffffff08" }}>
        <span style={{ color: "#888", fontSize: 13 }}>{label}</span>
        <span dir="auto" style={{ color: "#fff", fontSize: 14, textAlign: "end", wordBreak: "break-all" }}>{value}</span>
      </div>) : null;
    return (
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflowY: "auto", padding: "0 14px 16px", ...style }} data-testid="contact-profile">
        <button onClick={() => { setOpen(null); setMsg(""); }} data-testid="button-contact-back"
          style={{ alignSelf: "flex-start", background: "none", border: 0, color: GOLD, fontSize: 14, cursor: "pointer", padding: "4px 0 10px" }}>← {st.back ?? "رجوع"}</button>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "6px 0 14px" }}>
          <div style={{ width: 88, height: 88, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800, fontSize: 30, overflow: "hidden",
            display: "flex", alignItems: "center", justifyContent: "center" }}>{open.photo ? <img src={open.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(open.name)}</div>
          <p style={{ margin: 0, color: "#fff", fontWeight: 800, fontSize: 18 }}>{open.name || "—"}</p>
          {id && <p dir="ltr" style={{ margin: 0, color: GOLD, fontSize: 12 }}>ID: {id}</p>}
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 14, paddingBottom: 12 }}>
          {!callOnly && <button onClick={() => go(() => onDm?.(id))} aria-label={st.message ?? "رسالة"} data-testid="profile-dm" style={roundBtn("#d4af37")}>💬</button>}
          <button onClick={() => go(() => onCall?.(id, false))} aria-label={st.voice_call ?? "اتصال"} data-testid="profile-call" style={roundBtn("#22c55e")}>📞</button>
          <button onClick={() => go(() => onCall?.(id, true))} aria-label={st.video_call ?? "مكالمة فيديو"} data-testid="profile-video" style={roundBtn("#3b82f6")}>🎥</button>
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 10, paddingBottom: 12 }}>
          {["host", "invite"].map(kind => (
            <button key={kind} type="button" data-testid={kind === "host" ? "profile-host" : "profile-add-friend"}
              onClick={() => go(() => sendInvite(id, kind))}
              style={{ padding: "8px 14px", borderRadius: 999, border: `1px solid ${GOLD}55`, background: `${GOLD}18`, color: GOLD, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              {kind === "host" ? "استضافة" : "إضافة صديق"}
            </button>
          ))}
        </div>
        {msg && <p role="status" style={{ margin: "0 0 8px", fontSize: 12, color: "#f59e0b", textAlign: "center" }}>{msg}</p>}
        {row(st.name ?? "الاسم", open.name)}
        {open.tel.map((t, k) => <div key={k}>{row(st.phone ?? "الرقم", t)}</div>)}
        {row(st.email ?? "الإيميل", open.email)}
        <label style={{ color: "#888", fontSize: 13, margin: "12px 0 4px" }}>{st.city ?? "المدينة"}</label>
        <input defaultValue={open.city ?? ""} onBlur={e => update(open, { city: e.target.value.trim() })} dir="auto" data-testid="input-contact-city" style={input} />
        <label style={{ color: "#888", fontSize: 13, margin: "12px 0 4px" }}>ID {st.account ?? "الحساب"}</label>
        <input defaultValue={open.accountId ?? ""} onBlur={e => update(open, { accountId: e.target.value.trim() })} dir="ltr" data-testid="input-contact-id" style={input} />
        <p style={{ margin: "6px 0 0", color: "#666", fontSize: 11 }}>{st.contact_local_note ?? "جهة الاتصال خاصة بحسابك فقط، ما كيشوفها حد."}</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, ...style }}>
      {deleteDialog}

      {!callOnly && <div style={{ margin: "0 14px 8px" }}>
        <button onClick={() => setShowPrivacy(v => !v)} aria-expanded={showPrivacy} data-testid="button-privacy-toggle"
          style={{ width: "100%", textAlign: "start", padding: "10px 12px", borderRadius: 12, border: `1px solid ${GOLD}33`, background: "#161616", color: GOLD, fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
          🔒 {st.privacy_title ?? "الخصوصية والمشاركة"}
        </button>
        {showPrivacy && (
          <div data-testid="privacy-section" style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
            <section data-testid="section-personal" style={card}>
              <h4 style={h4}>1 · {st.sec_personal ?? "المعلومات الشخصية"}</h4>
              <p style={note}>{st.always_visible ?? "ديما باينين: الاسم الكامل، أيقونة البروفايل، الشاشة الخلفية."}</p>
              {[["status", st.p_status ?? "الحالة الاجتماعية"], ["phone", st.p_phone ?? "رقم الهاتف"], ["email", st.p_email ?? "الإيميل"],
                ["gallery", st.p_gallery ?? "الكاليري"], ["posts", st.p_posts ?? "المنشورات"]].map(([k, label]) => (
                <label key={k} style={rowStyle}>
                  <span>{label}</span>
                  <input type="checkbox" role="switch" checked={!!privacy.personal[k]} data-testid={`toggle-${k}`} onChange={e => setPersonal(k, e.target.checked)} />
                </label>
              ))}
            </section>

            <section data-testid="section-direct" style={card}>
              <h4 style={h4}>2 · {st.sec_direct ?? "بين الاثنين - الرسائل والمكالمات"}</h4>
              <p style={note}>{st.direct_note ?? "رسائل، أوديو، صوت، فيديو: خدامين ديما بين طرفين فقط. ما فيهم والو اختياري."}</p>
            </section>

            {hasSection3Settings ? (
              <section data-testid="section-community" style={card}>
                <h4 style={h4}>3 · {st.sec_community ?? "الكومينوتي"}</h4>
              </section>
            ) : null}

            <section data-testid="section-manage-contacts" style={card}>
              <h4 style={h4}>{st.manage_contacts ?? "إدارة جهات الاتصال"}</h4>
              {contacts.length === 0 && <p style={note}>{st.no_contacts_yet ?? "لا توجد جهات اتصال بعد."}</p>}
              {contacts.map(c => (
                <div key={ckey(c)} style={{ ...rowStyle, borderTop: "1px solid #ffffff08", cursor: "default" }}>
                  <span>{c.name || c.tel[0]}</span>
                  <button type="button" onClick={() => { setDelText(""); setDeleting(c); }} data-testid="button-contact-delete"
                    style={{ background: "none", border: 0, color: "#ef4444", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>🗑 {st.delete_contact ?? "حذف جهة الاتصال"}</button>
                </div>
              ))}
            </section>

            <section data-testid="section-family" style={card}>
              <h4 style={h4}>4 · {st.sec_family ?? "الجماعية العائلية"}</h4>
              <label style={rowStyle}>
                <span>{st.family_enable ?? "تفعيل الجماعية العائلية"}</span>
                <input type="checkbox" role="switch" checked={privacy.family.enabled} data-testid="toggle-family" onChange={e => setFamily({ enabled: e.target.checked })} />
              </label>
              {privacy.family.enabled && <>
                {contacts.filter(c => privacy.family.members.includes(ckey(c))).map(c => (
                  <div key={ckey(c)} style={{ ...rowStyle, borderTop: "1px solid #ffffff08" }} data-testid="family-member">
                    <span>{c.name || c.tel[0]}</span>
                    <button onClick={() => setFamily({ members: privacy.family.members.filter(m => m !== ckey(c)) })} aria-label={st.remove ?? "Remove"}
                      style={{ background: "none", border: 0, color: "#f87171", cursor: "pointer", fontSize: 16 }}>×</button>
                  </div>
                ))}
                <button onClick={() => { setAdding(v => !v); setAddQ(""); }} data-testid="button-family-add"
                  style={{ ...roundBtn(GOLD), width: 38, marginTop: 6 }} aria-label={st.add ?? "Add"}>+</button>
                {adding && (
                  <div data-testid="family-picker" style={{ marginTop: 8 }}>
                    <input value={addQ} onChange={e => setAddQ(e.target.value)} dir="auto" placeholder={st.search_contacts ?? "Search…"} style={{ ...input, padding: "8px 10px", fontSize: 14 }} />
                    {contacts.length === 0 && <p style={note}>{st.no_contacts_yet ?? "حتى كونطاكت بعد. اختار جهات الاتصال من الهاتف."}</p>}
                    {contacts.filter(c => !privacy.family.members.includes(ckey(c)) &&
                      (!addQ.trim() || c.name.toLowerCase().includes(addQ.trim().toLowerCase()) || ckey(c).includes(digits(addQ) || "\u0000"))).map(c => (
                      <button key={ckey(c)} onClick={() => { if (setFamily({ members: [...privacy.family.members, ckey(c)] })) setAdding(false); }} data-testid="family-candidate"
                        style={{ display: "flex", justifyContent: "space-between", width: "100%", background: "none", border: 0, color: "#fff", padding: "8px 4px", cursor: "pointer", fontSize: 14 }}>
                        <span>{c.name || "—"}</span><span dir="ltr" style={{ color: "#888", fontSize: 12 }}>{c.tel[0]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>}
            </section>
          </div>
        )}
      </div>}

      {((loaded && contacts.length === 0) || addMode) && (
        <div style={{ margin: "4px 14px 10px", padding: 14, borderRadius: 16, background: `linear-gradient(135deg, ${GOLD}22, #161616 70%)`, border: `1px solid ${GOLD}33` }}>
          <p style={{ margin: "0 0 10px", color: "#aaa", fontSize: 12, lineHeight: 1.5 }}>
            {st.contacts_private_desc ?? "جهات الاتصال خاصة بحسابك فقط، محفوظة فحسابك وما كيشوفها حد."}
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

      <div data-testid="owner-card" style={{ margin: "0 14px 10px", padding: 14, borderRadius: 16, background: "#161616", border: `1px solid ${GOLD}22`,
        display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 62, height: 62, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800, fontSize: 20, overflow: "hidden",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{profile.photo ? <img src={profile.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(profile.name)}</div>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, color: "#fff", fontWeight: 800, fontSize: 18, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{profile.name || "—"}</p>
          <p style={{ margin: "2px 0 0", color: "#5eead4", fontSize: 13 }}>● {st.online_now ?? "متصل الآن"}</p>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 18px 0", color: "#ddd", fontSize: 13 }}>
        <span style={{ flex: 1 }}>{st.contact_book ?? "دفتر الاتصالات — مرتب حسب الألفبائية أ-ي"}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: `${GOLD}22`, color: GOLD, borderRadius: 8, padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>
          <Link2 size={13} />{st.private_to_account ?? "خاص بحسابك"}</span>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "0 8px 12px" }}>
        {contacts.length > 0 && shown.length === 0 && <p style={{ color: "#555", fontSize: 13, textAlign: "center", marginTop: 20 }}>{st.no_contacts ?? "—"}</p>}
        {shown.map((c, i) => {
          const tel = c.tel[0];
          const num = digits(tel);
          const letter = letterOf(c.name);
          const header = i === 0 || letterOf(shown[i - 1].name) !== letter;
          const id = (c.accountId || "").trim();
          // The ID is what identifies the account. Without one, the buttons open the profile to enter it.
          const act = (e, fn) => { e.stopPropagation(); if (!id) { setOpen(c); setMsg(st.contact_need_id ?? "دخل ID الحساب باش تخدم الأزرار"); return; } fn(id); };
          const iconBtn = (label, color, onClick, Icon, tid) => (
            <button key={tid} onClick={onClick} aria-label={label} title={label} data-testid={`${tid}-${i}`}
              style={{ width: 34, height: 34, borderRadius: 9, border: `1px solid ${color}77`, background: "transparent", color, display: "flex",
                alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, flexShrink: 0 }}><Icon size={16} /></button>
          );
          return (
            <div key={num + i}>
              {header && <p style={{ margin: "14px 10px 2px", color: GOLD, fontWeight: 800, fontSize: 18 }} data-testid="letter-header">{letter}</p>}
              <div role="button" tabIndex={0} onClick={() => setOpen(c)} onKeyDown={e => { if (e.key === "Enter") setOpen(c); }} data-testid={`contact-row-${i}`}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 8px", borderBottom: "1px solid #ffffff10", cursor: "pointer" }}>
                <div style={{ width: 50, height: 50, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800,
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>{c.photo ? <img src={c.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(c.name)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, color: "#fff", fontWeight: 800, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name || "—"}</p>
                  <p dir="ltr" style={{ margin: "2px 0 0", color: "#999", fontSize: 12, textAlign: "start" }}>{tel}</p>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {!callOnly && iconBtn(st.message ?? "رسالة", GOLD, e => act(e, u => onDm?.(u)), MessageCircle, "button-dm")}
                  {iconBtn(st.voice_call ?? "اتصال", GOLD, e => act(e, u => onCall?.(u, false)), Phone, "button-call")}
                  {iconBtn(st.video_call ?? "مكالمة فيديو", GOLD, e => act(e, u => onCall?.(u, true)), Video, "button-video")}
                  {!callOnly && iconBtn(st.voice_message ?? "Voice message", GOLD, e => act(e, u => onDm?.(u)), Mic, "button-voice")}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
