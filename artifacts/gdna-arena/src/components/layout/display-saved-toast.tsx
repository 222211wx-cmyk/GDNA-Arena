import { useEffect, useState } from "react";
import { DISPLAY_SAVED_EVENT } from "@/lib/display-settings";

/** Small non-blocking notice shown for 2 seconds after a display setting changes. */
export function DisplaySavedToast() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (event: Event) => {
      setMessage((event as CustomEvent<string>).detail || "تم حفظ إعدادات العرض");
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), 2000);
    };
    window.addEventListener(DISPLAY_SAVED_EVENT, show);
    return () => { window.removeEventListener(DISPLAY_SAVED_EVENT, show); clearTimeout(timer); };
  }, []);
  if (!message) return null;
  return (
    <div role="status" aria-live="polite" data-testid="display-saved-toast" dir="rtl"
      className="pointer-events-none fixed bottom-4 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-primary/40 bg-card/95 px-4 py-1.5 text-sm text-foreground shadow-lg">
      {message}
    </div>
  );
}
