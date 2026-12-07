// Copy for the combined "Messages et Appels" section (hub page and bottom-bar tab), all five app languages.
export type HubLang = "ar" | "en" | "fr" | "es" | "de";

const copy = {
  fr: {
    title: "Messages et Appels", tabMessages: "Messages", tabCalls: "Appels", tabContacts: "Contacts",
    conversations: "Conversations", openMessenger: "Ouvrir la messagerie complète", noConversations: "Aucune conversation pour le moment. Écrivez à un contact pour commencer.",
    recentCalls: "Appels récents", callContacts: "Appeler un contact", contactsAll: "Tous les contacts",
    message: "Message", voice: "Appel vocal", video: "Appel vidéo", loading: "Chargement…", loadError: "Impossible de charger. Réessayez.", retry: "Réessayer",
    noContactsTitle: "Aucun contact pour le moment", noContactsBody: "Ajoutez des amis pour leur écrire et les appeler depuis ici.", discover: "Découvrir des amis",
    unread: "non lus", signIn: "Connectez-vous pour voir vos messages et vos appels.", signInButton: "Se connecter", group: "Groupe", busy: "Un appel est déjà en cours.",
  },
  en: {
    title: "Messages & Calls", tabMessages: "Messages", tabCalls: "Calls", tabContacts: "Contacts",
    conversations: "Conversations", openMessenger: "Open the full messenger", noConversations: "No conversations yet. Message a contact to start.",
    recentCalls: "Recent calls", callContacts: "Call a contact", contactsAll: "All contacts",
    message: "Message", voice: "Voice call", video: "Video call", loading: "Loading…", loadError: "Could not load. Try again.", retry: "Retry",
    noContactsTitle: "No contacts yet", noContactsBody: "Add friends to message and call them from here.", discover: "Discover friends",
    unread: "unread", signIn: "Sign in to see your messages and calls.", signInButton: "Sign in", group: "Group", busy: "A call is already in progress.",
  },
  ar: {
    title: "الرسائل والمكالمات", tabMessages: "الرسائل", tabCalls: "المكالمات", tabContacts: "جهات الاتصال",
    conversations: "المحادثات", openMessenger: "فتح المراسلة الكاملة", noConversations: "لا توجد محادثات بعد. راسل أحد جهات الاتصال للبدء.",
    recentCalls: "المكالمات الأخيرة", callContacts: "اتصل بأحد جهات الاتصال", contactsAll: "كل جهات الاتصال",
    message: "رسالة", voice: "مكالمة صوتية", video: "مكالمة فيديو", loading: "جارٍ التحميل…", loadError: "تعذّر التحميل. أعد المحاولة.", retry: "إعادة المحاولة",
    noContactsTitle: "لا توجد جهات اتصال بعد", noContactsBody: "أضف أصدقاء لتراسلهم وتتصل بهم من هنا.", discover: "اكتشف أصدقاء",
    unread: "غير مقروءة", signIn: "سجّل الدخول لرؤية رسائلك ومكالماتك.", signInButton: "تسجيل الدخول", group: "مجموعة", busy: "هناك مكالمة جارية بالفعل.",
  },
  es: {
    title: "Mensajes y llamadas", tabMessages: "Mensajes", tabCalls: "Llamadas", tabContacts: "Contactos",
    conversations: "Conversaciones", openMessenger: "Abrir la mensajería completa", noConversations: "Aún no hay conversaciones. Escribe a un contacto para empezar.",
    recentCalls: "Llamadas recientes", callContacts: "Llamar a un contacto", contactsAll: "Todos los contactos",
    message: "Mensaje", voice: "Llamada de voz", video: "Videollamada", loading: "Cargando…", loadError: "No se pudo cargar. Inténtalo de nuevo.", retry: "Reintentar",
    noContactsTitle: "Aún no hay contactos", noContactsBody: "Añade amigos para escribirles y llamarles desde aquí.", discover: "Descubrir amigos",
    unread: "sin leer", signIn: "Inicia sesión para ver tus mensajes y llamadas.", signInButton: "Iniciar sesión", group: "Grupo", busy: "Ya hay una llamada en curso.",
  },
  de: {
    title: "Nachrichten & Anrufe", tabMessages: "Nachrichten", tabCalls: "Anrufe", tabContacts: "Kontakte",
    conversations: "Unterhaltungen", openMessenger: "Vollständigen Messenger öffnen", noConversations: "Noch keine Unterhaltungen. Schreibe einem Kontakt, um zu beginnen.",
    recentCalls: "Letzte Anrufe", callContacts: "Kontakt anrufen", contactsAll: "Alle Kontakte",
    message: "Nachricht", voice: "Sprachanruf", video: "Videoanruf", loading: "Wird geladen…", loadError: "Laden fehlgeschlagen. Versuche es erneut.", retry: "Erneut versuchen",
    noContactsTitle: "Noch keine Kontakte", noContactsBody: "Füge Freunde hinzu, um sie von hier aus zu schreiben und anzurufen.", discover: "Freunde entdecken",
    unread: "ungelesen", signIn: "Melde dich an, um Nachrichten und Anrufe zu sehen.", signInButton: "Anmelden", group: "Gruppe", busy: "Es läuft bereits ein Anruf.",
  },
} as const;

export type HubKey = keyof typeof copy.fr;
export const COMM_HUB_COPY = copy;
export function hubText(lang: HubLang, key: HubKey): string { return (copy[lang] ?? copy.fr)[key]; }
