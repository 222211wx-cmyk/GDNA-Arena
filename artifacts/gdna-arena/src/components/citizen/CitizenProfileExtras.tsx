import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  Phone, Video, Mic, MessageCircle, MessageSquareText, UserPlus, Send, MoreVertical, Menu,
  Link2, Share2, Images, Newspaper, Heart, Loader2,
} from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@workspace/gdna-ds/components/ui/dropdown-menu";
import { useToast } from "@workspace/gdna-ds/hooks/use-toast";
import { useOptionalCallContext } from "@/contexts/CallContext";
import { citizenMediaSrc, citizenProfileHref } from "@/lib/citizen";
import { apiPath } from "@/lib/network";
import type { CitizenProfile } from "@/hooks/use-citizen";

/** Actions that belong to THIS profile only: call menu, add friend, invite, and the profile's own ⋮ / ☰ menus. */
export function ProfileToolbar({ citizen, onMessage, showMenus = true }: { citizen: CitizenProfile; onMessage: (c: CitizenProfile) => void; showMenus?: boolean }) {
  const call = useOptionalCallContext();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [inviting, setInviting] = useState(false);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}${citizenProfileHref(citizen.username)}`;

  const startCall = (video: boolean) => {
    if (!call) { onMessage(citizen); return; }
    void call.startCall(citizen.username, video);
  };

  async function invite() {
    setInviting(true);
    try {
      const r = await fetch(apiPath("/api/contacts/invites"), {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: citizen.username, kind: "invite" }),
      });
      const j = await r.json().catch(() => ({}));
      toast({
        title: r.ok ? (j.accepted ? "تمت الإضافة إلى جهات اتصالك" : j.pending ? "الدعوة مرسلة من قبل" : "تم إرسال الدعوة") : (j.error ?? "تعذّر إرسال الدعوة"),
        variant: r.ok ? undefined : "destructive",
      });
    } finally { setInviting(false); }
  }

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(url); toast({ title: "تم نسخ رابط الملف" }); }
    catch { toast({ title: url }); }
  };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: citizen.displayName, url }); return; } catch { return; } }
    await copyLink();
  };
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="profile-toolbar">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="gap-1.5" data-testid="button-call-menu"><Phone className="size-4" /> اتصال</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => onMessage(citizen)} data-testid="call-menu-message"><MessageCircle className="size-4" /> مراسلة</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onMessage(citizen)} data-testid="call-menu-text"><MessageSquareText className="size-4" /> رسالة نصية</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onMessage(citizen)} data-testid="call-menu-audio"><Mic className="size-4" /> رسالة صوتية</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => startCall(false)} data-testid="call-menu-voice"><Phone className="size-4" /> مكالمة صوتية</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => startCall(true)} data-testid="call-menu-video"><Video className="size-4" /> مكالمة فيديو</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button variant="outline" className="gap-1.5" onClick={() => navigate("/messages?contacts=add")} data-testid="button-add-friend">
        <UserPlus className="size-4" /> إضافة صديق
      </Button>
      <Button variant="outline" className="gap-1.5" onClick={() => void invite()} disabled={inviting} data-testid="button-invite">
        {inviting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} دعوة
      </Button>

      {showMenus && <><DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="المزيد" data-testid="button-profile-more"><MoreVertical className="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => void copyLink()}><Link2 className="size-4" /> نسخ رابط الملف</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void share()}><Share2 className="size-4" /> مشاركة الملف</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="قائمة الملف" data-testid="button-profile-menu"><Menu className="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => jump("profile-posts")}><Newspaper className="size-4" /> المنشورات</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => jump("profile-gallery")}><Images className="size-4" /> المعرض</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => jump("profile-videos")}><Video className="size-4" /> المقاطع</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu></>}
    </div>
  );
}

export interface ProfilePost { id: number; content: string; imageUrl: string | null; mediaType: string | null; likes: number; createdAt: string }

/** This citizen's visible posts (null while loading). Gallery = the posts that carry an image or video. */
export function useProfilePosts(username: string): ProfilePost[] | null {
  const [posts, setPosts] = useState<ProfilePost[] | null>(null);
  useEffect(() => {
    let alive = true;
    setPosts(null);
    fetch(apiPath(`/api/social/v2/user/${encodeURIComponent(username)}/posts`), { credentials: "include" })
      .then(r => (r.ok ? r.json() : { posts: [] }))
      .then(j => { if (alive) setPosts(j.posts ?? []); })
      .catch(() => { if (alive) setPosts([]); });
    return () => { alive = false; };
  }, [username]);
  return posts;
}

export function PostsList({ posts }: { posts: ProfilePost[] }) {
  if (posts.length === 0) return <p className="rounded-md border bg-card px-3 py-4 text-center text-xs text-muted-foreground" data-testid="profile-posts-empty">لا توجد منشورات.</p>;
  return (
    <ul className="space-y-2">
      {posts.map(p => (
        <li key={p.id} className="rounded-md border bg-card p-3 text-sm" data-testid={`profile-post-${p.id}`}>
          <p className="whitespace-pre-wrap break-words">{p.content}</p>
          {p.imageUrl && (p.mediaType === "video"
            ? <video src={citizenMediaSrc(p.imageUrl)} className="mt-2 max-h-64 w-full rounded-md object-cover" controls preload="metadata" />
            : <img src={citizenMediaSrc(p.imageUrl)} alt="" className="mt-2 max-h-64 w-full rounded-md object-cover" loading="lazy" />)}
          <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Heart className="size-3" /> {p.likes} · {new Date(p.createdAt).toLocaleDateString()}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function MediaGrid({ posts, emptyText = "لا توجد صور أو فيديوهات." }: { posts: ProfilePost[]; emptyText?: string }) {
  const media = posts.filter(p => p.imageUrl);
  if (media.length === 0) return <p className="rounded-md border bg-card px-3 py-4 text-center text-xs text-muted-foreground" data-testid="profile-gallery-empty">{emptyText}</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {media.map(p => (
        <div key={p.id} className="overflow-hidden rounded-md border bg-muted" data-testid={`profile-media-${p.id}`}>
          {p.mediaType === "video"
            ? <video src={citizenMediaSrc(p.imageUrl)} className="aspect-square w-full object-cover" controls preload="metadata" />
            : <img src={citizenMediaSrc(p.imageUrl)} alt="" className="aspect-square w-full object-cover" loading="lazy" />}
        </div>
      ))}
    </div>
  );
}

/** Posts + gallery stacked (used by the compact drawer). */
export function ProfilePosts({ username }: { username: string }) {
  const posts = useProfilePosts(username);
  if (posts === null) return <div className="flex justify-center py-4"><Loader2 className="size-4 animate-spin text-muted-foreground" /></div>;
  return (
    <div className="space-y-4" data-testid="profile-posts-section">
      <section id="profile-posts">
        <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium"><Newspaper className="size-4" /> المنشورات ({posts.length})</p>
        <PostsList posts={posts} />
      </section>
      <section id="profile-gallery">
        <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium"><Images className="size-4" /> المعرض ({posts.filter(p => p.imageUrl).length})</p>
        <MediaGrid posts={posts} />
      </section>
    </div>
  );
}
