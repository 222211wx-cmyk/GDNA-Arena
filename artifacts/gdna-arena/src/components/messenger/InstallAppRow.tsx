import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Shows an "Install app" button only when the browser offers installation. */
export function InstallAppRow() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!promptEvent) return null;
  return (
    <button
      type="button"
      data-testid="install-app-button"
      className="my-2 w-full rounded-md border border-border/40 px-3 py-2 text-sm"
      onClick={async () => {
        const event = promptEvent;
        setPromptEvent(null);
        await event.prompt();
        await event.userChoice.catch(() => undefined);
      }}
    >
      Install app / تثبيت التطبيق
    </button>
  );
}
