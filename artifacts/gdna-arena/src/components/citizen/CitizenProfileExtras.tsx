import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  Phone, Video, Mic, MessageCircle, MessageSquareText, UserPlus, Send, MoreVertical, Menu,
  Link2, Share2, Images, Newspaper, Heart, Loader2, HousePlus, Lock,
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
import { useCt, type CitizenKey } from "@/i18n/citizen-copy";

/** Hosting invite to a registered citizen (never a guest). Accepting adds both sides as contacts. Not shown on your own profile. */
export function HostButton({ citizen, size = "default", iconOnly = false }: { citizen: Pick<CitizenProfile, "username" | "isSelf">; size?: "default" | "sm" | "icon"; iconOnly?: boolean }) {
  const ct = useCt();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  if (citizen.isSelf) return null;
  async function host() {
    setBusy(true);
    try {
      const r = await fetch(apiPath("/api/contacts/invites"), {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: citizen.username, kind: "host" }),
      });
      const j = await r.json().catch(() => ({}));
      toast({
        title: r.status === 401 ? ct("host_login")
          : r.ok ? (j.accepted ? ct("host_added") : j.pending ? ct("host_already") : ct("host_sent"))
          : (j.error ?? ct("host_failed")),
        variant: r.ok ? undefined : "destructive",
      });
    } finally { setBusy(false); }
  }
  return (
    <Button type="button" variant="outline" size={iconOnly ? "icon" : size} className={iconOnly ? undefined : "gap-1.5"}
      onClick={() => void host()} disabled={busy} aria-label={ct("host")} title={ct("host")} data-testid="button-host">
      {busy ? <Loader2 className="size-4 animate-spin" /> : <HousePlus className="size-4" />}{!iconOnly && ` ${ct("host")}`}
    </Button>
  );
}

/** Share a profile (or a post of it): native share sheet when available, otherwise copy the link. */
export function ShareButton({ username, iconOnly = true }: { username: string; iconOnly?: boolean }) {
  const ct = useCt();
  const { toast } = useToast();
  const url = typeof window === "undefined" ? "" : `${window.location.origin}${citizenProfileHref(username)}`;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ url }); return; } catch { return; } }
    try { await navigator.clipboard.writeText(url); toast({ title: ct("link_copied") }); } catch { toast({ title: url }); }
  };
  return (
    <Button type="button" variant="ghost" size={iconOnly ? "icon" : "sm"} onClick={() => void share()} aria-label={ct("share")} title={ct("share")} data-testid="button-share">
      <Share2 className="size-4" />{!iconOnly && ` ${ct("share")}`}
    </Button>
  );
}

/** Actions that belong to THIS profile only: call menu, add friend, invite, and the profile's own ⋮ / ☰ menus. */
export function ProfileToolbar({ citizen, onMessage, showMenus = true }: { citizen: CitizenProfile; onMessage: (c: CitizenProfile) => void; showMenus?: boolean }) {
  const ct = useCt();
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
        title: r.ok ? (j.accepted ? ct("host_added") : j.pending ? ct("invite_already") : ct("invite_sent")) : (j.error ?? ct("invite_failed")),
        variant: r.ok ? undefined : "destructive",
      });
    } finally { setInviting(false); }
  }

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(url); toast({ title: ct("profile_link_copied") }); }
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
          <Button className="gap-1.5" data-testid="button-call-menu"><Phone className="size-4" /> {ct("call")}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => onMessage(citizen)} data-testid="call-menu-message"><MessageCircle className="size-4" /> {ct("message")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onMessage(citizen)} data-testid="call-menu-text"><MessageSquareText className="size-4" /> {ct("text_message")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onMessage(citizen)} data-testid="call-menu-audio"><Mic className="size-4" /> {ct("voice_message")}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => startCall(false)} data-testid="call-menu-voice"><Phone className="size-4" /> {ct("voice_call")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => startCall(true)} data-testid="call-menu-video"><Video className="size-4" /> {ct("video_call")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button variant="outline" className="gap-1.5" onClick={() => onMessage(citizen)} data-testid="button-message">
        <MessageCircle className="size-4" /> {ct("msg")}
      </Button>
      <Button variant="outline" className="gap-1.5" onClick={() => navigate("/messages?contacts=add")} data-testid="button-add-friend">
        <UserPlus className="size-4" /> {ct("add_friend")}
      </Button>
      <HostButton citizen={citizen} />
      <Button variant="outline" className="gap-1.5" onClick={() => void invite()} disabled={inviting} data-testid="button-invite">
        {inviting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {ct("invite")}
      </Button>

      {showMenus && <><DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={ct("more")} data-testid="button-profile-more"><MoreVertical className="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => void copyLink()}><Link2 className="size-4" /> {ct("copy_profile_link")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void share()}><Share2 className="size-4" /> {ct("share_profile")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={ct("profile_menu")} data-testid="button-profile-menu"><Menu className="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => jump("profile-posts")}><Newspaper className="size-4" /> {ct("posts")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => jump("profile-gallery")}><Images className="size-4" /> {ct("gallery")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => jump("profile-videos")}><Video className="size-4" /> {ct("f_videos")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu></>}
    </div>
  );
}

export interface ProfilePost { id: number; content: string; imageUrl: string | null; mediaType: string | null; likes: number; createdAt: string }
export interface ProfilePostsData { posts: ProfilePost[]; hidden: { posts: boolean; gallery: boolean } }

/** This citizen's visible posts (null while loading). Gallery = posts with an image or video. Sections the owner made private come back hidden. */
export function useProfilePosts(username: string, version = 0): ProfilePostsData | null {
  const [data, setData] = useState<ProfilePostsData | null>(null);
  useEffect(() => {
    let alive = true;
    setData(null);
    fetch(apiPath(`/api/social/v2/user/${encodeURIComponent(username)}/posts`), { credentials: "include" })
      .then(r => (r.ok ? r.json() : { posts: [] }))
      .then(j => { if (alive) setData({ posts: j.posts ?? [], hidden: j.hidden ?? { posts: false, gallery: false } }); })
      .catch(() => { if (alive) setData({ posts: [], hidden: { posts: false, gallery: false } }); });
    return () => { alive = false; };
  }, [username, version]);
  return data;
}

const PrivateNote = ({ text }: { text: string }) => (
  <p className="flex items-center justify-center gap-1.5 rounded-md border bg-card px-3 py-4 text-center text-xs text-muted-foreground" data-testid="profile-section-private"><Lock className="size-3.5" /> {text}</p>
);

/** Every post carries Share and Host next to each other; Host targets the profile owner (hidden on your own). */
export function PostsList({ posts, owner, hidden }: { posts: ProfilePost[]; owner: Pick<CitizenProfile, "username" | "isSelf">; hidden?: boolean }) {
  const ct = useCt();
  if (hidden) return <PrivateNote text={ct("posts_private")} />;
  if (posts.length === 0) return <p className="rounded-md border bg-card px-3 py-4 text-center text-xs text-muted-foreground" data-testid="profile-posts-empty">{ct("no_posts")}</p>;
  return (
    <ul className="space-y-2">
      {posts.map(p => (
        <li key={p.id} className="rounded-md border bg-card p-3 text-sm" data-testid={`profile-post-${p.id}`}>
          <p className="whitespace-pre-wrap break-words">{p.content}</p>
          {p.imageUrl && (p.mediaType === "video"
            ? <video src={citizenMediaSrc(p.imageUrl)} className="mt-2 max-h-64 w-full rounded-md object-cover" controls preload="metadata" />
            : <img src={citizenMediaSrc(p.imageUrl)} alt="" className="mt-2 max-h-64 w-full rounded-md object-cover" loading="lazy" />)}
          <div className="mt-1 flex items-center justify-between">
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Heart className="size-3" /> {p.likes} · {new Date(p.createdAt).toLocaleDateString()}</p>
            <div className="flex items-center gap-1"><HostButton citizen={owner} iconOnly /><ShareButton username={owner.username} /></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MediaGrid({ posts, owner, hidden, emptyText }: { posts: ProfilePost[]; owner: Pick<CitizenProfile, "username" | "isSelf">; hidden?: boolean; emptyText?: string }) {
  const ct = useCt();
  if (hidden) return <PrivateNote text={ct("gallery_private")} />;
  const media = posts.filter(p => p.imageUrl);
  if (media.length === 0) return <p className="rounded-md border bg-card px-3 py-4 text-center text-xs text-muted-foreground" data-testid="profile-gallery-empty">{emptyText ?? ct("no_media")}</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {media.map(p => (
        <div key={p.id} className="overflow-hidden rounded-md border bg-muted" data-testid={`profile-media-${p.id}`}>
          {p.mediaType === "video"
            ? <video src={citizenMediaSrc(p.imageUrl)} className="aspect-square w-full object-cover" controls preload="metadata" />
            : <img src={citizenMediaSrc(p.imageUrl)} alt="" className="aspect-square w-full object-cover" loading="lazy" />}
          <div className="flex items-center justify-center gap-1 bg-card py-0.5"><HostButton citizen={owner} iconOnly /><ShareButton username={owner.username} /></div>
        </div>
      ))}
    </div>
  );
}

/** Posts + gallery stacked (used by the compact drawer). */
export function ProfilePosts({ citizen }: { citizen: Pick<CitizenProfile, "username" | "isSelf"> }) {
  const ct = useCt();
  const data = useProfilePosts(citizen.username);
  if (data === null) return <div className="flex justify-center py-4"><Loader2 className="size-4 animate-spin text-muted-foreground" /></div>;
  const { posts, hidden } = data;
  return (
    <div className="space-y-4" data-testid="profile-posts-section">
      <section id="profile-posts">
        <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium"><Newspaper className="size-4" /> {ct("posts_n", { n: posts.length })}</p>
        <PostsList posts={posts} owner={citizen} hidden={hidden.posts} />
      </section>
      <section id="profile-gallery">
        <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium"><Images className="size-4" /> {ct("gallery_n", { n: posts.filter(p => p.imageUrl).length })}</p>
        <MediaGrid posts={posts} owner={citizen} hidden={hidden.gallery} />
      </section>
    </div>
  );
}

/** Friends = citizens who follow each other (never the private contacts list). Shown only when the owner made it public. */
export function useProfileFriends(username: string, version = 0): { friends: { id: number; username: string }[]; hidden: boolean } | null {
  const [data, setData] = useState<{ friends: { id: number; username: string }[]; hidden: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    setData(null);
    fetch(apiPath(`/api/social/v2/user/${encodeURIComponent(username)}/friends`), { credentials: "include" })
      .then(r => (r.ok ? r.json() : { friends: [], hidden: false }))
      .then(j => { if (alive) setData({ friends: j.friends ?? [], hidden: !!j.hidden }); })
      .catch(() => { if (alive) setData({ friends: [], hidden: false }); });
    return () => { alive = false; };
  }, [username, version]);
  return data;
}

export type PrivacyValue = "public" | "private";
/** The owner's own per-section choice (posts, gallery, friends). Stored in profile_privacy, not citizen_profiles. */
export function OwnerPrivacyPanel({ onChanged }: { onChanged?: () => void }) {
  const ct = useCt();
  const { toast } = useToast();
  const [priv, setPriv] = useState<Record<"posts" | "gallery" | "friends", PrivacyValue> | null>(null);
  useEffect(() => {
    fetch(apiPath("/api/social/v2/profile-privacy/me"), { credentials: "include" })
      .then(r => (r.ok ? r.json() : null)).then(j => { if (j) setPriv(j.privacy); }).catch(() => {});
  }, []);
  if (!priv) return null;
  const labels = { posts: ct("posts"), gallery: ct("gallery"), friends: ct("friends") } as const;
  async function set(k: keyof typeof labels, v: PrivacyValue) {
    const r = await fetch(apiPath("/api/social/v2/profile-privacy/me"), {
      method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [k]: v }),
    });
    if (!r.ok) { toast({ title: ct("save_failed2"), variant: "destructive" }); return; }
    setPriv((await r.json()).privacy); onChanged?.();
  }
  return (
    <div className="space-y-2 rounded-md border bg-card p-3" data-testid="owner-privacy-panel">
      <p className="flex items-center gap-1.5 text-sm font-medium"><Lock className="size-4" /> {ct("my_privacy")}</p>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(k => (
        <div key={k} className="flex items-center justify-between text-sm">
          <span>{labels[k]}</span>
          <div className="flex overflow-hidden rounded-md border">
            {(["public", "private"] as PrivacyValue[]).map(v => (
              <button key={v} type="button" onClick={() => void set(k, v)} data-testid={`privacy-${k}-${v}`}
                className={`px-3 py-1 text-xs ${priv[k] === v ? "bg-primary text-primary-foreground" : "bg-background"}`}>{v === "public" ? ct("public") : ct("st_private")}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
