import { useState } from "react";
import { Link } from "wouter";
import { Download, MessageCircle, Plus, Layers } from "lucide-react";
import { Card, CardContent } from "@workspace/gdna-ds/components/ui/card";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Input } from "@workspace/gdna-ds/components/ui/input";
import { Textarea } from "@workspace/gdna-ds/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/gdna-ds/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/gdna-ds/components/ui/select";
import { useToast } from "@workspace/gdna-ds/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";
import { useCreateListing, useTemplates, type CitizenListing, type TemplateKind } from "@/hooks/use-citizen-listings";

const KINDS: { id: TemplateKind; icon: string; ar: string; en: string }[] = [
  { id: "stream_overlay", icon: "📺", ar: "إطارات البث", en: "Stream Overlays" },
  { id: "video_kit", icon: "🎞️", ar: "حزم الفيديو", en: "Video Kits" },
  { id: "ai_prompt", icon: "🤖", ar: "برومبتات AI", en: "AI Prompts" },
  { id: "web_template", icon: "🌐", ar: "قوالب الويب", en: "Web Templates" },
];

const orderHref = (meId: number, l: CitizenListing) =>
  `/chat?discussionId=${encodeURIComponent(`1-1_${meId}_${l.seller.userId}`)}&prestataireId=${l.seller.userId}&serviceId=${l.id}`;

/** قوالب وأدوات جاهزة: templates are creators-gate services; ordering reuses the /chat service order room. */
export default function TemplatesSection() {
  const { lang } = useLang();
  const ar = lang === "ar";
  const tx = (a: string, e: string) => (ar ? a : e);
  const { user } = useAuth();
  const [kind, setKind] = useState<TemplateKind | undefined>();
  const { data, isLoading } = useTemplates(kind);
  const items = data?.listings ?? [];

  return (
    <section className="mb-4 rounded-lg border bg-card p-3" dir={ar ? "rtl" : "ltr"} data-testid="templates-section">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold"><Layers className="size-4 text-primary" />{tx("قوالب وأدوات جاهزة", "Ready-to-Use Templates & Creator Tools")}</h2>
        {user && <PublishTemplate tx={tx} />}
      </div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        <Button size="sm" variant={kind ? "outline" : "default"} onClick={() => setKind(undefined)} className="shrink-0">{tx("الكل", "All")}</Button>
        {KINDS.map((k) => (
          <Button key={k.id} size="sm" variant={kind === k.id ? "default" : "outline"} onClick={() => setKind(k.id)} className="shrink-0" data-testid={`template-kind-${k.id}`}>
            {k.icon} {ar ? k.ar : k.en}
          </Button>
        ))}
      </div>
      {isLoading ? <p className="text-xs text-muted-foreground">...</p> : items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{tx("لا توجد قوالب بعد. كن أول من ينشر قالباً.", "No templates yet. Be the first to publish one.")}</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((l) => {
            const k = KINDS.find((x) => x.id === l.templateKind);
            return (
              <Card key={l.id}><CardContent className="space-y-1.5 p-3" data-testid={`template-${l.id}`}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold">{k?.icon} {l.title}</h3>
                  <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">{l.price === 0 ? tx("مجاني", "Free") : `${l.price} MAD`}</span>
                </div>
                <p className="line-clamp-3 text-xs text-muted-foreground">{l.description}</p>
                <p className="text-[11px] text-muted-foreground">{ar ? k?.ar : k?.en} · {l.seller.displayName || l.seller.username}</p>
                <div className="flex flex-wrap justify-end gap-2">
                  {l.downloadUrl && (
                    <Button asChild size="sm" variant="outline" className="gap-1.5">
                      <a href={l.downloadUrl} target="_blank" rel="noopener noreferrer"><Download className="size-4" />{tx("تحميل", "Download")}</a>
                    </Button>
                  )}
                  {user && !l.seller.isSelf && l.seller.canMessage && (
                    <Button asChild size="sm" className="gap-1.5" data-testid={`template-order-${l.id}`}>
                      <Link href={orderHref(user.id, l)}><MessageCircle className="size-4" />{l.price === 0 ? tx("اطلب في الدردشة", "Get via chat") : tx("اطلب الآن", "Order now")}</Link>
                    </Button>
                  )}
                </div>
              </CardContent></Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

function PublishTemplate({ tx }: { tx: (a: string, e: string) => string }) {
  const { toast } = useToast();
  const create = useCreateListing();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<TemplateKind>("stream_overlay");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [days, setDays] = useState("1");
  const [url, setUrl] = useState("");
  const urlOk = url === "" || /^https:\/\//i.test(url);
  const valid = title.trim() && description.trim() && price !== "" && Number(price) >= 0 && Number.isInteger(Number(days)) && Number(days) >= 1 && urlOk;

  const submit = () => {
    if (!valid) return;
    create.mutate(
      { type: "service", gate: "creators", templateKind: kind, title: title.trim(), description: description.trim(), price: Number(price),
        deliveryDays: Number(days), guarantee: tx("تسليم عبر الدردشة", "Delivered via chat"), ...(url ? { assetUrl: url } : {}) },
      {
        onSuccess: () => { toast({ title: tx("تم نشر القالب", "Template published") }); setTitle(""); setDescription(""); setPrice(""); setUrl(""); setOpen(false); },
        onError: (e) => toast({ title: tx("فشل النشر", "Publish failed"), description: (e as Error).message, variant: "destructive" }),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" className="gap-1.5" data-testid="button-publish-template"><Plus className="size-4" />{tx("انشر قالباً", "Publish template")}</Button></DialogTrigger>
      <DialogContent className="citizen-light bg-card">
        <DialogHeader><DialogTitle>{tx("قالب جديد", "New template")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Select value={kind} onValueChange={(v) => setKind(v as TemplateKind)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{KINDS.map((k) => <SelectItem key={k.id} value={k.id}>{k.icon} {tx(k.ar, k.en)}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={title} maxLength={120} placeholder={tx("العنوان", "Title")} onChange={(e) => setTitle(e.target.value)} />
          <Textarea value={description} maxLength={2000} placeholder={tx("الوصف", "Description")} onChange={(e) => setDescription(e.target.value)} className="min-h-24" />
          <div className="grid grid-cols-2 gap-3">
            <Input type="number" min={0} value={price} placeholder={tx("السعر (0 = مجاني)", "Price (0 = free)")} onChange={(e) => setPrice(e.target.value)} />
            <Input type="number" min={1} max={365} value={days} placeholder={tx("أيام التسليم", "Delivery days")} onChange={(e) => setDays(e.target.value)} />
          </div>
          <Input value={url} maxLength={500} placeholder={tx("رابط التحميل https (يظهر للمجاني فقط)", "https download link (shown for free templates only)")} onChange={(e) => setUrl(e.target.value)} />
          {!urlOk && <p className="text-xs text-destructive">https://</p>}
          <Button onClick={submit} disabled={!valid || create.isPending} className="w-full">{tx("نشر", "Publish")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
