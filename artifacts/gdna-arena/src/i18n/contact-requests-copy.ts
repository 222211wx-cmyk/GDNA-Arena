import type { LangChoice } from "@/contexts/LangContext";

// Message Request / Invite a Friend copy. Keys are prefixed cr_ so they never override existing messenger copy.
type Copy = Record<string, string>;
const ar: Copy = {
  cr_invite: "دعوة صديق", cr_kind_invite: "دعوة صديق", cr_kind_message: "طلب مراسلة", cr_kind_call: "طلب مكالمة", cr_kind_host: "دعوة استضافة",
  cr_hint: "لا تفتح محادثة مباشرة. يصله الطلب ويختار: رد، قبول، رفض، سبام أو حظر.",
  cr_placeholder: "رسالة قصيرة (اختياري)", cr_send_request: "إرسال الطلب", cr_cancel: "إلغاء", cr_close: "إغلاق",
  cr_sent: "تم إرسال الطلب", cr_accepted: "تمت الإضافة كجهة اتصال", cr_already: "جهة اتصال بالفعل", cr_blocked: "أنت حاظر هذا المواطن",
  cr_error: "تعذر الإرسال، حاول مرة أخرى",
  cr_reply: "رد", cr_accept: "قبول", cr_reject: "رفض", cr_spam: "سبام", cr_block: "حظر", cr_send: "إرسال",
  cr_block_confirm: "حظر هذا الحساب؟ سيُحذف من جهات الاتصال ولن يصلك منه شيء.",
  cr_replied: "تم الرد", cr_you_replied: "ردّيت", cr_they_replied: "رد عليك", cr_reply_placeholder: "اكتب ردك",
  cr_pending: "في الانتظار", cr_received: "دعوات وصلتني", cr_sent_list: "دعوات أرسلتها",
};
const en: Copy = {
  cr_invite: "Invite a Friend", cr_kind_invite: "Friend invite", cr_kind_message: "Message request", cr_kind_call: "Call request", cr_kind_host: "Hosting invite",
  cr_hint: "No chat opens yet. They get your request and choose: Reply, Accept, Reject, Spam or Block.",
  cr_placeholder: "Short message (optional)", cr_send_request: "Send request", cr_cancel: "Cancel", cr_close: "Close",
  cr_sent: "Request sent", cr_accepted: "Added as a contact", cr_already: "Already a contact", cr_blocked: "You blocked this citizen",
  cr_error: "Could not send, try again",
  cr_reply: "Reply", cr_accept: "Accept", cr_reject: "Reject", cr_spam: "Spam", cr_block: "Block", cr_send: "Send",
  cr_block_confirm: "Block this account? It is removed from your contacts and can't reach you.",
  cr_replied: "Replied", cr_you_replied: "You replied", cr_they_replied: "Replied", cr_reply_placeholder: "Write your reply",
  cr_pending: "Pending", cr_received: "Received requests", cr_sent_list: "Sent requests",
};
const fr: Copy = {
  cr_invite: "Inviter un ami", cr_kind_invite: "Invitation d'ami", cr_kind_message: "Demande de message", cr_kind_call: "Demande d'appel", cr_kind_host: "Invitation d'hébergement",
  cr_hint: "Aucune discussion ne s'ouvre. La personne reçoit la demande et choisit : Répondre, Accepter, Refuser, Spam ou Bloquer.",
  cr_placeholder: "Message court (facultatif)", cr_send_request: "Envoyer la demande", cr_cancel: "Annuler", cr_close: "Fermer",
  cr_sent: "Demande envoyée", cr_accepted: "Ajouté aux contacts", cr_already: "Déjà dans vos contacts", cr_blocked: "Vous avez bloqué ce citoyen",
  cr_error: "Envoi impossible, réessayez",
  cr_reply: "Répondre", cr_accept: "Accepter", cr_reject: "Refuser", cr_spam: "Spam", cr_block: "Bloquer", cr_send: "Envoyer",
  cr_block_confirm: "Bloquer ce compte ? Il sera retiré de vos contacts et ne pourra plus vous joindre.",
  cr_replied: "Réponse envoyée", cr_you_replied: "Vous avez répondu", cr_they_replied: "A répondu", cr_reply_placeholder: "Écrivez votre réponse",
  cr_pending: "En attente", cr_received: "Demandes reçues", cr_sent_list: "Demandes envoyées",
};
const es: Copy = {
  cr_invite: "Invitar a un amigo", cr_kind_invite: "Invitación de amistad", cr_kind_message: "Solicitud de mensaje", cr_kind_call: "Solicitud de llamada", cr_kind_host: "Invitación de alojamiento",
  cr_hint: "No se abre ningún chat. Recibe tu solicitud y elige: Responder, Aceptar, Rechazar, Spam o Bloquear.",
  cr_placeholder: "Mensaje corto (opcional)", cr_send_request: "Enviar solicitud", cr_cancel: "Cancelar", cr_close: "Cerrar",
  cr_sent: "Solicitud enviada", cr_accepted: "Añadido a contactos", cr_already: "Ya es un contacto", cr_blocked: "Has bloqueado a este ciudadano",
  cr_error: "No se pudo enviar, inténtalo de nuevo",
  cr_reply: "Responder", cr_accept: "Aceptar", cr_reject: "Rechazar", cr_spam: "Spam", cr_block: "Bloquear", cr_send: "Enviar",
  cr_block_confirm: "¿Bloquear esta cuenta? Se quitará de tus contactos y no podrá contactarte.",
  cr_replied: "Respondido", cr_you_replied: "Respondiste", cr_they_replied: "Respondió", cr_reply_placeholder: "Escribe tu respuesta",
  cr_pending: "Pendiente", cr_received: "Solicitudes recibidas", cr_sent_list: "Solicitudes enviadas",
};
const de: Copy = {
  cr_invite: "Freund einladen", cr_kind_invite: "Freundschaftseinladung", cr_kind_message: "Nachrichtenanfrage", cr_kind_call: "Anrufanfrage", cr_kind_host: "Gastgeber-Einladung",
  cr_hint: "Es öffnet sich kein Chat. Die Person erhält die Anfrage und wählt: Antworten, Annehmen, Ablehnen, Spam oder Blockieren.",
  cr_placeholder: "Kurze Nachricht (optional)", cr_send_request: "Anfrage senden", cr_cancel: "Abbrechen", cr_close: "Schließen",
  cr_sent: "Anfrage gesendet", cr_accepted: "Als Kontakt hinzugefügt", cr_already: "Bereits ein Kontakt", cr_blocked: "Du hast diese Person blockiert",
  cr_error: "Senden fehlgeschlagen, bitte erneut versuchen",
  cr_reply: "Antworten", cr_accept: "Annehmen", cr_reject: "Ablehnen", cr_spam: "Spam", cr_block: "Blockieren", cr_send: "Senden",
  cr_block_confirm: "Dieses Konto blockieren? Es wird aus deinen Kontakten entfernt und kann dich nicht mehr erreichen.",
  cr_replied: "Beantwortet", cr_you_replied: "Du hast geantwortet", cr_they_replied: "Hat geantwortet", cr_reply_placeholder: "Antwort schreiben",
  cr_pending: "Ausstehend", cr_received: "Erhaltene Anfragen", cr_sent_list: "Gesendete Anfragen",
};

// Contacts screens: [ar, en, fr, es, de]. Existing messenger copy wins over these (see Messenger.tsx merge order).
const X: Record<string, [string, string, string, string, string]> = {
  cr_spam_done: ["تم الإبلاغ كسبام", "Reported as spam", "Signalé comme spam", "Denunciado como spam", "Als Spam gemeldet"],
  cr_rejected: ["تم رفض الطلب", "Request rejected", "Demande refusée", "Solicitud rechazada", "Anfrage abgelehnt"],
  cr_translate: ["ترجمة", "Translate", "Traduire", "Traducir", "Übersetzen"],
  cr_translate_fail: ["تعذرت الترجمة", "Translation unavailable", "Traduction indisponible", "Traducción no disponible", "Übersetzung nicht verfügbar"],
  my_contacts_tab: ["جهات اتصالي", "My contacts", "Mes contacts", "Mis contactos", "Meine Kontakte"],
  add_friend_tab: ["إضافة صديق", "Add friend", "Ajouter un ami", "Añadir amigo", "Freund hinzufügen"],
  invite_friend_tab: ["دعوة صديق", "Invite a Friend", "Inviter un ami", "Invitar a un amigo", "Freund einladen"],
  invite_howto: ["افتح بروفايل المواطن واضغط «دعوة صديق». إن قبل أصبح جهة اتصال عند الطرفين.", "Open a citizen's profile and tap Invite a Friend. If they accept, you are contacts on both sides.", "Ouvrez le profil d'un citoyen et touchez Inviter un ami. S'il accepte, vous êtes contacts des deux côtés.", "Abre el perfil de un ciudadano y toca Invitar a un amigo. Si acepta, sois contactos los dos.", "Öffne ein Bürgerprofil und tippe auf Freund einladen. Bei Annahme seid ihr beide Kontakte."],
  invite_browse: ["فتح المواطنين لاختيار بروفايل", "Browse citizens", "Parcourir les citoyens", "Ver ciudadanos", "Bürger durchsuchen"],
  no_invites: ["لا توجد دعوات.", "No requests.", "Aucune demande.", "Sin solicitudes.", "Keine Anfragen."],
  action_failed: ["فشلت العملية", "Action failed", "Échec de l'action", "Acción fallida", "Aktion fehlgeschlagen"],
  cancel: ["إلغاء", "Cancel", "Annuler", "Cancelar", "Abbrechen"],
  privacy_title: ["الخصوصية والمشاركة", "Privacy and sharing", "Confidentialité et partage", "Privacidad y compartir", "Datenschutz und Teilen"],
  privacy_confirm: ["متأكد أنك تريد المشاركة؟", "Sure you want to share?", "Sûr de vouloir partager ?", "¿Seguro que quieres compartir?", "Wirklich teilen?"],
  contacts_private_desc: ["جهات الاتصال خاصة بحسابك فقط ولا يراها أحد.", "Contacts are private to your account; nobody else sees them.", "Les contacts sont privés à votre compte ; personne d'autre ne les voit.", "Los contactos son privados de tu cuenta; nadie más los ve.", "Kontakte gehören nur deinem Konto; niemand sonst sieht sie."],
  private_to_account: ["خاص بحسابك", "Private to your account", "Privé à votre compte", "Privado de tu cuenta", "Nur für dein Konto"],
  contact_book: ["دفتر الاتصالات — أبجدي", "Contact book, A–Z", "Carnet de contacts, A–Z", "Agenda, A–Z", "Kontaktbuch, A–Z"],
  contact_local_note: ["جهة الاتصال خاصة بحسابك فقط.", "This contact is private to your account.", "Ce contact est privé à votre compte.", "Este contacto es privado de tu cuenta.", "Dieser Kontakt gehört nur deinem Konto."],
  contact_only_note: ["حذف جهة الاتصال فقط: المحادثة تبقى.", "Delete contact only: the chat stays.", "Supprimer le contact seul : la discussion reste.", "Solo borrar el contacto: el chat se queda.", "Nur Kontakt löschen: der Chat bleibt."],
  contact_and_chat_note: ["حذف جهة الاتصال والمحادثة (اكتب «حذف»)", "Delete contact and chat (type “delete”)", "Supprimer contact et discussion (tapez « supprimer »)", "Borrar contacto y chat (escribe «eliminar»)", "Kontakt und Chat löschen („löschen“ eingeben)"],
  delete_contact: ["حذف جهة الاتصال", "Delete contact", "Supprimer le contact", "Borrar contacto", "Kontakt löschen"],
  delete_contact_only: ["حذف جهة الاتصال فقط (المحادثة تبقى)", "Delete contact only (chat stays)", "Contact seul (la discussion reste)", "Solo contacto (el chat se queda)", "Nur Kontakt (Chat bleibt)"],
  delete_contact_chat_me: ["جهة الاتصال والمحادثة، لي فقط", "Contact and chat, for me only", "Contact et discussion, pour moi seul", "Contacto y chat, solo para mí", "Kontakt und Chat, nur für mich"],
  delete_contact_chat_all: ["جهة الاتصال والمحادثة، للجميع (الطرفان)", "Contact and chat, for everyone (both sides)", "Contact et discussion, pour tous (les deux côtés)", "Contacto y chat, para todos (ambos)", "Kontakt und Chat, für alle (beide Seiten)"],
  no_contacts_yet: ["لا جهات اتصال بعد. اختر من هاتفك.", "No contacts yet. Pick some from your phone.", "Aucun contact. Choisissez-en depuis votre téléphone.", "Aún sin contactos. Elige del teléfono.", "Noch keine Kontakte. Wähle aus deinem Telefon."],
  contact_share_failed: ["تعذر جلب جهات الاتصال.", "Could not read contacts.", "Lecture des contacts impossible.", "No se pudieron leer los contactos.", "Kontakte konnten nicht gelesen werden."],
  contact_need_id: ["أدخل معرّف الحساب لتعمل الأزرار", "Enter the account ID to enable the buttons", "Saisissez l'ID du compte pour activer les boutons", "Introduce el ID de cuenta para activar los botones", "Konto-ID eingeben, um die Tasten zu aktivieren"],
  pick_contacts: ["عرض جهات الاتصال", "Show contacts", "Afficher les contacts", "Mostrar contactos", "Kontakte anzeigen"],
  online_now: ["متصل الآن", "Online now", "En ligne", "En línea", "Jetzt online"],
  name: ["الاسم", "Name", "Nom", "Nombre", "Name"],
  phone: ["الرقم", "Number", "Numéro", "Número", "Nummer"],
  city: ["المدينة", "City", "Ville", "Ciudad", "Stadt"],
  email: ["البريد", "Email", "E-mail", "Correo", "E-Mail"],
  account: ["الحساب", "Account", "Compte", "Cuenta", "Konto"],
  always_visible: ["دائما ظاهر: الاسم، صورة البروفايل، الخلفية.", "Always visible: name, profile icon, background.", "Toujours visibles : nom, icône de profil, arrière-plan.", "Siempre visibles: nombre, icono de perfil, fondo.", "Immer sichtbar: Name, Profilsymbol, Hintergrund."],
  direct_note: ["رسائل، صوت، فيديو: دائما بين طرفين فقط.", "Messages, audio, video: always between two people only.", "Messages, audio, vidéo : toujours entre deux personnes seulement.", "Mensajes, audio, vídeo: siempre solo entre dos personas.", "Nachrichten, Audio, Video: immer nur zwischen zwei Personen."],
  sec_community: ["المجتمع", "Community", "Communauté", "Comunidad", "Community"],
  sec_direct: ["بين اثنين: رسائل ومكالمات", "Between two: messages and calls", "Entre deux : messages et appels", "Entre dos: mensajes y llamadas", "Zu zweit: Nachrichten und Anrufe"],
  sec_family: ["الجماعة العائلية", "Family group", "Groupe familial", "Grupo familiar", "Familiengruppe"],
  sec_personal: ["المعلومات الشخصية", "Personal info", "Infos personnelles", "Datos personales", "Persönliche Daten"],
  family_enable: ["تفعيل الجماعة العائلية", "Enable family group", "Activer le groupe familial", "Activar grupo familiar", "Familiengruppe aktivieren"],
  p_email: ["البريد", "Email", "E-mail", "Correo", "E-Mail"],
  p_gallery: ["المعرض", "Gallery", "Galerie", "Galería", "Galerie"],
  p_phone: ["رقم الهاتف", "Phone number", "Numéro de téléphone", "Teléfono", "Telefonnummer"],
  p_posts: ["المنشورات", "Posts", "Publications", "Publicaciones", "Beiträge"],
  p_status: ["الحالة الاجتماعية", "Status", "Statut", "Estado", "Status"],
  search_contacts: ["بحث…", "Search…", "Rechercher…", "Buscar…", "Suchen…"],
};
const ary: Copy = {
  cr_invite: "عيّط لصاحبك", cr_kind_invite: "دعوة صديق", cr_kind_message: "طلب مراسلة", cr_kind_call: "طلب مكالمة", cr_kind_host: "دعوة استضافة",
  cr_hint: "ما غاديش تتحل محادثة مباشرة. كيوصلو الطلب وهو يختار: جاوب، قبل، رفض، سبام ولا بلوكي.",
  cr_placeholder: "رسالة قصيرة (اختياري)", cr_send_request: "صيفط الطلب", cr_cancel: "إلغاء", cr_close: "سدّ",
  cr_sent: "تصيفط الطلب", cr_accepted: "تزاد كجهة اتصال", cr_already: "راه جهة اتصال", cr_blocked: "راك بلوكيتي هاد المواطن",
  cr_error: "ما تصيفطش، عاود جرب",
  cr_reply: "جاوب", cr_accept: "قبل", cr_reject: "رفض", cr_spam: "سبام", cr_block: "بلوكي", cr_send: "صيفط",
  cr_block_confirm: "تبلوكي هاد الحساب؟ غادي يتحيد من جهات الاتصال وما يبقاش يوصلك.",
  cr_replied: "تجاوب", cr_you_replied: "جاوبتي", cr_they_replied: "جاوبك", cr_reply_placeholder: "كتب جوابك",
  cr_pending: "كيتسنى", cr_received: "الطلبات اللي جاتني", cr_sent_list: "الطلبات اللي صيفطت",
  cr_spam_done: "تبلّغ كسبام", cr_rejected: "تّرفض الطلب",
  cr_translate: "ترجم", cr_translate_fail: "ما تترجمتش",
  my_contacts_tab: "جهات اتصالي", add_friend_tab: "زيد صاحب", invite_friend_tab: "عيّط لصاحبك",
  invite_howto: "حل بروفايل المواطن وكليكي على «عيّط لصاحبك». إلا قبل، كتولو جهات اتصال بجوج.",
  invite_browse: "شوف المواطنين", no_invites: "ما كاين حتى طلب.", action_failed: "ما نجحاتش العملية", cancel: "إلغاء",
};
const zgh: Copy = {
  cr_invite: "Ṭṭef-d amdakkel", cr_kind_invite: "Tuccḍa n umdakkel", cr_kind_message: "Asuter n tizlatin", cr_kind_call: "Asuter n usiwel",
  cr_hint: "Ur ittwaldi ara usnulfu. Ad yawi asuter-ik, ad ixtar: Err, Qbel, Agi, Spam neɣ Sewḥel.",
  cr_placeholder: "Izen amecṭuḥ (tinaẓur)", cr_send_request: "Azen asuter", cr_cancel: "Sefsex", cr_close: "Mdel",
  cr_sent: "Yettwazen usuter", cr_accepted: "Yettwarna d anermas", cr_already: "Yella d anermas", cr_blocked: "Tesweḥleḍ aselmad-agi",
  cr_error: "Ulac azen, ɛreḍ tikkelt-nniḍen",
  cr_reply: "Err", cr_accept: "Qbel", cr_reject: "Agi", cr_spam: "Spam", cr_block: "Sewḥel", cr_send: "Azen",
  cr_block_confirm: "Ad tesweḥleḍ amiḍan-agi? Ad yettwakkes seg inermasen-ik.",
  cr_replied: "Yettwaru", cr_you_replied: "Terriḍ", cr_they_replied: "Yerra", cr_reply_placeholder: "Aru tiririt-ik",
  cr_pending: "Yettṛaju", cr_received: "Isuturen i d-yusan", cr_sent_list: "Isuturen i d-uzneɣ",
  cr_spam_done: "Yettwableɣ d spam", cr_rejected: "Yettwagi usuter",
  cr_translate: "Suqqel", cr_translate_fail: "Ur tezmir ara tsuqqelt",
  my_contacts_tab: "Inermasen-iw", add_friend_tab: "Rnu amdakkel", invite_friend_tab: "Ṭṭef-d amdakkel",
  invite_howto: "Ldi amaɣnu n unaẓur sakin sit ɣef «Ṭṭef-d amdakkel». Ma yeqbel, ad tilim d inermasen.",
  invite_browse: "Wali inaẓuren", no_invites: "Ulac asuter.", action_failed: "Ur teddi ara tigawt", cancel: "Sefsex",
};
const IDX: Record<string, number> = { ar: 0, en: 1, fr: 2, es: 3, de: 4, ary: 0, zgh: 2 };
const ALL: Record<string, Copy> = { ar, en, fr, es, de, ary, zgh };
export const contactRequestCopy = (lang: LangChoice): Copy => {
  const i = IDX[lang] ?? 1;
  const extra = Object.fromEntries(Object.entries(X).map(([k, v]) => [k, v[i]]));
  // Darija layers over Arabic, Amazigh over French, so unfinished keys never show another script.
  const base = lang === "ary" ? ar : lang === "zgh" ? fr : {};
  return { ...en, ...extra, ...base, ...(ALL[lang] ?? {}) };
};

/** cr_* keys must always come from this file, never from the older messenger copy. */
export const crOnly = (lang: LangChoice): Copy => Object.fromEntries(Object.entries(contactRequestCopy(lang)).filter(([k]) => k.startsWith("cr_")));
