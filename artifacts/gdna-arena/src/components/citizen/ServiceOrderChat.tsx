import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, Send } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Textarea } from "@workspace/gdna-ds/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@workspace/gdna-ds/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { citizenFetch, citizenMediaSrc } from "@/lib/citizen";
import type { CitizenListing } from "@/hooks/use-citizen-listings";
import { useCt } from "@/i18n/citizen-copy";

interface RoomMessage { id: number; userId: number | null; username: string; content: string | null; createdAt: string }

/**
 * Order chat for a real service: /chat?discussionId=1-1_<me>_<prestataireId>&prestataireId=<id>&serviceId=<id>.
 * The header shows the real provider. Messages go through the normal direct room, so both sides see them in Messenger.
 */
export default function ServiceOrderChat() {
  const ct = useCt();
  const params = new URLSearchParams(useSearch());
  const { user } = useAuth();
  const qc = useQueryClient();
  const discussionId = params.get("discussionId") ?? "";
  const prestataireId = Number(params.get("prestataireId"));
  const serviceId = Number(params.get("serviceId"));
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const idsOk = Number.isSafeInteger(prestataireId) && prestataireId > 0 && Number.isSafeInteger(serviceId) && serviceId > 0;
  const discussionOk = !!user && discussionId === `1-1_${user.id}_${prestataireId}`;

  const service = useQuery({
    queryKey: ["service-order", serviceId],
    queryFn: () => citizenFetch<CitizenListing>(`/api/citizen-listings/${serviceId}`),
    enabled: idsOk && discussionOk, retry: false,
  });
  const valid = service.data && service.data.type === "service" && service.data.seller.userId === prestataireId && !service.data.seller.isSelf;
  const room = useQuery({
    queryKey: ["service-order-room", prestataireId],
    queryFn: () => citizenFetch<{ room: { id: number } }>("/api/messages/rooms", { method: "POST", body: JSON.stringify({ type: "direct", targetUserId: prestataireId }) }),
    enabled: !!valid, retry: false,
  });
  const roomId = room.data?.room.id;
  const history = useQuery({
    queryKey: ["service-order-messages", roomId],
    queryFn: () => citizenFetch<{ messages: RoomMessage[] }>(`/api/messages/rooms/${roomId}`),
    enabled: !!roomId, refetchInterval: 4000,
  });
  const messages = history.data?.messages ?? [];
  useEffect(() => { if (messages.length > 0) bottom.current?.scrollIntoView({ block: "nearest" }); }, [messages.length]);
  useEffect(() => {
    if (valid && service.data && !draft && history.isSuccess && messages.length === 0) setDraft(ct("oc_hello", { t: service.data.title }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid, history.isSuccess]);

  async function send() {
    const text = draft.trim();
    if (!text || !roomId || !user) return;
    setSending(true); setError(null);
    try {
      await citizenFetch(`/api/messages/rooms/${roomId}/send`, { method: "POST", body: JSON.stringify({ content: text, expectedSenderId: user.id }) });
      setDraft("");
      await qc.invalidateQueries({ queryKey: ["service-order-messages", roomId] });
    } catch (e) { setError((e as Error).message); }
    finally { setSending(false); }
  }

  const fail = (msg: string) => (
    <div className="mx-auto max-w-md p-6 text-center" dir="rtl" data-testid="order-chat-error">
      <p className="mb-3 text-sm">{msg}</p>
      <Link href="/services" className="text-sm text-primary underline">{ct("oc_back")}</Link>
    </div>
  );
  if (!user) return fail(ct("oc_login"));
  if (!idsOk || !discussionOk) return fail(ct("oc_bad_link"));
  if (service.isLoading) return <div className="flex justify-center p-10"><Loader2 className="size-5 animate-spin" /></div>;
  if (service.isError || !valid) return fail(ct("oc_no_service"));
  const p = service.data!.seller;
  const s = service.data!;

  return (
    <div className="mx-auto flex h-[calc(100dvh-48px)] max-w-2xl flex-col bg-background" dir="rtl" data-testid="order-chat">
      <header className="flex items-center gap-3 border-b p-3">
        <Link href="/services" aria-label={ct("back")}><ArrowRight className="size-5" /></Link>
        <Avatar className="size-10">
          {p.avatarUrl && <AvatarImage src={citizenMediaSrc(p.avatarUrl)} alt={p.displayName} />}
          <AvatarFallback>{(p.displayName || p.username).slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold" data-testid="order-chat-name">{p.displayName || p.username}</p>
          <p className="truncate text-xs text-muted-foreground">{s.title} · {s.price} {ct("mad")}{s.deliveryDays != null ? ` · ${ct("days", { n: s.deliveryDays })}` : ""}{s.online ? ` · ${ct("online_inline")}` : ""}</p>
        </div>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {room.isError && <p className="text-center text-sm text-destructive">{(room.error as Error).message}</p>}
        {messages.map((m) => {
          const mine = m.userId === user.id;
          const enc = typeof m.content === "string" && m.content.startsWith("e2e:");
          return (
            <div key={m.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
              <span className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                {enc ? ct("oc_encrypted") : m.content}
              </span>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {error && <p className="px-3 text-xs text-destructive">{error}</p>}
      <div className="flex items-end gap-2 border-t p-3">
        <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-10 flex-1" rows={2} placeholder={ct("oc_write")} data-testid="order-chat-input" />
        <Button onClick={send} disabled={!draft.trim() || !roomId || sending} size="icon" aria-label={ct("send")} data-testid="order-chat-send">
          {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </Button>
      </div>
    </div>
  );
}
