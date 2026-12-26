import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { useLang } from "@/contexts/LangContext";

const LABELS: Record<string, string> = {
  ar: "العودة إلى صفحة الحسنية",
  en: "Back to the Hassania page",
  fr: "Retour à la page Hassania",
  es: "Volver a la página Hassania",
  de: "Zurück zur Hassania-Seite",
};

/** Takes the place of the site menu for visitors who came from a Hassania page. */
export function ArenaReturnBar({ href, tools = true }: { href: string; tools?: boolean }) {
  const { lang } = useLang();
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border bg-background px-3 py-2">
      <a href={href} data-testid="arena-return"
        className="min-w-0 truncate rounded-full bg-[#c8102e] px-4 py-2 text-sm font-extrabold text-white">
        ↩ {LABELS[lang] ?? LABELS.ar}
      </a>
      {tools && <LanguageSwitcher />}
    </div>
  );
}
