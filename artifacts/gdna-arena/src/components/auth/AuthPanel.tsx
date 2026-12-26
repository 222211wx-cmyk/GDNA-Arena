import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Card, CardContent } from "@workspace/gdna-ds/components/ui/card";
import { useLang } from "@/contexts/LangContext";
import { AUTH_PANEL_EVENT, type AuthPanelMode } from "@/lib/auth-panel";
import { AuthFlow } from "./AuthFlow";

const CLOSE = { ar: "إغلاق", fr: "Fermer", en: "Close", es: "Cerrar", de: "Schließen" };

/** AuthFlow in a card. `mode` is what the header asked for (null when the page itself shows the form). */
export function AuthPanel({ mode, onDone, onClose }: { mode: AuthPanelMode | null; onDone: () => void; onClose?: () => void }) {
  const { lang } = useLang();
  const initial = mode === "signup" ? "signup" : mode === "login" ? "login-email" : "login-choice";
  const host = useRef<HTMLDivElement>(null);
  const [opening, setOpening] = useState(0);

  const reveal = useCallback(() => {
    window.scrollTo(0, 0);
    host.current?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => { if (mode) reveal(); }, [mode, opening, reveal]);

  useEffect(() => {
    const onHeaderClick = (e: Event) => {
      // A different mode arrives through the URL and remounts this panel.
      if ((e as CustomEvent<AuthPanelMode>).detail !== mode) return;
      if (host.current?.querySelector(`[data-testid="auth-${initial}"]`)) reveal();
      else setOpening(n => n + 1); // the citizen moved to another step: bring the requested form back
    };
    window.addEventListener(AUTH_PANEL_EVENT, onHeaderClick);
    return () => window.removeEventListener(AUTH_PANEL_EVENT, onHeaderClick);
  }, [mode, initial, reveal]);

  return (
    <div ref={host} className="mx-auto w-full max-w-md" data-testid="auth-panel">
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_50px_rgba(0,212,255,0.1)]">
        <CardContent className="pt-6">
          {onClose && (
            <div className="-mt-3 mb-1 flex justify-end">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={onClose} data-testid="auth-panel-close">
                <X className="h-4 w-4" aria-hidden="true" />{CLOSE[lang as keyof typeof CLOSE] ?? CLOSE.en}
              </Button>
            </div>
          )}
          {/* keyed by reopen count only, never by language: switching language keeps the form */}
          <AuthFlow key={opening} initial={initial} onDone={onDone} />
        </CardContent>
      </Card>
    </div>
  );
}
