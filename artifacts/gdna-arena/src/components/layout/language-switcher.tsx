import { Globe, X } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@workspace/gdna-ds/components/ui/dropdown-menu";
import { useLang, LANG_CHOICES, type LangChoice } from "@/contexts/LangContext";
import { authCopy } from "@/i18n/auth-v2-copy";

/** Globe language menu, used centred in the header and in the standalone messenger. Changing language only re-renders; it never touches the session. */
export function LanguageSwitcher() {
  const { lang, choice, setChoice } = useLang();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0 rounded-full" data-testid="language-switcher"
          aria-label={authCopy(lang).language} title={authCopy(lang).language}>
          <Globe className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center">
        <DropdownMenuItem className="justify-end" aria-label="×" data-testid="lang-close">
          <X className="h-4 w-4" aria-hidden="true" />
        </DropdownMenuItem>
        <DropdownMenuRadioGroup value={choice} onValueChange={value => setChoice(value as LangChoice)}>
          {LANG_CHOICES.map(language => (
            <DropdownMenuRadioItem key={language.code} value={language.code} data-testid={`lang-${language.code}`}>
              <span aria-hidden="true" className="me-2">{language.flag}</span>{language.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
