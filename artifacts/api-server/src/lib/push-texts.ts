// Push text in the recipient's language. Darija reads Arabic script, Amazigh falls back to French where no text exists.
export type PushLang = "ar" | "ary" | "zgh" | "en" | "fr" | "es" | "de";
export const PUSH_LANGS: PushLang[] = ["ar", "ary", "zgh", "en", "fr", "es", "de"];
export type PushKind =
  | "request_invite" | "request_message" | "request_call" | "request_reply" | "request_accepted"
  | "message" | "post" | "comment" | "like" | "follow" | "spam_report" | "block_report";

type Row = Record<PushLang, [string, string]>;
// [title, body]; {n} is the sender's name.
const T: Record<PushKind, Row> = {
  request_invite: {
    ar: ["دعوة صديق", "{n} يدعوك لتكونا جهتي اتصال"], ary: ["دعوة صديق", "{n} عيّط ليك باش تولو صحاب"],
    zgh: ["Tuccḍa n umdakkel", "{n} yessuter-ik ad tilim d inermasen"],
    en: ["Friend invite", "{n} invited you to connect"], fr: ["Invitation d'ami", "{n} vous invite à devenir contacts"],
    es: ["Invitación de amigo", "{n} te invita a ser contactos"], de: ["Freundschaftseinladung", "{n} lädt dich ein, Kontakte zu werden"],
  },
  request_message: {
    ar: ["طلب مراسلة", "{n} يريد مراسلتك"], ary: ["طلب مراسلة", "{n} بغا يراسلك"],
    zgh: ["Asuter n tizlatin", "{n} yebɣa ad k-yaru"],
    en: ["Message request", "{n} wants to message you"], fr: ["Demande de message", "{n} souhaite vous écrire"],
    es: ["Solicitud de mensaje", "{n} quiere escribirte"], de: ["Nachrichtenanfrage", "{n} möchte dir schreiben"],
  },
  request_call: {
    ar: ["طلب مكالمة", "{n} يريد الاتصال بك"], ary: ["طلب مكالمة", "{n} بغا يعيط ليك"],
    zgh: ["Asuter n usiwel", "{n} yebɣa ad k-yessiwel"],
    en: ["Call request", "{n} wants to call you"], fr: ["Demande d'appel", "{n} souhaite vous appeler"],
    es: ["Solicitud de llamada", "{n} quiere llamarte"], de: ["Anrufanfrage", "{n} möchte dich anrufen"],
  },
  request_reply: {
    ar: ["رد على طلبك", "{n} ردّ على طلبك"], ary: ["جواب على طلبك", "{n} جاوبك"],
    zgh: ["Tiririt i usuter-ik", "{n} yerra-d"],
    en: ["Reply to your request", "{n} replied"], fr: ["Réponse à votre demande", "{n} a répondu"],
    es: ["Respuesta a tu solicitud", "{n} respondió"], de: ["Antwort auf deine Anfrage", "{n} hat geantwortet"],
  },
  request_accepted: {
    ar: ["تم قبول طلبك", "{n} أصبح جهة اتصال"], ary: ["تقبل طلبك", "{n} ولا جهة اتصال"],
    zgh: ["Yettwaqbel usuter-ik", "{n} yuli d anermas"],
    en: ["Request accepted", "{n} is now a contact"], fr: ["Demande acceptée", "{n} est maintenant un contact"],
    es: ["Solicitud aceptada", "{n} ya es un contacto"], de: ["Anfrage angenommen", "{n} ist jetzt ein Kontakt"],
  },
  message: {
    ar: ["رسالة جديدة", "{n}: افتح Amis لقراءة رسالتك"], ary: ["رسالة جديدة", "{n}: حل Amis باش تقرا الرسالة"],
    zgh: ["Izen amaynut", "{n}: ldi Amis ad teɣreḍ izen"],
    en: ["New message", "{n}: open Amis to read it"], fr: ["Nouveau message", "{n} : ouvrez Amis pour le lire"],
    es: ["Mensaje nuevo", "{n}: abre Amis para leerlo"], de: ["Neue Nachricht", "{n}: öffne Amis zum Lesen"],
  },
  post: {
    ar: ["منشور جديد", "{n} نشر منشورا جديدا"], ary: ["منشور جديد", "{n} حط منشور جديد"],
    zgh: ["Tasuffeɣt tamaynut", "{n} yessufeɣ tasuffeɣt tamaynut"],
    en: ["New post", "{n} shared a new post"], fr: ["Nouvelle publication", "{n} a publié"],
    es: ["Nueva publicación", "{n} publicó algo nuevo"], de: ["Neuer Beitrag", "{n} hat etwas gepostet"],
  },
  comment: {
    ar: ["تعليق جديد", "{n} علّق على منشورك"], ary: ["تعليق جديد", "{n} علّق على المنشور ديالك"],
    zgh: ["Awennit amaynut", "{n} yewennet ɣef tsuffeɣt-ik"],
    en: ["New comment", "{n} commented on your post"], fr: ["Nouveau commentaire", "{n} a commenté votre publication"],
    es: ["Nuevo comentario", "{n} comentó tu publicación"], de: ["Neuer Kommentar", "{n} hat deinen Beitrag kommentiert"],
  },
  like: {
    ar: ["إعجاب جديد", "{n} أعجبه منشورك"], ary: ["إعجاب جديد", "{n} عجبو المنشور ديالك"],
    zgh: ["Taɣerdayt tamaynut", "{n} yeεǧeb-it tsuffeɣt-ik"],
    en: ["New like", "{n} liked your post"], fr: ["Nouveau j'aime", "{n} a aimé votre publication"],
    es: ["Nuevo me gusta", "{n} le gustó tu publicación"], de: ["Neues Like", "{n} gefällt dein Beitrag"],
  },
  follow: {
    ar: ["متابع جديد", "{n} بدأ بمتابعتك"], ary: ["متابع جديد", "{n} بدا كيتبعك"],
    zgh: ["Ameḍfaṛ amaynut", "{n} yebda ad k-iḍfeṛ"],
    en: ["New follower", "{n} started following you"], fr: ["Nouvel abonné", "{n} vous suit"],
    es: ["Nuevo seguidor", "{n} empezó a seguirte"], de: ["Neuer Follower", "{n} folgt dir jetzt"],
  },
  spam_report: {
    ar: ["بلاغ سبام", "{n} أبلغ عن سبام"], ary: ["بلاغ سبام", "{n} بلّغ على سبام"],
    zgh: ["Aneqqis n spam", "{n} yeblaɣ ɣef spam"],
    en: ["Spam report", "{n} reported spam"], fr: ["Signalement de spam", "{n} a signalé un spam"],
    es: ["Denuncia de spam", "{n} denunció spam"], de: ["Spam-Meldung", "{n} hat Spam gemeldet"],
  },
  block_report: {
    ar: ["حظر جديد", "{n} حظر مستخدما"], ary: ["بلوك جديد", "{n} بلوكى واحد"],
    zgh: ["Asewḥel amaynut", "{n} isewḥel amseqdac"],
    en: ["New block", "{n} blocked a user"], fr: ["Nouveau blocage", "{n} a bloqué un utilisateur"],
    es: ["Nuevo bloqueo", "{n} bloqueó a un usuario"], de: ["Neue Sperre", "{n} hat jemanden blockiert"],
  },
};
export const isPushLang = (v: unknown): v is PushLang => typeof v === "string" && (PUSH_LANGS as string[]).includes(v);
export function pushText(kind: PushKind, lang: string | null | undefined, name: string): { title: string; body: string } {
  const l: PushLang = isPushLang(lang) ? lang : "ar";
  const [title, body] = T[kind][l];
  return { title, body: body.replace("{n}", name.slice(0, 40)) };
}
