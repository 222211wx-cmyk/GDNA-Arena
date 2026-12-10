// Technical failures (HTTP codes, E2EE, cookies, TURN/Agora, keys, IDs) are
// logged for support and replaced with a plain-language message for citizens.
const TECHNICAL = /\b[345]\d\d\b|HTTP|E2E|E2EE|dm_user|COOKIE|CORS|TURN|Agora|WebRTC|secure|encrypt|decrypt|device|key\b|keys\b|token|session|firebase|push|SQL|ECONN|fetch|network error|TypeError|undefined|null|JSON|مفتاح|مفاتيح|الأجهزة|الجهاز|Appareil|clé|chiffr/i;

export const FRIENDLY_RETRY = "حاول من بعد شوية";

export function friendlyError(detail: unknown, fallback: string = FRIENDLY_RETRY): string {
  const text = detail instanceof Error ? detail.message : typeof detail === "string" ? detail : "";
  if (text && !TECHNICAL.test(text)) return text;
  if (text) console.warn("[app] technical error hidden from citizen:", text);
  return fallback;
}
