import { useState } from "react";
import { MoreVertical, ShieldCheck } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";
import { installText, requestSectionInstall } from "@/lib/section-install";
import { dashboardText } from "@/i18n/dashboard-copy";
import { SOCIAL_T } from "@/components/social/social-i18n";

/** ⋮ menu for the messages screen: encryption note, install help, logout. */
export function MessagesMenu() {
  const { user, logout } = useAuth();
  const { lang } = useLang();
  const st = SOCIAL_T[lang] ?? SOCIAL_T.en;
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  if (!user) return null;
  return (
    <div className="relative">
      <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Menu" aria-expanded={open}
        onClick={() => setOpen(o => !o)}><MoreVertical className="h-5 w-5" /></Button>
      {open && (
        <div className="absolute end-0 top-10 z-50 w-64 rounded-xl border border-border bg-popover p-2 shadow-lg">
          <p className="flex items-center gap-1 px-2 py-1 text-xs text-muted-foreground">
            <ShieldCheck className="size-3 text-primary" aria-hidden="true" /> {st.server_encrypted}
          </p>
          <Button variant="ghost" size="sm" className="w-full justify-start" type="button" onClick={() => {
            setNote(""); void requestSectionInstall("messages", lang).then(setNote);
          }}>{installText(lang, "messagesButton")}</Button>
          <Button variant="ghost" size="sm" className="w-full justify-start" type="button" onClick={() => {
            setNote(""); void logout().catch(e => setNote(e instanceof Error ? e.message : "Logout failed"));
          }}>{dashboardText(lang, "logout")}</Button>
          {note && <p role="status" className="px-2 py-1 text-xs text-muted-foreground">{note}</p>}
        </div>
      )}
    </div>
  );
}
