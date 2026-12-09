import { useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { useLang } from "@/contexts/LangContext";
import { closeBackLayer, navigateForward, navigationDepth, trackAppHistory } from "@/lib/back-navigation";

export function BackButton({ compact = false, children }: { compact?: boolean; children?: React.ReactNode }) {
  const [, navigate] = useLocation();
  const { lang } = useLang();
  useEffect(trackAppHistory, []);
  const label = ({ ar: "رجوع", en: "Back", fr: "Retour", es: "Volver", de: "Zurück" } as Record<string, string>)[lang] ?? "Back";
  const forwardLabel = ({ ar: "أمام", en: "Forward", fr: "Suivant", es: "Adelante", de: "Vorwärts" } as Record<string, string>)[lang] ?? "Forward";
  const BackIcon = lang === "ar" ? ArrowRight : ArrowLeft;
  const ForwardIcon = lang === "ar" ? ArrowLeft : ArrowRight;
  return (
    <nav dir={lang === "ar" ? "rtl" : "ltr"} aria-label={`${label} / ${forwardLabel}`}
      className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-2 py-1">
    <Button
      type="button"
      variant="outline"
      size={compact ? "icon" : "sm"}
      className={compact ? "h-9 w-9 border-0 bg-transparent text-[#FFC107]" : "gap-2"}
      aria-label={label}
      title={label}
      onClick={() => {
        if (closeBackLayer()) return;
        if (navigationDepth() > 0) history.back();
        else navigate("/", { replace: true });
      }}
    >
      <BackIcon className="h-4 w-4" aria-hidden="true" />
      {!compact && label}
    </Button>
    <Button type="button" variant="outline" size={compact ? "icon" : "sm"} className={compact ? "h-9 w-9 border-0 bg-transparent text-[#FFC107]" : "gap-2"}
      aria-label={forwardLabel} title={forwardLabel} onClick={navigateForward}>
      <ForwardIcon className="h-4 w-4" aria-hidden="true" />
      {!compact && forwardLabel}
    </Button>
    {children && <div className="ms-auto flex items-center gap-1">{children}</div>}
    </nav>
  );
}