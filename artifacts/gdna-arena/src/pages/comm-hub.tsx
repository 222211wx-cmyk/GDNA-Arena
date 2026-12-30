/**
 * /messages-calls — "Messages et Appels": one section for conversations, calls and contacts.
 * Reuses the existing messenger (/messages), call flow (CallContext) and following list; nothing is replaced.
 */
import { MessageSquare, Phone, Video, Users, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useCallContext } from "@/contexts/CallContext";
import { useLang } from "@/contexts/LangContext";
import { hubText, type HubKey } from "@/i18n/comm-hub-copy";
import { getMissedCallsCopy } from "@/i18n/missed-calls-copy";
import { MissedCallsInbox } from "@/components/messenger/MissedCallsInbox";
import Avatar from "@/components/social/Avatar";

type HubTab = "messages" | "calls" | "contacts";
const TABS: { key: HubTab; label: HubKey }[] = [
  { key: "messages", label: "tabMessages" }, { key: "calls", label: "tabCalls" }, { key: "contacts", label: "tabContacts" },
];
interface Contact { id: number; username: string }
interface RoomRow { id: number; type: string; name?: string | null; members: { username?: string }[]; unreadCount?: number }

export default function CommHubPage() {
  const { user } = useAuth();
  const { lang } = useLang();
  const call = useCallContext();
  const [, navigate] = useLocation();
  const search = useSearch();
  const dir = lang === "ar" ? "rtl" : "ltr";
  const t = (key: HubKey) => hubText(lang, key);
  const requested = new URLSearchParams(search).get("tab");
  const [tab, setTab] = useState<HubTab>(TABS.some(x => x.key === requested) ? (requested as HubTab) : "messages");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [dmBusy, setDmBusy] = useState<number | null>(null);
  const inCall = call.callStatus !== "idle";

  const load = useCallback(async () => {
    if (!user) return;
    setState("loading");
    try {
      const [f, r] = await Promise.all([
        fetch("/api/social/v2/following", { credentials: "include" }),
        fetch("/api/messages/rooms", { credentials: "include" }),
      ]);
      if (!f.ok || !r.ok) throw new Error();
      setContacts(((await f.json()) as { following?: Contact[] }).following ?? []);
      setRooms(((await r.json()) as { rooms?: RoomRow[] }).rooms ?? []);
      setState("ready");
    } catch { setState("error"); }
  }, [user]);
  useEffect(() => { void load(); }, [load]);

  if (!user) {
    return (
      <main dir={dir} className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-4 px-4 text-center">
        <MessageSquare className="h-10 w-10 text-primary" aria-hidden="true" />
        <h1 className="m-0 text-2xl font-black text-foreground">{t("title")}</h1>
        <p className="m-0 text-sm text-muted-foreground">{t("signIn")}</p>
        <Link href="/login"><Button>{t("signInButton")}</Button></Link>
      </main>
    );
  }

  const chooseTab = (next: HubTab) => { setTab(next); navigate(`/messages-calls?tab=${next}`, { replace: true }); };
  const openDM = async (c: Contact) => {
    setDmBusy(c.id);
    try {
      const res = await fetch("/api/messages/rooms", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUsername: c.username, type: "direct" }),
      });
      const data = (await res.json()) as { room?: { id?: number } };
      if (!res.ok || typeof data.room?.id !== "number") throw new Error();
      navigate(`/messages?room=${data.room.id}`);
    } catch { setState("error"); } finally { setDmBusy(null); }
  };
  const roomTitle = (room: RoomRow) =>
    room.type === "group" ? room.name || t("group") : room.members.find(m => m.username !== user.username)?.username ?? t("tabMessages");

  const contactRow = (c: Contact, actions: ("message" | "voice" | "video")[]) => (
    <li key={c.id} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5" data-testid={`hub-contact-${c.username}`}>
      <Avatar name={c.username} />
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-card-foreground">@{c.username}</span>
      {actions.includes("message") && (
        <Button size="icon" variant="outline" aria-label={`${t("message")} @${c.username}`} disabled={dmBusy === c.id} onClick={() => void openDM(c)}>
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
      {actions.includes("voice") && (
        <Button size="icon" variant="outline" aria-label={`${t("voice")} @${c.username}`} disabled={inCall} title={inCall ? t("busy") : undefined}
          onClick={() => void call.startCall(c.username, false)}><Phone className="h-4 w-4" aria-hidden="true" /></Button>
      )}
      {actions.includes("video") && (
        <Button size="icon" variant="outline" aria-label={`${t("video")} @${c.username}`} disabled={inCall} title={inCall ? t("busy") : undefined}
          onClick={() => void call.startCall(c.username, true)}><Video className="h-4 w-4" aria-hidden="true" /></Button>
      )}
    </li>
  );

  const noContacts = (
    <div className="rounded-xl border border-dashed p-6 text-center" data-testid="hub-no-contacts">
      <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <p className="m-0 text-sm font-bold text-foreground">{t("noContactsTitle")}</p>
      <p className="m-0 mb-3 mt-1 text-xs text-muted-foreground">{t("noContactsBody")}</p>
      <Link href="/friends"><Button data-testid="hub-discover-friends">{t("discover")}</Button></Link>
    </div>
  );

  let body: React.ReactNode;
  if (state === "loading") {
    body = <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />{t("loading")}</p>;
  } else if (state === "error") {
    body = <p role="alert" className="text-sm text-destructive">{t("loadError")} <Button variant="outline" size="sm" onClick={() => void load()}>{t("retry")}</Button></p>;
  } else if (tab === "messages") {
    body = (
      <div className="space-y-4">
        <h2 className="m-0 text-sm font-black text-foreground">{t("conversations")}</h2>
        {rooms.length === 0 ? <p className="m-0 text-sm text-muted-foreground">{t("noConversations")}</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {rooms.map(room => (
              <li key={room.id}>
                <Link href={`/messages?room=${room.id}`} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 no-underline" data-testid={`hub-room-${room.id}`}>
                  <Avatar name={roomTitle(room)} photo={room.type !== "group"} />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-card-foreground">{roomTitle(room)}</span>
                  {!!room.unreadCount && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground" aria-label={`${room.unreadCount} ${t("unread")}`}>{room.unreadCount}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href="/messages"><Button variant="outline" size="sm">{t("openMessenger")}</Button></Link>
        <h2 className="m-0 text-sm font-black text-foreground">{t("tabContacts")}</h2>
        {contacts.length === 0 ? noContacts : <ul className="m-0 flex list-none flex-col gap-2 p-0">{contacts.map(c => contactRow(c, ["message"]))}</ul>}
      </div>
    );
  } else if (tab === "calls") {
    body = (
      <div className="space-y-4">
        <h2 className="m-0 text-sm font-black text-foreground">{t("recentCalls")}</h2>
        <MissedCallsInbox
          lang={lang} missedCalls={call.missedCalls} missedCallCount={call.missedCallCount} loading={call.missedCallsLoading}
          error={call.missedCallsError} onRetry={call.refreshMissedCalls} markMissedCallsSeen={call.markMissedCallsSeen}
          firebaseStatus={call.firebaseStatus} firebaseError={call.firebaseError} pushEnabled={call.pushEnabled}
          pushReason={call.pushReason} notificationPermission={call.notificationPermission}
          enableCallNotifications={() => void call.enableCallNotifications?.()} soundBlocked={call.soundBlocked}
          enableCallSound={() => void call.enableCallSound()} active inCall={inCall}
          onCallBack={missed => { void call.startCall(missed.caller.name, missed.type === "video"); }}
        />
        <Link href="/missed-calls" className="text-xs text-muted-foreground underline">{getMissedCallsCopy(lang).inbox_title}</Link>
        <h2 className="m-0 text-sm font-black text-foreground">{t("callContacts")}</h2>
        {contacts.length === 0 ? noContacts : <ul className="m-0 flex list-none flex-col gap-2 p-0">{contacts.map(c => contactRow(c, ["voice", "video"]))}</ul>}
      </div>
    );
  } else {
    body = (
      <div className="space-y-3">
        <h2 className="m-0 text-sm font-black text-foreground">{t("contactsAll")}</h2>
        {contacts.length === 0 ? noContacts : <ul className="m-0 flex list-none flex-col gap-2 p-0">{contacts.map(c => contactRow(c, ["message", "voice", "video"]))}</ul>}
      </div>
    );
  }

  return (
    <main dir={dir} lang={lang === "de" ? "de-DE" : lang} className="mx-auto min-h-[70vh] w-full max-w-2xl px-4 py-5" data-testid="comm-hub">
      <h1 className="m-0 mb-3 text-xl font-black text-foreground">{t("title")}</h1>
      <div role="tablist" aria-label={t("title")} className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {TABS.map(x => (
          <button key={x.key} type="button" role="tab" id={`hub-tab-${x.key}`} aria-selected={tab === x.key} data-testid={`hub-tab-${x.key}`}
            onClick={() => chooseTab(x.key)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold ${tab === x.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
            {t(x.label)}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`hub-tab-${tab}`}>{body}</div>
    </main>
  );
}
