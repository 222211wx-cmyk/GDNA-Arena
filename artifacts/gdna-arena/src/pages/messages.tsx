/**
 * /messages — MESSAGERI - المراسلات
 * Branded MESSAGERI. Limited to public chat, groups, and messaging legends and
 * non-private citizens. This is NOT AMIS; it does not embed Social or games.
 */
import { useCallback, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";
import { SOCIAL_T } from "@/components/social/social-i18n";
import Messenger from "@/components/messenger/Messenger";
import BusyCallRecovery from "@/components/messenger/BusyCallRecovery";
import Login from "@/pages/login";
import { MESSAGES_ENTRY_PATH } from "@/lib/messages-entry";

export default function MessagesPage() {
  const { user } = useAuth();
  const { lang } = useLang();
  const [, navigate] = useLocation();
  const search = useSearch();
  const st  = SOCIAL_T[lang] ?? SOCIAL_T.en;
  const dir = lang === "ar" ? "rtl" : "ltr";
  // FCM message clicks use the explicit roomId contract. Keep the existing
  // `room` alias for internal links created before background messaging.
  const params = new URLSearchParams(search);
  const requestedRoom = params.get("roomId") ?? params.get("room");
  const parsedRoomId = requestedRoom === null ? Number.NaN : Number(requestedRoom);
  const initialRoomId = Number.isSafeInteger(parsedRoomId) && parsedRoomId > 0 ? parsedRoomId : null;
  const hasInvalidRoomParam = requestedRoom !== null && initialRoomId === null;
  const setSelectedRoom = useCallback((roomId: number | null) => {
    navigate(roomId === null ? MESSAGES_ENTRY_PATH : `${MESSAGES_ENTRY_PATH}?room=${roomId}`, { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (hasInvalidRoomParam) setSelectedRoom(null);
  }, [hasInvalidRoomParam, setSelectedRoom]);

  if (!user) {
    return <Login messagesEntry returnTo={`${MESSAGES_ENTRY_PATH}${window.location.search}${window.location.hash}`} />;
  }

  return (
    <div dir={dir} lang={lang === "de" ? "de-DE" : lang} className="mx-auto max-w-6xl">
      <h1 className="sr-only" data-testid="heading-messageri">{st.messages}</h1>
      <BusyCallRecovery />
      <Messenger
        variant="full"
        initialRoomId={initialRoomId}
        onActiveRoomChange={setSelectedRoom}
      />
    </div>
  );
}
