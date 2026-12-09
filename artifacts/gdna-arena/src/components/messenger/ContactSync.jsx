import { useState, useMemo } from "react";

// Contacts never leave the device: they live in localStorage under "gdna.contacts". No server.
const byName = (list) => [...list].sort((a, b) => (a.name || "\uffff").localeCompare(b.name || "\uffff", undefined, { sensitivity: "base" }));
export const CONTACTS_KEY = "gdna.contacts";
const OLD_KEY = (userId) => `gdna.linkedContacts.${userId ?? "anon"}`;

export function loadContacts(userId) {
  try {
    const cur = localStorage.getItem(CONTACTS_KEY);
    if (cur) return byName(JSON.parse(cur));
    const old = localStorage.getItem(OLD_KEY(userId));
    if (old) { localStorage.setItem(CONTACTS_KEY, old); localStorage.removeItem(OLD_KEY(userId)); return byName(JSON.parse(old)); }
  } catch {}
  return [];
}

// Privacy: private by default. Settings live on this device. Nothing is sent unless visibility is not "private",
// and then only what the toggles enable (see sharePayload).
export const PRIVACY_KEY = "gdna.contactPrivacy";
export const DEFAULT_PRIVACY = { visibility: "private", name: false, phone: false, photo: false, messages: false, calls: false };
export function loadPrivacy() {
  try { return { ...DEFAULT_PRIVACY, ...JSON.parse(localStorage.getItem(PRIVACY_KEY) || "{}") }; } catch { return { ...DEFAULT_PRIVACY }; }
}
export function sharePayload(p, profile = {}) {
  if (p.visibility === "private") return null;
  const out = { visibility: p.visibility };
  if (p.name) out.name = profile.name ?? null;
  if (p.phone) out.phone = profile.phone ?? null;
  if (p.photo) out.photo = profile.photo ?? null;
  if (p.messages) out.allowMessages = true;
  if (p.calls) out.allowCalls = true;
  return out;
}

const GOLD = "#d4af37";
const initials = (n) => (n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const digits = (s) => String(s || "").replace(/\D/g, "");

async function toDataUrl(blob) {
  if (!blob || blob.size > 40000) return "";
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => res(""); r.readAsDataURL(blob); });
}

const roundBtn = (color) => ({ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
  background: color + "22", color, border: 0, cursor: "pointer", fontSize: 16, flexShrink: 0 });

// "My contacts" tab: the browser's native Contact Picker asks the OS for permission. Once allowed,
// the list is shown sorted by name, with search. No server calls, no account linking, no SMS, tel: or WhatsApp links.
// Browsers without a picker get a plain name + number form. Nothing is sent to the server.
export default function ContactSync({ userId = /** @type {any} */ (undefined), st = {}, style = /** @type {any} */ ({}),
  onDm = /** @type {any} */ (undefined), onCall = /** @type {any} */ (undefined),
  profile = /** @type {any} */ ({}), onShare = /** @type {any} */ (undefined) }) {
  const [privacy, setPrivacy] = useState(loadPrivacy);
  const [showPrivacy, setShowPrivacy] = useState(false);

  function changePrivacy(patch) {
    if (!window.confirm(st.privacy_confirm ?? "واش متأكد بغيتي تشارك؟")) return;
    const next = { ...privacy, ...patch };
    try { localStorage.setItem(PRIVACY_KEY, JSON.stringify(next)); } catch {}
    setPrivacy(next);
    const payload = sharePayload(next, profile);
    if (payload) onShare?.(payload);
  }
  const [open, setOpen] = useState(/** @type {any} */ (null));
  const [contacts, setContacts] = useState(() => loadContacts(userId));
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const supported = typeof navigator !== "undefined" && !!navigator.contacts?.select;

  const save = (next) => {
    const sorted = byName(next);
    try { localStorage.setItem(CONTACTS_KEY, JSON.stringify(sorted)); } catch {}
    setContacts(sorted);
  };

  function update(c, patch) {
    const next = { ...c, ...patch };
    save(contacts.map(x => x === c ? next : x));
    setOpen(next);
  }

  async function pick() {
    setMsg("");
    try {
      const props = ["name", "tel", "email", "icon"];
      let picked;
      try { picked = await navigator.contacts.select(props, { multiple: true }); }
      catch (e) { if (e?.name === "AbortError") throw e; picked = await navigator.contacts.select(["name", "tel"], { multiple: true }); }
      const add = [];
      for (const c of picked) {
        if (!c.tel?.length) continue;
        add.push({ name: c.name?.[0] ?? "", tel: c.tel.slice(0, 5), email: c.email?.[0] ?? "", photo: await toDataUrl(c.icon?.[0]) });
      }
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
          <button onClick={() => go(() => onDm?.(id))} aria-label={st.message ?? "Message"} data-testid="profile-dm" style={roundBtn("#d4af37")}>💬</button>
          <button onClick={() => go(() => onCall?.(id, false))} aria-label={st.voice_call ?? "Call"} data-testid="profile-call" style={roundBtn("#22c55e")}>📞</button>
          <button onClick={() => go(() => onCall?.(id, true))} aria-label={st.video_call ?? "Video"} data-testid="profile-video" style={roundBtn("#3b82f6")}>🎥</button>
        </div>
        {msg && <p role="status" style={{ margin: "0 0 8px", fontSize: 12, color: "#f59e0b", textAlign: "center" }}>{msg}</p>}
        {row(st.name ?? "الاسم", open.name)}
        {open.tel.map((t, k) => <div key={k}>{row(st.phone ?? "الرقم", t)}</div>)}
        {row(st.email ?? "الإيميل", open.email)}
        <label style={{ color: "#888", fontSize: 13, margin: "12px 0 4px" }}>{st.city ?? "المدينة"}</label>
        <input defaultValue={open.city ?? ""} onBlur={e => update(open, { city: e.target.value.trim() })} dir="auto" data-testid="input-contact-city" style={input} />
        <label style={{ color: "#888", fontSize: 13, margin: "12px 0 4px" }}>ID {st.account ?? "الحساب"}</label>
        <input defaultValue={open.accountId ?? ""} onBlur={e => update(open, { accountId: e.target.value.trim() })} dir="ltr" data-testid="input-contact-id" style={input} />
        <p style={{ margin: "6px 0 0", color: "#666", fontSize: 11 }}>{st.contact_local_note ?? "كلشي كيتحفظ فهاتفك فقط."}</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, ...style }}>

      <div style={{ margin: "0 14px 8px" }}>
        <button onClick={() => setShowPrivacy(v => !v)} aria-expanded={showPrivacy} data-testid="button-privacy-toggle"
          style={{ width: "100%", textAlign: "start", padding: "10px 12px", borderRadius: 12, border: `1px solid ${GOLD}33`, background: "#161616", color: GOLD, fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
          🔒 {st.privacy_title ?? "الخصوصية والمشاركة"}
        </button>
        {showPrivacy && (
          <div data-testid="privacy-section" style={{ marginTop: 8, padding: 12, borderRadius: 12, background: "#161616", border: "1px solid #ffffff10" }}>
            <p style={{ margin: "0 0 6px", color: "#888", fontSize: 12 }}>{st.visibility ?? "مستوى الرؤية"}</p>
            {[["private", st.vis_private ?? "خاص - Private", st.vis_private_d ?? "غير أنا كنشوف كونطاكت ديالي"],
              ["contacts", st.vis_contacts ?? "جهات اتصالي فقط - Contacts Only", ""],
              ["public", st.vis_public ?? "عام - Public", st.vis_public_d ?? "أي مواطن يقدر يلقاني"]].map(([v, label, d]) => (
              <label key={v} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", color: "#fff", fontSize: 14, cursor: "pointer" }}>
                <input type="radio" name="contact-visibility" checked={privacy.visibility === v} data-testid={`radio-visibility-${v}`}
                  onChange={() => { if (privacy.visibility !== v) changePrivacy({ visibility: v }); }} />
                <span>{label}{d ? <small style={{ color: "#777" }}> — {d}</small> : null}</span>
              </label>
            ))}
            <p style={{ margin: "10px 0 6px", color: "#888", fontSize: 12 }}>{st.sharing ?? "اختيارات المشاركة"}</p>
            {[["name", st.share_name ?? "مشاركة الاسم"], ["phone", st.share_phone ?? "مشاركة الرقم"], ["photo", st.share_photo ?? "مشاركة الصورة"],
              ["messages", st.allow_messages ?? "السماح بالرسائل"], ["calls", st.allow_calls ?? "السماح بالمكالمات صوت / فيديو"]].map(([k, label]) => (
              <label key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", color: "#fff", fontSize: 14, cursor: "pointer" }}>
                <span>{label}</span>
                <input type="checkbox" role="switch" checked={!!privacy[k]} data-testid={`toggle-${k}`} onChange={e => changePrivacy({ [k]: e.target.checked })} />
              </label>
            ))}
            <p style={{ margin: "8px 0 0", color: "#666", fontSize: 11 }}>
              {privacy.visibility === "private" ? (st.privacy_none ?? "خاص: ما كيتبعت والو للسيرفر.") : (st.privacy_some ?? "كيتبعت غير اللي فعلتي.")}
            </p>
          </div>
        )}
      </div>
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
            <div key={num + i} role="button" tabIndex={0} onClick={() => setOpen(c)} onKeyDown={e => { if (e.key === "Enter") setOpen(c); }} data-testid={`contact-row-${i}`}
              style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 8px", borderBottom: "1px solid #ffffff08", cursor: "pointer" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: `${GOLD}22`, color: GOLD, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>{c.photo ? <img src={c.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(c.name)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name || "—"}</p>
                <p dir="ltr" style={{ margin: 0, color: "#888", fontSize: 12, textAlign: "start" }}>{tel}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
