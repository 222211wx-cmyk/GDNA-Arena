// Copy for the Discussions / Calls home pages, the page menus and the background picker.
// One language per entry: a language never falls back to another one's words.
export type HomeLang = "ar" | "en" | "fr" | "es" | "de";

const ar = {
  all: "الكل", incoming: "واردة", outgoing: "صادرة", missed: "فائتة",
  incomingAll: "الواردة", outgoingAll: "الصادرة", missedAll: "الفائتة",
  today: "اليوم", yesterday: "أمس", talkTime: "إجمالي مدة المكالمات",
  min: "د", sec: "ث",
  callIncoming: "مكالمة واردة", callOutgoing: "مكالمة صادرة", callMissed: "مكالمة فائتة", callNoAnswer: "مكالمة بلا رد",
  voice: "صوتية", video: "فيديو", voiceCall: "مكالمة صوتية", videoCall: "مكالمة فيديو", groupCall: "مكالمة جماعية",
  callLog: "سجل المكالمات", search: "بحث", newCall: "مكالمة جديدة", callSettings: "إعدادات المكالمات",
  privacy: "الخصوصية", clearLog: "حذف سجل المكالمات", clearLogTitle: "حذف سجل المكالمات كامل",
  filterIn: "المكالمات الواردة", filterOut: "المكالمات الصادرة", filterMissed: "المكالمات الفائتة", filterAll: "كل المكالمات",
  communities: "المجتمعات", members: "عضو", liveNow: "● مكالمة جماعية الآن", noLive: "لا مكالمة الآن",
  open: "فتح", join: "انضمام", createGroup: "إنشاء مجموعة", call: "اتصال", joinedToast: "تم الانضمام إلى المجتمع", logCleared: "تم حذف السجل",
  friendStart: "صديق — ابدأ المحادثة", userTap: "مستخدم — اضغط لبدء المراسلة", invite: "دعوة", inviteSent: "تم إرسال الدعوة",
  newMessage: "رسالة جديدة", contacts: "جهات الاتصال", addFriend: "إضافة صديق", inviteFriend: "دعوة صديق", settings: "الإعدادات",
  background: "لون الخلفية", bgNight: "ليلي", bgGraphite: "غرافيت", bgNavy: "أزرق داكن", bgForest: "أخضر داكن", bgWine: "عنابي",
  noMessages: "لا توجد محادثات بعد", unread: "غير مقروءة",
};
const en: typeof ar = {
  all: "All", incoming: "Incoming", outgoing: "Outgoing", missed: "Missed",
  incomingAll: "Incoming", outgoingAll: "Outgoing", missedAll: "Missed",
  today: "Today", yesterday: "Yesterday", talkTime: "Total talk time",
  min: "min", sec: "s",
  callIncoming: "Incoming call", callOutgoing: "Outgoing call", callMissed: "Missed call", callNoAnswer: "No answer",
  voice: "voice", video: "video", voiceCall: "Voice call", videoCall: "Video call", groupCall: "Group call",
  callLog: "Call log", search: "Search", newCall: "New call", callSettings: "Call settings",
  privacy: "Privacy", clearLog: "Clear call log", clearLogTitle: "Delete the whole call log",
  filterIn: "Incoming calls", filterOut: "Outgoing calls", filterMissed: "Missed calls", filterAll: "All calls",
  communities: "Communities", members: "members", liveNow: "● Group call live", noLive: "No call now",
  open: "Open", join: "Join", createGroup: "Create a group", call: "Call", joinedToast: "Joined the community", logCleared: "Log deleted",
  friendStart: "Friend — start chatting", userTap: "User — tap to message", invite: "Invite", inviteSent: "Invitation sent",
  newMessage: "New message", contacts: "Contacts", addFriend: "Add a friend", inviteFriend: "Invite a friend", settings: "Settings",
  background: "Background colour", bgNight: "Night", bgGraphite: "Graphite", bgNavy: "Navy", bgForest: "Forest", bgWine: "Wine",
  noMessages: "No conversations yet", unread: "unread",
};
const fr: typeof ar = {
  all: "Tous", incoming: "Reçus", outgoing: "Émis", missed: "Manqués",
  incomingAll: "Reçus", outgoingAll: "Émis", missedAll: "Manqués",
  today: "Aujourd’hui", yesterday: "Hier", talkTime: "Durée totale des appels",
  min: "min", sec: "s",
  callIncoming: "Appel reçu", callOutgoing: "Appel émis", callMissed: "Appel manqué", callNoAnswer: "Sans réponse",
  voice: "vocal", video: "vidéo", voiceCall: "Appel vocal", videoCall: "Appel vidéo", groupCall: "Appel de groupe",
  callLog: "Journal des appels", search: "Rechercher", newCall: "Nouvel appel", callSettings: "Réglages des appels",
  privacy: "Confidentialité", clearLog: "Effacer le journal", clearLogTitle: "Supprimer tout le journal des appels",
  filterIn: "Appels reçus", filterOut: "Appels émis", filterMissed: "Appels manqués", filterAll: "Tous les appels",
  communities: "Communautés", members: "membres", liveNow: "● Appel de groupe en cours", noLive: "Aucun appel en cours",
  open: "Ouvrir", join: "Rejoindre", createGroup: "Créer un groupe", call: "Appeler", joinedToast: "Communauté rejointe", logCleared: "Journal supprimé",
  friendStart: "Ami — démarrer la discussion", userTap: "Utilisateur — touchez pour écrire", invite: "Inviter", inviteSent: "Invitation envoyée",
  newMessage: "Nouveau message", contacts: "Contacts", addFriend: "Ajouter un ami", inviteFriend: "Inviter un ami", settings: "Paramètres",
  background: "Couleur de fond", bgNight: "Nuit", bgGraphite: "Graphite", bgNavy: "Bleu marine", bgForest: "Forêt", bgWine: "Bordeaux",
  noMessages: "Aucune conversation", unread: "non lus",
};
const es: typeof ar = {
  all: "Todas", incoming: "Recibidas", outgoing: "Realizadas", missed: "Perdidas",
  incomingAll: "Recibidas", outgoingAll: "Realizadas", missedAll: "Perdidas",
  today: "Hoy", yesterday: "Ayer", talkTime: "Duración total de llamadas",
  min: "min", sec: "s",
  callIncoming: "Llamada recibida", callOutgoing: "Llamada realizada", callMissed: "Llamada perdida", callNoAnswer: "Sin respuesta",
  voice: "voz", video: "vídeo", voiceCall: "Llamada de voz", videoCall: "Videollamada", groupCall: "Llamada grupal",
  callLog: "Registro de llamadas", search: "Buscar", newCall: "Nueva llamada", callSettings: "Ajustes de llamadas",
  privacy: "Privacidad", clearLog: "Borrar registro", clearLogTitle: "Eliminar todo el registro de llamadas",
  filterIn: "Llamadas recibidas", filterOut: "Llamadas realizadas", filterMissed: "Llamadas perdidas", filterAll: "Todas las llamadas",
  communities: "Comunidades", members: "miembros", liveNow: "● Llamada grupal en curso", noLive: "Sin llamada ahora",
  open: "Abrir", join: "Unirse", createGroup: "Crear un grupo", call: "Llamar", joinedToast: "Te uniste a la comunidad", logCleared: "Registro eliminado",
  friendStart: "Amigo — empezar a chatear", userTap: "Usuario — toca para escribir", invite: "Invitar", inviteSent: "Invitación enviada",
  newMessage: "Mensaje nuevo", contacts: "Contactos", addFriend: "Añadir amigo", inviteFriend: "Invitar a un amigo", settings: "Ajustes",
  background: "Color de fondo", bgNight: "Noche", bgGraphite: "Grafito", bgNavy: "Azul marino", bgForest: "Bosque", bgWine: "Vino",
  noMessages: "Aún no hay conversaciones", unread: "sin leer",
};
const de: typeof ar = {
  all: "Alle", incoming: "Eingehend", outgoing: "Ausgehend", missed: "Verpasst",
  incomingAll: "Eingehende", outgoingAll: "Ausgehende", missedAll: "Verpasste",
  today: "Heute", yesterday: "Gestern", talkTime: "Gesamte Gesprächsdauer",
  min: "Min.", sec: "Sek.",
  callIncoming: "Eingehender Anruf", callOutgoing: "Ausgehender Anruf", callMissed: "Verpasster Anruf", callNoAnswer: "Keine Antwort",
  voice: "Sprache", video: "Video", voiceCall: "Sprachanruf", videoCall: "Videoanruf", groupCall: "Gruppenanruf",
  callLog: "Anrufliste", search: "Suchen", newCall: "Neuer Anruf", callSettings: "Anrufeinstellungen",
  privacy: "Datenschutz", clearLog: "Anrufliste löschen", clearLogTitle: "Gesamte Anrufliste löschen",
  filterIn: "Eingehende Anrufe", filterOut: "Ausgehende Anrufe", filterMissed: "Verpasste Anrufe", filterAll: "Alle Anrufe",
  communities: "Communities", members: "Mitglieder", liveNow: "● Gruppenanruf läuft", noLive: "Kein Anruf",
  open: "Öffnen", join: "Beitreten", createGroup: "Gruppe erstellen", call: "Anrufen", joinedToast: "Community beigetreten", logCleared: "Liste gelöscht",
  friendStart: "Freund — Chat starten", userTap: "Nutzer — tippen zum Schreiben", invite: "Einladen", inviteSent: "Einladung gesendet",
  newMessage: "Neue Nachricht", contacts: "Kontakte", addFriend: "Freund hinzufügen", inviteFriend: "Freund einladen", settings: "Einstellungen",
  background: "Hintergrundfarbe", bgNight: "Nacht", bgGraphite: "Graphit", bgNavy: "Marine", bgForest: "Wald", bgWine: "Wein",
  noMessages: "Noch keine Unterhaltungen", unread: "ungelesen",
};

export type HomeKey = keyof typeof ar;
export const HOME_COPY: Record<HomeLang, Record<HomeKey, string>> = { ar, en, fr, es, de };
export function homeText(lang: string, key: HomeKey): string {
  return (HOME_COPY[lang as HomeLang] ?? HOME_COPY.en)[key];
}

// Background themes for the Discussions / Calls pages (persisted per device).
export const BG_THEMES = [
  { id: "night",    key: "bgNight",    bg: "#0a0a0a", bar: "#111111", card: "#0f0f0f" },
  { id: "graphite", key: "bgGraphite", bg: "#1b1d22", bar: "#23262c", card: "#20232a" },
  { id: "navy",     key: "bgNavy",     bg: "#0b1626", bar: "#10223a", card: "#0e1c30" },
  { id: "forest",   key: "bgForest",   bg: "#0c1a14", bar: "#112a1f", card: "#0f2218" },
  { id: "wine",     key: "bgWine",     bg: "#1c0d14", bar: "#2a1320", card: "#220f19" },
] as const satisfies ReadonlyArray<{ id: string; key: HomeKey; bg: string; bar: string; card: string }>;
export type BgThemeId = (typeof BG_THEMES)[number]["id"];
