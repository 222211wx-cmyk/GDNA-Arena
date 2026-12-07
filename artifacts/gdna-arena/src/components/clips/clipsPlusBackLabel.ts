import { getInstallLang, type InstallLang } from "../../lib/section-install";

// Label of the fixed "back to Clips" button shown over Clips Plus, in every supported language.
export const CLIPS_BACK_LABEL: Record<InstallLang, string> = {
  ar: "الرجوع إلى Clips",
  en: "Back to Clips",
  fr: "Retour à Clips",
  es: "Volver a Clips",
  de: "Zurück zu Clips",
};

export function clipsBackLabel(lang: InstallLang = getInstallLang()): string {
  return CLIPS_BACK_LABEL[lang];
}
