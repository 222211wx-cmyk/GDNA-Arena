export type ArenaLang = "ar" | "ary" | "en" | "fr" | "es" | "de";
export const LANGS: Array<{ id: string; label: string }> = [
  { id: "ar", label: "العربية" }, { id: "ary", label: "الدارجة" }, { id: "zgh", label: "ⵜⴰⵎⴰⵣⵉⵖⵜ" },
  { id: "en", label: "English" }, { id: "fr", label: "Français" }, { id: "es", label: "Español" }, { id: "de", label: "Deutsch" },
];
// Order: ar, ary, en, fr, es, de.
const T = {
  home: ["الرئيسية", "الرئيسية", "Home", "Accueil", "Inicio", "Start"],
  search: ["بحث", "بحث", "Search", "Recherche", "Buscar", "Suche"],
  clips: ["المقاطع", "المقاطع", "Clips", "Clips", "Clips", "Clips"],
  messages: ["الرسائل", "الرسائل", "Messages", "Messages", "Mensajes", "Nachrichten"],
  calls: ["المكالمات", "المكالمات", "Calls", "Appels", "Llamadas", "Anrufe"],
  shop: ["المتجر", "المتجر", "Shop", "Boutique", "Tienda", "Shop"],
  services: ["الخدمات", "الخدمات", "Services", "Services", "Servicios", "Dienste"],
  profile: ["الملف الشخصي", "البروفيل", "Profile", "Profil", "Perfil", "Profil"],
  language: ["اللغة", "اللغة", "Language", "Langue", "Idioma", "Sprache"],
  prev: ["السابق", "اللي قبل", "Previous", "Précédent", "Anterior", "Zurück"],
  next: ["التالي", "اللي من بعد", "Next", "Suivant", "Siguiente", "Weiter"],
  reload: ["تحديث المقاطع", "جدد المقاطع", "Reload clips", "Actualiser", "Recargar", "Neu laden"],
  settings: ["الإعدادات", "الإعدادات", "Settings", "Réglages", "Ajustes", "Einstellungen"],
  caption: ["الوصف", "الوصف", "Caption", "Légende", "Texto", "Beschreibung"],
  favorite: ["المفضلة", "المفضلة", "Favorite", "Favori", "Favorito", "Favorit"],
  card: ["بطاقة المواطن", "كارط المواطن", "Citizen card", "Carte citoyen", "Tarjeta", "Bürgerkarte"],
  send: ["مراسلة صاحب المقطع", "صيفط ميساج", "Message creator", "Écrire au créateur", "Escribir al creador", "Nachricht senden"],
  assistant: ["المساعد الذكي", "المساعد الذكي", "AI assistant", "Assistant IA", "Asistente IA", "KI-Assistent"],
  create: ["نشر مقطع", "نشر كليب", "Publish a clip", "Publier un clip", "Publicar clip", "Clip veröffentlichen"],
  back: ["رجوع", "رجع", "Back", "Retour", "Volver", "Zurück"],
  sound: ["الصوت", "الصوت", "Sound", "Son", "Sonido", "Ton"],
  soundOn: ["الصوت مفعل", "الصوت خدام", "Sound on", "Son activé", "Sonido activado", "Ton an"],
  soundOff: ["الصوت متوقف", "الصوت طافي", "Sound off", "Son coupé", "Sonido desactivado", "Ton aus"],
  like: ["إعجاب", "عجبني", "Like", "J’aime", "Me gusta", "Gefällt mir"],
  comments: ["التعليقات", "الكومونتير", "Comments", "Commentaires", "Comentarios", "Kommentare"],
  share: ["مشاركة", "بارطاجي", "Share", "Partager", "Compartir", "Teilen"],
  save: ["حفظ", "حفظ", "Save", "Enregistrer", "Guardar", "Speichern"],
  more: ["المزيد", "كثر", "More", "Plus", "Más", "Mehr"],
  follow: ["متابعة", "تبع", "Follow", "Suivre", "Seguir", "Folgen"],
  following: ["متابَع ✓", "كتتبعو ✓", "Following ✓", "Abonné ✓", "Siguiendo ✓", "Abonniert ✓"],
  del: ["حذف المقطع", "مسح الكليب", "Delete clip", "Supprimer le clip", "Eliminar clip", "Clip löschen"],
  confirmDel: ["هل تريد حذف هذا المقطع نهائياً؟", "واش متأكد تمسح هاد الكليب؟", "Delete this clip permanently?", "Supprimer définitivement ce clip ?", "¿Eliminar este clip?", "Diesen Clip endgültig löschen?"],
  cancel: ["إلغاء", "إلغاء", "Cancel", "Annuler", "Cancelar", "Abbrechen"],
  close: ["إغلاق", "سد", "Close", "Fermer", "Cerrar", "Schließen"],
  views: ["المشاهدات", "المشاهدات", "views", "vues", "vistas", "Aufrufe"],
  copy: ["نسخ الرابط", "كوبي الرابط", "Copy link", "Copier le lien", "Copiar enlace", "Link kopieren"],
  copied: ["تم نسخ الرابط", "تكوبا الرابط", "Link copied", "Lien copié", "Enlace copiado", "Link kopiert"],
  native: ["مشاركة عبر الهاتف", "بارطاجي بالتيليفون", "Share from phone", "Partage du téléphone", "Compartir del móvil", "Über Telefon teilen"],
  report: ["إبلاغ", "بلغ", "Report", "Signaler", "Denunciar", "Melden"],
  reportWhy: ["سبب البلاغ", "علاش كتبلغ", "Reason", "Motif", "Motivo", "Grund"],
  reported: ["تم إرسال البلاغ", "تصيفط البلاغ", "Report sent", "Signalement envoyé", "Denuncia enviada", "Meldung gesendet"],
  tools: ["الأدوات", "الأدوات", "Tools", "Outils", "Herramientas", "Werkzeuge"],
  ownerOnly: ["لصاحب المقطع فقط", "لمول المقطع بوحدو", "Owner only", "Réservé au propriétaire", "Solo el propietario", "Nur für den Eigentümer"],
  speed: ["سرعة التشغيل", "السرعة", "Speed", "Vitesse", "Velocidad", "Tempo"],
  pasteHint: ["Instagram و TikTok: يُنسخ الرابط، ثم الصقه داخل التطبيق.", "Instagram و TikTok: الرابط كيتنسخ، لصقو فالتطبيق.", "Instagram and TikTok: the link is copied, paste it in the app.", "Instagram et TikTok : le lien est copié, collez-le dans l’application.", "Instagram y TikTok: el enlace se copia, pégalo en la app.", "Instagram und TikTok: Der Link wird kopiert, füge ihn in der App ein."],
  sendVideo: ["إرسال ملف الفيديو", "صيفط الفيديو", "Send the video file", "Envoyer la vidéo", "Enviar el video", "Video senden"],
  download: ["تنزيل الفيديو", "تيليشارجي الفيديو", "Download the video", "Télécharger la vidéo", "Descargar el video", "Video herunterladen"],
  editTitle: ["تعديل العنوان", "بدل العنوان", "Edit title", "Modifier le titre", "Editar título", "Titel ändern"],
  ok: ["تم", "تم", "Done", "Enregistré", "Hecho", "Fertig"],
  fullscreen: ["ملء الشاشة", "الشاشة كاملة", "Full screen", "Plein écran", "Pantalla completa", "Vollbild"],
  send2: ["إرسال", "صيفط", "Send", "Envoyer", "Enviar", "Senden"],
  addComment: ["أضف تعليقاً", "كتب كومونتير", "Add a comment", "Ajouter un commentaire", "Añade un comentario", "Kommentar schreiben"],
  noComments: ["لا توجد تعليقات بعد", "مازال ماكاين تا كومونتير", "No comments yet", "Aucun commentaire", "Sin comentarios", "Noch keine Kommentare"],
  notifications: ["الإشعارات", "الإشعارات", "Notifications", "Notifications", "Notificaciones", "Mitteilungen"],
  noNotifications: ["لا توجد إشعارات", "ماكاين تا إشعار", "No notifications", "Aucune notification", "Sin notificaciones", "Keine Mitteilungen"],
  account: ["حسابي", "الكونط ديالي", "My account", "Mon compte", "Mi cuenta", "Mein Konto"],
  privacy: ["الخصوصية", "الخصوصية", "Privacy", "Confidentialité", "Privacidad", "Datenschutz"],
  help: ["المساعدة والشروط", "المساعدة والشروط", "Help & terms", "Aide et conditions", "Ayuda y condiciones", "Hilfe & Bedingungen"],
  about: ["حول التطبيق", "على التطبيق", "About", "À propos", "Acerca de", "Über"],
  friends: ["الأصدقاء", "الصحاب", "Friends", "Amis", "Amigos", "Freunde"],
  games: ["الألعاب", "الألعاب", "Games", "Jeux", "Juegos", "Spiele"],
  install: ["تثبيت التطبيق", "ثبت التطبيق", "Install app", "Installer l’application", "Instalar app", "App installieren"],
  login: ["تسجيل الدخول", "دخول", "Sign in", "Se connecter", "Iniciar sesión", "Anmelden"],
  logout: ["تسجيل الخروج", "خروج", "Sign out", "Se déconnecter", "Cerrar sesión", "Abmelden"],
  viewProfile: ["عرض الملف", "شوف البروفيل", "View profile", "Voir le profil", "Ver perfil", "Profil ansehen"],
  followers: ["المتابعون", "المتابعين", "Followers", "Abonnés", "Seguidores", "Follower"],
  followingCount: ["يتابع", "كيتبع", "Following", "Abonnements", "Siguiendo", "Folgt"],
  loading: ["جارٍ التحميل…", "كيتشارجا…", "Loading…", "Chargement…", "Cargando…", "Lädt…"],
  empty: ["لا توجد مقاطع بعد", "مازال ماكاين تا كليب", "No clips yet", "Aucun clip", "Sin clips", "Noch keine Clips"],
  failed: ["تعذر التنفيذ، حاول مجدداً", "ما خدماتش، عاود", "That failed. Try again.", "Échec, réessayez", "Falló, reintenta", "Fehlgeschlagen"],
  retry: ["إعادة المحاولة", "عاود", "Retry", "Réessayer", "Reintentar", "Erneut"],
  quality: ["جودة الفيديو", "جودة الفيديو", "Video quality", "Qualité vidéo", "Calidad de vídeo", "Videoqualität"],
  original: ["الأصلية", "الأصلية", "Original", "Originale", "Original", "Original"],
  originalAll: ["الأصلية لكل المقاطع", "الأصلية فكاع الكليبات", "Original for all clips", "Originale pour tous les clips", "Original en todos", "Original für alle"],
  oneQuality: ["هذا المقطع بجودة واحدة فقط", "هاد الكليب فيه جودة وحدة", "This clip has only one quality", "Ce clip n’a qu’une seule qualité", "Este clip tiene una sola calidad", "Dieser Clip hat nur eine Qualität"],
  preparing: ["المتاح الآن هو الأصلية فقط، ونسخة 360p قيد التحضير", "دابا كاينة غير الأصلية، 360p كتوجد", "Only the original for now. A 360p copy is being prepared", "Seulement l’originale pour l’instant. La copie 360p est en préparation", "Solo la original por ahora. Se está preparando la copia 360p", "Vorerst nur das Original. 360p wird vorbereitet"],
  noVideo: ["هذا المقطع ليس فيديو", "هادا ماشي فيديو", "This clip is not a video", "Ce clip n’est pas une vidéo", "Este clip no es un vídeo", "Dieser Clip ist kein Video"],
  theme: ["المظهر", "المظهر", "Theme", "Thème", "Tema", "Design"],
  dark: ["داكن", "كحل", "Dark", "Sombre", "Oscuro", "Dunkel"],
  light: ["فاتح", "بيض", "Light", "Clair", "Claro", "Hell"],
  playError: ["تعذر تشغيل هذا المقطع", "هاد الكليب ما خدامش", "This clip cannot play", "Lecture impossible", "No se puede reproducir", "Wiedergabe nicht möglich"],
} satisfies Record<string, string[]>;
export type TextKey = keyof typeof T;

export function currentLang(): { id: string; lang: ArenaLang } {
  let base = "ar", variant = "";
  try { base = localStorage.getItem("gdna_lang") || "ar"; variant = localStorage.getItem("gdna_lang_variant") || ""; } catch { /* private mode */ }
  const id = base === "ar" && variant ? variant : base;
  const lang = (id === "zgh" ? "ar" : id) as ArenaLang;
  return { id, lang: ["ar", "ary", "en", "fr", "es", "de"].includes(lang) ? lang : "ar" };
}
export function chooseLang(id: string) {
  try {
    const variant = id === "ary" || id === "zgh";
    localStorage.setItem("gdna_lang", variant ? "ar" : id);
    if (variant) localStorage.setItem("gdna_lang_variant", id);
    else localStorage.removeItem("gdna_lang_variant");
  } catch { /* private mode */ }
}
export const text = (key: TextKey, lang: ArenaLang) => T[key][["ar", "ary", "en", "fr", "es", "de"].indexOf(lang)] ?? T[key][0];
