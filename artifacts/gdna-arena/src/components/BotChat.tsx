import { useRef, useState } from "react";
import { useLang } from "@/contexts/LangContext";
import { apiPath } from "@/lib/network";

type Msg = { from: "user" | "ai"; text: string };

/** Compact chat card wired to POST /api/ai/dispatch for a given botId. */
export default function BotChat({
  botId,
  name,
  icon,
  placeholder,
  userContext,
}: {
  botId: string;
  name: string;
  icon: string;
  placeholder?: string;
  userContext?: string;
}) {
  const { lang } = useLang();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function send() {
    const message = input.trim();
    if (!message || busy) return;
    setMessages((m) => [...m, { from: "user", text: message }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch(apiPath("/api/ai/dispatch"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ botId, message, userContext: `lang=${lang}${userContext ? `; ${userContext}` : ""}` }),
      });
      const data = await res.json().catch(() => ({}));
      const text = res.ok && data.reply ? data.reply : `⚠️ ${data.error ?? "AI unavailable"}`;
      setMessages((m) => [...m, { from: "ai", text }]);
    } catch {
      setMessages((m) => [...m, { from: "ai", text: "⚠️ AI unavailable" }]);
    } finally {
      setBusy(false);
      setTimeout(() => endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0);
    }
  }

  return (
    <section dir={lang === "ar" ? "rtl" : "ltr"} aria-label={name} className="mx-auto my-8 w-full max-w-3xl rounded-2xl border border-primary/25 bg-card p-4 text-foreground">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-black"><span>{icon}</span>{name}</h2>
      {messages.length > 0 && (
        <div className="mb-3 max-h-80 space-y-2 overflow-y-auto">
          {messages.map((m, i) => (
            <p key={i} className={`whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${m.from === "user" ? "bg-primary/10" : "bg-muted"}`}>{m.text}</p>
          ))}
          {busy && <p className="animate-pulse text-xs text-muted-foreground">…</p>}
          <div ref={endRef} />
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2">
        <input
          value={input}
          maxLength={4000}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder ?? name}
          className="min-w-0 flex-1 rounded-lg border border-primary/25 bg-background px-3 py-2 text-sm"
        />
        <button type="submit" disabled={busy || !input.trim()} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">➤</button>
      </form>
    </section>
  );
}
