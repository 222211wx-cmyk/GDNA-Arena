import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Plus, Trash2, Store, Wrench, Loader2, MapPin, Zap, Search, ShieldCheck, Clock, MessageCircle } from "lucide-react";
import { Card, CardContent } from "@workspace/gdna-ds/components/ui/card";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Input } from "@workspace/gdna-ds/components/ui/input";
import { Textarea } from "@workspace/gdna-ds/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@workspace/gdna-ds/components/ui/avatar";
import { Label } from "@workspace/gdna-ds/components/ui/label";
import { Skeleton } from "@workspace/gdna-ds/components/ui/skeleton";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@workspace/gdna-ds/components/ui/empty";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@workspace/gdna-ds/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@workspace/gdna-ds/components/ui/select";
import { useToast } from "@workspace/gdna-ds/hooks/use-toast";
import { CitizenShell } from "@/components/citizen/CitizenShell";
import CitizenAssistant from "@/components/citizen/CitizenAssistant";
import GdnaAssistButton from "@/components/gdna/GdnaAssistButton";
import { UnifiedMessenger } from "@/components/messenger/UnifiedMessenger";
import { citizenProfileHref, citizenMediaSrc } from "@/lib/citizen";
import { useCitizenMeta } from "@/hooks/use-citizen";
import {
  useCitizenListings, useCreateListing, useDeleteListing, useServicesRadar, useMyLiveDrops, useIncomingLiveDrops,
  useCreateLiveDrop, useRespondLiveDrop,
  type ListingType, type CitizenListing, type ServiceGate, type LiveDrop,
} from "@/hooks/use-citizen-listings";
import { useAuth } from "@/contexts/AuthContext";

const NONE = "__none__";

export default function ListingsView({ type }: { type: ListingType }) {
  return type === "service" ? <ServicesTab /> : <ListingsBody type={type} />;
}

function ListingsBody({ type }: { type: ListingType }) {
  const isMarket = type === "market";
  const { toast } = useToast();
  const meta = useCitizenMeta();
  const [city, setCity] = useState<string>(NONE);
  const { data, isLoading, isError, refetch } = useCitizenListings(type, city === NONE ? undefined : city);
  const listings = data?.listings ?? [];
  const remove = useDeleteListing();

  return (
    <CitizenShell activeTab={isMarket ? "market" : "services"}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          {isMarket ? <Store className="size-5 text-primary" /> : <Wrench className="size-5 text-primary" />}
          {isMarket ? "السوق" : "الخدمات"}
        </h1>
        <div className="flex items-center gap-2">
          <CitizenAssistant section={isMarket ? "market" : "services"} triggerLabel="مساعد" />
          <GdnaAssistButton
            section="souk"
            label="GDNA"
            prompt={isMarket ? "ساعدني في السوق. راجع النص قبل الإرسال." : "ساعدني في الخدمات. راجع النص قبل الإرسال."}
          />
          <CreateListingDialog type={type} cities={meta.data?.cities ?? []} />
        </div>
      </div>

      <div className="mb-4">
        <Label className="mb-1 block text-xs text-muted-foreground">تصفية بالمدينة</Label>
        <Select value={city} onValueChange={setCity}>
          <SelectTrigger className="max-w-xs" data-testid="select-listing-city"><SelectValue placeholder="كل المدن" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>كل المدن</SelectItem>
            {(meta.data?.cities ?? []).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-lg" />)}
        </div>
      ) : isError ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>تعذّر التحميل</EmptyTitle>
            <EmptyDescription>حدث خطأ أثناء الجلب.</EmptyDescription>
          </EmptyHeader>
          <Button onClick={() => refetch()}>إعادة المحاولة</Button>
        </Empty>
      ) : listings.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{isMarket ? "لا توجد إعلانات بعد" : "لا توجد خدمات بعد"}</EmptyTitle>
            <EmptyDescription>كن أول من ينشر.</EmptyDescription>
          </EmptyHeader>
          <CreateListingDialog type={type} cities={meta.data?.cities ?? []} />
        </Empty>
      ) : (
        <div className="space-y-3">
          {listings.map((l) => (
            <ListingCard
              key={l.id}
              listing={l}
              onDelete={() =>
                remove.mutate(
                  { id: l.id, type },
                  {
                    onSuccess: () => toast({ title: "تم الحذف" }),
                    onError: (e) => toast({ title: "فشل الحذف", description: (e as Error).message, variant: "destructive" }),
                  },
                )
              }
              deleting={remove.isPending}
            />
          ))}
        </div>
      )}
    </CitizenShell>
  );
}

// ── Services tab: gates + live radar + light list; full details live inside the provider profile ──
const GATES: { id: ServiceGate; label: string }[] = [
  { id: "ai_lab", label: "AI LAB" },
  { id: "creators", label: "CREATORS ARENA" },
  { id: "cyber_vault", label: "CYBER VAULT" },
  { id: "growth", label: "GROWTH COMMAND" },
];
const gateLabel = (g: ServiceGate | null) => GATES.find((x) => x.id === g)?.label ?? "";
const orderHref = (meId: number, l: CitizenListing) =>
  `/chat?discussionId=${encodeURIComponent(`1-1_${meId}_${l.seller.userId}`)}&prestataireId=${l.seller.userId}&serviceId=${l.id}`;
const initialsOf = (s: CitizenListing["seller"]) => (s.displayName || s.username).slice(0, 2).toUpperCase();

function ServicesTab() {
  const { toast } = useToast();
  const { user } = useAuth();
  const meta = useCitizenMeta();
  const [gate, setGate] = useState<ServiceGate | undefined>();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const { data, isLoading, isError, refetch } = useCitizenListings("service", undefined, gate, q || undefined);
  const radar = useServicesRadar(gate, q || undefined);
  const listings = data?.listings ?? [];
  const remove = useDeleteListing();
  const [open, setOpen] = useState<number | null>(null); // provider userId
  const providers = Array.from(new Map(listings.map((l) => [l.seller.userId, l])).values());
  const openProvider = providers.find((l) => l.seller.userId === open)?.seller;
  const r = radar.data;

  return (
    <CitizenShell activeTab="services">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-bold"><Wrench className="size-5 text-primary" /> الخدمات</h1>
        <div className="flex items-center gap-2">
          {user && <LiveDropDialog />}
          <CreateListingDialog type="service" cities={meta.data?.cities ?? []} />
        </div>
      </div>

      {/* Gates */}
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1" data-testid="services-gates">
        <Button size="sm" variant={gate ? "outline" : "default"} onClick={() => setGate(undefined)} className="shrink-0">الكل</Button>
        {GATES.map((g) => (
          <Button key={g.id} size="sm" variant={gate === g.id ? "default" : "outline"} onClick={() => setGate(g.id)} className="shrink-0" data-testid={`gate-${g.id}`}>{g.label}</Button>
        ))}
      </div>

      {/* Smart search */}
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="ابحث في الخدمات..." className="ps-9" data-testid="input-services-search" />
      </div>

      {/* Live radar: server numbers only */}
      <p className="mb-3 text-xs text-muted-foreground" data-testid="services-radar">
        {radar.isError ? "الرادار غير متاح الآن" : !r ? "..." : (
          <>
            <span className="text-green-600">●</span> {r.onlineUsers} متصل الآن · {r.experts} خبير متصل · Arcotime نشط {r.arcotimeNow}
            {q.length >= 2 && <> · {r.sameSearch} يبحث عن نفس الشيء</>}
          </>
        )}
      </p>

      <DropsPanel />

      {/* Providers row */}
      {providers.length > 0 && (
        <div className="mb-3 flex gap-3 overflow-x-auto pb-2" data-testid="services-providers">
          {providers.map((l) => (
            <button key={l.seller.userId} type="button" onClick={() => setOpen(l.seller.userId)} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <span className="relative">
                <Avatar className="size-14">
                  {l.seller.avatarUrl && <AvatarImage src={citizenMediaSrc(l.seller.avatarUrl)} alt={l.seller.displayName} />}
                  <AvatarFallback className="bg-secondary text-secondary-foreground">{initialsOf(l.seller)}</AvatarFallback>
                </Avatar>
                {l.online && <span className="absolute bottom-0 end-0 size-3.5 rounded-full border-2 border-background bg-green-500" />}
              </span>
              <span className="w-full truncate text-center text-[11px]">{l.seller.displayName || l.seller.username}</span>
            </button>
          ))}
        </div>
      )}

      {/* Light vertical list */}
      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>
      ) : isError ? (
        <Empty><EmptyHeader><EmptyTitle>تعذّر التحميل</EmptyTitle><EmptyDescription>حدث خطأ أثناء الجلب.</EmptyDescription></EmptyHeader>
          <Button onClick={() => refetch()}>إعادة المحاولة</Button></Empty>
      ) : listings.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>{q || gate ? "لا توجد نتائج" : "لا توجد خدمات بعد"}</EmptyTitle><EmptyDescription>كن أول من ينشر.</EmptyDescription></EmptyHeader>
          <CreateListingDialog type="service" cities={meta.data?.cities ?? []} /></Empty>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {listings.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => setOpen(l.seller.userId)} className="flex w-full items-center gap-3 p-3 text-start" data-testid={`row-service-${l.id}`}>
                <Avatar className="size-10 shrink-0">
                  {l.seller.avatarUrl && <AvatarImage src={citizenMediaSrc(l.seller.avatarUrl)} alt="" />}
                  <AvatarFallback className="bg-secondary text-xs">{initialsOf(l.seller)}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{l.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{l.description}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                    <span className="font-bold text-primary">{l.price} د.م</span>
                    {l.deliveryDays != null && <span className="inline-flex items-center gap-0.5"><Clock className="size-3" />{l.deliveryDays} يوم</span>}
                    {l.guarantee && <span className="inline-flex items-center gap-0.5"><ShieldCheck className="size-3" />ضمان</span>}
                    {l.gate && <span>{gateLabel(l.gate)}</span>}
                  </span>
                </span>
                {l.online && <span className="size-2.5 shrink-0 rounded-full bg-green-500" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Provider profile: optional, opens on tap only */}
      <Dialog open={open !== null} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        <DialogContent className="citizen-light max-h-[85dvh] overflow-y-auto bg-card">
          {openProvider && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <Avatar className="size-12">
                    {openProvider.avatarUrl && <AvatarImage src={citizenMediaSrc(openProvider.avatarUrl)} alt="" />}
                    <AvatarFallback className="bg-secondary">{(openProvider.displayName || openProvider.username).slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="block truncate">{openProvider.displayName || openProvider.username}</span>
                    <span className={`text-xs font-normal ${providers.find((l) => l.seller.userId === open)?.online ? "text-green-600" : "text-muted-foreground"}`}>
                      {providers.find((l) => l.seller.userId === open)?.online ? "● متصل الآن" : "غير متصل"}
                      {openProvider.city ? ` · ${openProvider.city}` : ""}
                    </span>
                  </span>
                </DialogTitle>
              </DialogHeader>
              {openProvider.bio && <p className="text-sm text-muted-foreground">{openProvider.bio}</p>}
              <Link href={citizenProfileHref(openProvider.username)} className="text-xs text-primary underline">الملف الكامل</Link>
              <div className="space-y-3">
                {listings.filter((l) => l.seller.userId === open).map((l) => (
                  <Card key={l.id} className="border"><CardContent className="space-y-2 p-3" data-testid={`card-listing-${l.id}`}>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{l.title}</h3>
                      <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-sm font-bold text-primary">{l.price} د.م</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{l.description}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {l.deliveryDays != null && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />التسليم: {l.deliveryDays} يوم</span>}
                      {l.guarantee && <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5" />الضمان: {l.guarantee}</span>}
                      {l.gate && <span>{gateLabel(l.gate)}</span>}
                    </div>
                    <div className="flex justify-end gap-2">
                      {l.seller.isSelf ? (
                        <Button variant="outline" size="icon" disabled={remove.isPending} data-testid={`button-delete-listing-${l.id}`}
                          onClick={() => remove.mutate({ id: l.id, type: "service" }, {
                            onSuccess: () => toast({ title: "تم الحذف" }),
                            onError: (e) => toast({ title: "فشل الحذف", description: (e as Error).message, variant: "destructive" }),
                          })}>
                          {remove.isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                        </Button>
                      ) : user && l.seller.canMessage ? (
                        <Button asChild size="sm" className="gap-1.5" data-testid={`button-order-${l.id}`}>
                          <Link href={orderHref(user.id, l)}><MessageCircle className="size-4" /> اطلب عبر الشات</Link>
                        </Button>
                      ) : null}
                    </div>
                  </CardContent></Card>
                ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </CitizenShell>
  );
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [active]);
  return now;
}

function DropsPanel() {
  const { toast } = useToast();
  const { user } = useAuth();
  const mine = useMyLiveDrops();
  const incoming = useIncomingLiveDrops();
  const respond = useRespondLiveDrop();
  const mineDrops = (mine.data?.drops ?? []).filter((d) => d.status === "pending" || d.status === "accepted" || (Date.now() - new Date(d.createdAt).getTime() < 3_600_000));
  const inc = incoming.data?.drops ?? [];
  const now = useNow(mineDrops.some((d) => d.status === "pending") || inc.length > 0);
  const left = (d: LiveDrop) => { const s = Math.max(0, Math.floor((new Date(d.expiresAt).getTime() - now) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  if (!mineDrops.length && !inc.length) return null;
  return (
    <div className="mb-3 space-y-2" data-testid="live-drops-panel">
      {inc.map((d) => (
        <Card key={`in-${d.id}`} className="border-primary/40"><CardContent className="space-y-2 p-3">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-bold text-primary"><Zap className="size-3.5" />Live Drop · {gateLabel(d.gate)}</span>
            <span>{left(d)}</span>
          </div>
          <p className="text-sm font-semibold">{d.title}</p>
          {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
          {d.budget != null && <p className="text-xs">الميزانية: {d.budget} د.م</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" disabled={respond.isPending} onClick={() => respond.mutate({ id: d.id, accept: false }, { onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }) })}>رفض</Button>
            <Button size="sm" disabled={respond.isPending} data-testid={`drop-accept-${d.id}`}
              onClick={() => respond.mutate({ id: d.id, accept: true }, { onSuccess: () => toast({ title: "قبلت المهمة، افتح الشات مع الطالب" }), onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }) })}>قبول</Button>
          </div>
        </CardContent></Card>
      ))}
      {mineDrops.map((d) => (
        <Card key={`mine-${d.id}`}><CardContent className="space-y-1 p-3" data-testid={`my-drop-${d.id}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-bold"><Zap className="size-3.5 text-primary" />{d.title}</span>
            <span className={d.status === "accepted" ? "text-green-600" : d.status === "pending" ? "text-amber-600" : "text-destructive"}>
              {d.status === "pending" ? "في انتظار" : d.status === "accepted" ? "مقبولة" : d.status === "rejected" ? "مرفوضة" : "انتهت المهلة"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {d.status === "pending" && `أُرسلت إلى ${d.targets} خبير متصل · ${d.pending} لم يرد بعد · ${left(d)}`}
            {d.status === "accepted" && "وافق خبير على مهمتك."}
            {d.status === "rejected" && `رفضها كل الخبراء (${d.targets}).`}
            {d.status === "expired" && "لم يرد أي خبير خلال 15 دقيقة."}
          </p>
          {d.status === "accepted" && d.acceptedBy && d.acceptedServiceId && user && (
            <Button asChild size="sm" className="mt-1"><Link href={`/chat?discussionId=${encodeURIComponent(`1-1_${user.id}_${d.acceptedBy}`)}&prestataireId=${d.acceptedBy}&serviceId=${d.acceptedServiceId}`}>فتح الشات</Link></Button>
          )}
        </CardContent></Card>
      ))}
    </div>
  );
}

function LiveDropDialog() {
  const { toast } = useToast();
  const create = useCreateLiveDrop();
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState<ServiceGate>("ai_lab");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const submit = () => {
    create.mutate(
      { gate, title: title.trim(), description: description.trim() || undefined, budget: budget === "" ? undefined : Number(budget) },
      {
        onSuccess: (d) => { toast({ title: `أُرسلت إلى ${d.targets} خبير متصل` }); setOpen(false); setTitle(""); setDescription(""); setBudget(""); },
        onError: (e) => toast({
          title: (e as Error & { code?: string }).code === "no_experts_online" ? "لا يوجد خبير متصل الآن في هذه البوابة" : "فشل الإرسال",
          description: (e as Error & { code?: string }).code === "no_experts_online" ? "لم يُنشأ أي طلب. جرّب بوابة أخرى أو لاحقا." : (e as Error).message,
          variant: "destructive",
        }),
      },
    );
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1.5" data-testid="button-live-drop"><Zap className="size-4" /> Live Drop</Button>
      </DialogTrigger>
      <DialogContent className="citizen-light bg-card">
        <DialogHeader><DialogTitle>مهمة عاجلة (Live Drop)</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">تصل فقط للخبراء المتصلين الآن في البوابة. إن لم يوجد أحد لن يُنشأ الطلب.</p>
        <div className="space-y-3">
          <Select value={gate} onValueChange={(v) => setGate(v as ServiceGate)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{GATES.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={title} maxLength={120} placeholder="ما المطلوب؟" onChange={(e) => setTitle(e.target.value)} data-testid="input-drop-title" />
          <Textarea value={description} maxLength={1000} placeholder="تفاصيل (اختياري)" onChange={(e) => setDescription(e.target.value)} />
          <Input type="number" min={0} value={budget} placeholder="الميزانية د.م (اختياري)" onChange={(e) => setBudget(e.target.value)} />
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={!title.trim() || create.isPending} data-testid="button-submit-drop">
            {create.isPending ? <Loader2 className="size-4 animate-spin" /> : "إرسال للخبراء المتصلين"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ListingCard({
  listing, onDelete, deleting,
}: { listing: CitizenListing; onDelete: () => void; deleting: boolean }) {
  const s = listing.seller;
  const initials = (s.displayName || s.username).slice(0, 2).toUpperCase();
  return (
    <Card className="border bg-card" data-testid={`card-listing-${listing.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-semibold" data-testid={`text-listing-title-${listing.id}`}>{listing.title}</h3>
            <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{listing.description}</p>
          </div>
          <span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-sm font-bold text-primary" data-testid={`text-price-${listing.id}`}>
            {listing.price} د.م
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
          <Link href={citizenProfileHref(s.username)} className="flex min-w-0 items-center gap-2">
            <Avatar className="size-8">
              {s.avatarUrl && <AvatarImage src={citizenMediaSrc(s.avatarUrl)} alt={s.displayName} />}
              <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">{initials}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{s.displayName}</span>
              {(listing.city || s.city) && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3" /> {listing.city ?? s.city}
                </span>
              )}
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            {s.canMessage && (
              <UnifiedMessenger peerId={s.userId} peerUsername={s.username} context={`listing-${listing.id}`} triggerLabel="مراسلة" />
            )}
            {s.isSelf && (
              <Button variant="outline" size="icon" onClick={onDelete} disabled={deleting} data-testid={`button-delete-listing-${listing.id}`}>
                {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CreateListingDialog({ type, cities }: { type: ListingType; cities: string[] }) {
  const { toast } = useToast();
  const create = useCreateListing();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState<string>(NONE);
  const [gate, setGate] = useState<ServiceGate>("ai_lab");
  const [days, setDays] = useState("");
  const [guarantee, setGuarantee] = useState("");
  const isService = type === "service";

  const reset = () => { setTitle(""); setDescription(""); setPrice(""); setCity(NONE); setDays(""); setGuarantee(""); };
  const valid = title.trim().length > 0 && description.trim().length > 0 && Number(price) >= 0 && price !== "" &&
    (!isService || (Number.isInteger(Number(days)) && Number(days) >= 1 && guarantee.trim().length > 0));

  const submit = () => {
    if (!valid) return;
    create.mutate(
      { type, title: title.trim(), description: description.trim(), price: Number(price), city: city === NONE ? null : city,
        ...(isService ? { gate, deliveryDays: Number(days), guarantee: guarantee.trim() } : {}) },
      {
        onSuccess: () => { toast({ title: "تم النشر" }); reset(); setOpen(false); },
        onError: (e) => toast({ title: "فشل النشر", description: (e as Error).message, variant: "destructive" }),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5" data-testid="button-new-listing">
          <Plus className="size-4" /> نشر
        </Button>
      </DialogTrigger>
      <DialogContent className="citizen-light bg-card">
        <DialogHeader>
          <DialogTitle>{type === "market" ? "إعلان جديد" : "خدمة جديدة"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="mb-1 block text-sm">العنوان</Label>
            <Input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} data-testid="input-listing-title" />
          </div>
          <div>
            <Label className="mb-1 block text-sm">الوصف</Label>
            <Textarea value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} className="min-h-24" data-testid="input-listing-description" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1 block text-sm">السعر (د.م)</Label>
              <Input type="number" inputMode="numeric" min={0} value={price} onChange={(e) => setPrice(e.target.value)} data-testid="input-listing-price" />
            </div>
            <div>
              <Label className="mb-1 block text-sm">المدينة</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger data-testid="select-new-listing-city"><SelectValue placeholder="اختر" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>غير محدد</SelectItem>
                  {cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        {isService && (
          <div className="space-y-3">
            <Select value={gate} onValueChange={(v) => setGate(v as ServiceGate)}>
              <SelectTrigger data-testid="select-service-gate"><SelectValue /></SelectTrigger>
              <SelectContent>{GATES.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}</SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Input type="number" inputMode="numeric" min={1} max={365} value={days} placeholder="وقت التسليم (أيام)" onChange={(e) => setDays(e.target.value)} data-testid="input-service-days" />
              <Input value={guarantee} maxLength={200} placeholder="الضمان" onChange={(e) => setGuarantee(e.target.value)} data-testid="input-service-guarantee" />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button onClick={submit} disabled={!valid || create.isPending} data-testid="button-submit-listing">
            {create.isPending ? <Loader2 className="size-4 animate-spin" /> : "نشر"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
