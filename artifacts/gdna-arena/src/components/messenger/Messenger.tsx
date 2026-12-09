// الملف: artifacts/gdna-arena/src/components/messenger/Messenger.tsx
import React, { useEffect, useState } from 'react';
type Visibility = 'public' | 'private';
type PrivacyField = { value: string; visibility: Visibility };
type Contact = { id: string; name: string; phone: string };
export default function Messenger() {
  const [active, setActive] = useState<'discussions' | 'actus' | 'appels' | 'communautes' | 'parametres'>('discussions');
  const [query, setQuery] = useState('');
  const [phoneContacts, setPhoneContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [myProfile, setMyProfile] = useState<Record<'name' | 'phone' | 'city' | 'accountId', PrivacyField>>({
    name: { value: '', visibility: 'private' },
    phone: { value: '', visibility: 'private' },
    city: { value: '', visibility: 'private' },
    accountId: { value: '', visibility: 'private' },
  });
  useEffect(() => { const saved = localStorage.getItem('myProfile_privacy'); if (saved) setMyProfile(JSON.parse(saved)); }, []);
  const saveMyProfile = () => { localStorage.setItem('myProfile_privacy', JSON.stringify(myProfile)); alert('تم الحفظ عندك فقط - بلا سيرفر - بلا مطور'); };
  const setField = (key: keyof typeof myProfile, value: string) => setMyProfile(p => ({ ...p, [key]: { ...p[key], value } }));
  const setVisibility = (key: keyof typeof myProfile, visibility: Visibility) => setMyProfile(p => ({ ...p, [key]: { ...p[key], visibility } }));
  const loadPhoneContacts = async () => {
    try {
      // @ts-ignore
      if (!('contacts' in navigator)) { alert('هاتفك ما كيدعمش الجلب التلقائي'); return; }
      // @ts-ignore
      const list = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      setPhoneContacts(list.map((c: any, i: number) => ({ id: `phone-${i}`, name: c.name?.[0] || 'بدون اسم', phone: c.tel?.[0] || '' })));
    } catch { console.log('المستخدم رفض - احترام الخصوصية'); }
  };
  const openChat = (c: Contact) => { setActive('discussions'); alert(`فتح محادثة مع ${c.name}`); };
  const startCall = (c: Contact, type: 'audio' | 'video') => { alert(`${type} مع ${c.name}`); };
  const startVoice = (c: Contact) => { alert(`رسالة صوتية لـ ${c.name}`); };
  return (
    <div style={s.app}>
      <div style={s.searchWrap}><div style={s.searchBox}><span style={{ padding: '0 10px' }}>🔍</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="بحث..." style={s.input} /><button onClick={() => setActive('discussions')} style={s.plusBtn}>+</button></div></div>
      <div style={s.toolbar}><button style={s.toolBtn}>☰</button><button style={s.toolBtn}>←</button><button style={s.toolBtn} onClick={() => setActive('parametres')}>🌐</button><button style={s.toolBtn}>→</button><button style={s.toolBtn}>⋮</button></div>
      <div style={s.content}>
        {active === 'discussions' && !selectedContact && (<div><button onClick={loadPhoneContacts} style={s.contactBtn}>📱 جهات اتصالي من هاتفي</button>{phoneContacts.length === 0 && <p style={s.empty}>كليكي على جهات اتصالي - غادي يبانو غير الأسماء</p>}{phoneContacts.filter(c => c.name.includes(query)).map(c => (<div key={c.id} onClick={() => setSelectedContact(c)} style={s.row}><span style={s.avatar}>{c.name.slice(0, 2).toUpperCase()}</span><b style={{ flex: 1 }}>{c.name}</b><button onClick={e => { e.stopPropagation(); openChat(c); }}>💬</button><button onClick={e => { e.stopPropagation(); startCall(c, 'audio'); }}>📞</button><button onClick={e => { e.stopPropagation(); startCall(c, 'video'); }}>🎥</button><button onClick={e => { e.stopPropagation(); startVoice(c); }}>🎙️</button></div>))}</div>)}
        {selectedContact && (<div style={{ padding: 16 }}><button onClick={() => setSelectedContact(null)}>← رجوع</button><div style={{ textAlign: 'center' }}><div style={{ ...s.avatar, width: 80, height: 80, fontSize: 28, margin: '16px auto' }}>{selectedContact.name.slice(0, 2).toUpperCase()}</div><h2>{selectedContact.name}</h2></div><div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}><button onClick={() => openChat(selectedContact)}>💬 رسالة</button><button onClick={() => startCall(selectedContact, 'audio')}>📞 أوديو</button><button onClick={() => startCall(selectedContact, 'video')}>🎥 فيديو</button></div><p style={s.note}>المعلومات الشخصية كتبان هنا غير إيلا صاحب البروفايل دارها عام. إيلا دارها بريفي كتبان 🔒 Privé.</p></div>)}
        {active === 'actus' && <div><p style={s.empty}>Actus - المنشورات الحقيقية ديالك هنا كما هما</p><button style={s.fab}>+ Nouveau post</button></div>}
        {active === 'appels' && <div><p style={s.empty}>Appels - سجل المكالمات الحقيقي هنا كما هو</p><button style={s.fab}>📞 اتصال</button></div>}
        {active === 'communautes' && <p style={s.empty}>Communautés - المجتمعات الحقيقية هنا كما هما</p>}
        {active === 'parametres' && (<div style={{ padding: 16 }}><h3>معلوماتي - أنا اللي كنقرر</h3>{(['name', 'phone', 'city', 'accountId'] as const).map(key => (<div key={key} style={s.privacyCard}><span>{key === 'name' ? 'الاسم' : key === 'phone' ? 'الرقم' : key === 'city' ? 'المدينة' : 'ID الحساب'}</span><input value={myProfile[key].value} onChange={e => setField(key, e.target.value)} placeholder="أنا اللي كنكتبها" style={s.privacyInput} /><div style={{ display: 'flex', gap: 8 }}><button onClick={() => setVisibility(key, 'public')} style={{ ...s.visBtn, background: myProfile[key].visibility === 'public' ? '#FFC107' : '#222', color: myProfile[key].visibility === 'public' ? '#000' : '#fff' }}>🌐 عام</button><button onClick={() => setVisibility(key, 'private')} style={{ ...s.visBtn, background: myProfile[key].visibility === 'private' ? '#FFC107' : '#222', color: myProfile[key].visibility === 'private' ? '#000' : '#fff' }}>🔒 بريفي</button></div></div>))}<button onClick={saveMyProfile} style={s.saveBtn}>💾 حفظ عندي - بلا سيرفر</button><p style={s.note}>المطور ما كيشوفش هاد المعلومات - كتتحفظ في هاتفك فقط</p></div>)}
      </div>
      <div style={s.bottomNav}><button onClick={() => { setActive('discussions'); setSelectedContact(null); }} style={s.navBtn(active === 'discussions')}>💬<span>Discussions</span></button><button onClick={() => setActive('actus')} style={s.navBtn(active === 'actus')}>📰<span>Actus</span></button><button onClick={() => setActive('appels')} style={s.navBtn(active === 'appels')}>📞<span>Appels</span></button><button onClick={() => setActive('communautes')} style={s.navBtn(active === 'communautes')}>👥<span>Communautés</span></button><button onClick={() => setActive('parametres')} style={s.navBtn(active === 'parametres')}>⚙️<span>Paramètres</span></button></div>
    </div>
  );
}
const s: any = {
  app: { width: '100%', height: '100dvh', background: '#000', color: '#fff', display: 'flex', flexDirection: 'column', overflow: 'hidden', margin: 0, padding: 0, direction: 'rtl' },
  searchWrap: { width: '100%', padding: '8px 0 4px 0', background: '#000', flexShrink: 0 },
  searchBox: { width: '80%', margin: '0 auto', height: 46, background: '#1a1a1a', border: '1.5px solid #FFC107', borderRadius: 22, display: 'flex', alignItems: 'center', overflow: 'hidden' },
  input: { flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: 15, minWidth: 0 },
  plusBtn: { width: 56, height: '100%', background: '#FFC107', color: '#000', fontSize: 28, fontWeight: 'bold', border: 'none', cursor: 'pointer' },
  toolbar: { width: '100%', height: 44, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 10px', background: '#000', borderBottom: '1px solid #222', flexShrink: 0, boxSizing: 'border-box' },
  toolBtn: { background: 'transparent', border: 'none', color: '#FFC107', fontSize: 20, cursor: 'pointer', width: 40, height: 36 },
  content: { flex: 1, overflowY: 'auto', width: '100%', position: 'relative' },
  row: { display: 'flex', alignItems: 'center', padding: 10, borderBottom: '1px solid #222', cursor: 'pointer', gap: 6 },
  avatar: { width: 40, height: 40, borderRadius: '50%', background: '#FFC107', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', flexShrink: 0 },
  contactBtn: { width: '90%', margin: '12px 5%', padding: 12, background: '#FFC107', color: '#000', borderRadius: 12, fontWeight: 'bold', border: 'none' },
  empty: { padding: 14, textAlign: 'center', color: '#888' },
  note: { fontSize: 12, color: '#888', textAlign: 'center', marginTop: 16 },
  fab: { position: 'fixed', bottom: 80, right: 16, background: '#FFC107', color: '#000', borderRadius: 28, padding: '12px 16px', border: 'none', fontWeight: 'bold' },
  privacyCard: { marginBottom: 14, border: '1px solid #222', borderRadius: 12, padding: 12 },
  privacyInput: { width: '100%', margin: '8px 0', padding: 10, background: '#1a1a1a', color: '#fff', border: '1px solid #333', borderRadius: 8, boxSizing: 'border-box' },
  visBtn: { flex: 1, padding: 8, borderRadius: 8, border: 'none', cursor: 'pointer' },
  saveBtn: { width: '100%', background: '#FFC107', color: '#000', padding: 14, borderRadius: 12, fontWeight: 'bold', border: 'none' },
  bottomNav: { width: '100%', height: 62, background: '#111', borderTop: '1px solid #222', display: 'flex', flexShrink: 0 },
  navBtn: (a: boolean) => ({ flex: 1, minWidth: 0, background: 'transparent', border: 'none', color: a ? '#FFC107' : '#999', fontSize: 18, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer' }),
};
