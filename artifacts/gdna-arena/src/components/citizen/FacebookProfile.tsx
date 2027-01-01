import { allowedOnZenith, isZenith } from "@/lib/site-context";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft, ArrowRight, Menu, MoreHorizontal, Home, Clapperboard, Users, Store, Bell, UserRound,
  MapPin, Cake, Heart, Loader2, UserPlus, UserCheck, Lock, ChevronLeft, LayoutDashboard, Settings, KeyRound, MessageCircle, LogOut, HelpCircle, Pin, Video as VideoIcon, Camera, ImageIcon,
} from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@workspace/gdna-ds/components/ui/avatar";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@workspace/gdna-ds/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@workspace/gdna-ds/components/ui/sheet";
import { citizenMediaSrc } from "@/lib/citizen";
import { useFollowCitizen, useUploadProfileMedia, type CitizenProfile } from "@/hooks/use-citizen";
import { ShareButton, ProfileToolbar, useProfilePosts, PostsList, MediaGrid, useProfileFriends, OwnerPrivacyPanel } from "./CitizenProfileExtras";
import { useCt, type CitizenKey } from "@/i18n/citizen-copy";
import { useAuth } from "@/contexts/AuthContext";
import { FallbackImage } from "@/components/UserPhoto";

const STATUS: Record<string, CitizenKey> = { available: "st_available", busy: "st_busy", private: "st_private" };

/**
 * Facebook-style profile page. The profile comes first and alone: cover, photo, name, counts, actions, tabs.
 * The ☰ / ⋯ buttons are the only way to reach this profile's own tools and settings, and they open
 * a panel that belongs to THIS profile (site and phone settings live elsewhere).
 */
export function FacebookProfile({
  citizen, onMessage, tools,
}: { citizen: CitizenProfile; onMessage: (c: CitizenProfile) => void; tools?: React.ReactNode }) {
  const ct = useCt();
  // ⋯ acts on this profile (photos, link); ☰ is the tools and settings. They share one panel.
  const [menu, setMenu] = useState<"actions" | "tools" | null>(null);
  const [panel, setPanel] = useState<"actions" | "tools">("tools");
  const openMenu = (which: "actions" | "tools") => { setPanel(which); setMenu(which); };
  // A profile always opens at its top (cover first), never at the scroll position of the previous list.
  useEffect(() => { window.scrollTo(0, 0); }, [citizen.username]);
  const [ver, setVer] = useState(0);
  const postsData = useProfilePosts(citizen.username, ver);
  const posts = postsData ? postsData.posts : null;
  const hidden = postsData?.hidden;
  const friends = useProfileFriends(citizen.username, ver);
  const follow = useFollowCitizen();
  const initials = (citizen.displayName || citizen.username).slice(0, 2).toUpperCase();
  const media = (posts ?? []).filter(p => p.imageUrl);
  const tagline = citizen.bio?.split("\n")[0]?.slice(0, 80);

  return (
    <div className="min-h-[100dvh] bg-white pb-20" data-testid="fb-profile">
      {/* Top bar */}
      <div className="flex items-center justify-between px-2 py-1">
        <Button variant="ghost" size="icon" aria-label={ct("back")} onClick={() => window.history.back()} data-testid="fb-back"><ArrowRight className="size-5" /></Button>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label={ct("more")} onClick={() => openMenu("actions")} data-testid="fb-dots"><MoreHorizontal className="size-5" /></Button>
          <Button variant="ghost" size="icon" aria-label={ct("profile_menu")} onClick={() => openMenu("tools")} data-testid="fb-menu"><Menu className="size-5" /></Button>
        </div>
      </div>

      {/* Cover + photo */}
      <div className="relative">
        <div className="h-56 w-full overflow-hidden bg-gradient-to-br from-primary/30 to-muted sm:h-64">
          {citizen.coverUrl && <FallbackImage src={citizenMediaSrc(citizen.coverUrl)} />}
        </div>
        <Avatar className="absolute -bottom-16 start-4 size-36 border-4 border-background">
          {citizen.avatarUrl && <AvatarImage src={citizenMediaSrc(citizen.avatarUrl)} alt={citizen.displayName} />}
          <AvatarFallback className="bg-secondary text-2xl text-secondary-foreground">{initials}</AvatarFallback>
        </Avatar>
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" aria-hidden
          className="absolute -bottom-16 start-[7.5rem] size-8 rounded-full border-2 border-background bg-background object-cover" />
      </div>

      <div className="mt-20 space-y-1 px-4">
        <h2 className="text-xl font-bold leading-tight" data-testid="text-citizen-name">{citizen.displayName}</h2>
        <p className="text-sm text-muted-foreground">@{citizen.username}</p>
        {tagline && <p className="text-sm" data-testid="fb-tagline">{tagline}</p>}
        <p className="text-sm text-muted-foreground" data-testid="fb-counts">
          <b className="text-foreground">{(citizen.stats?.followers ?? 0)}</b> {ct("fb_followers")} · <b className="text-foreground">{(citizen.stats?.following ?? 0)}</b> {ct("fb_following")}
          {citizen.isFriend && ` · ${ct("fb_friend")}`}
        </p>
      </div>

      {/* Follow + Host side by side; Host is visible to everyone except on your own profile. */}
      {!citizen.isSelf && (
        <div className="mx-3 mt-3 flex flex-wrap gap-2">
          <Button variant={citizen.isFollowing ? "outline" : "default"} className="gap-1.5" disabled={follow.isPending}
            onClick={() => follow.mutate({ username: citizen.username, follow: !citizen.isFollowing })} data-testid="button-follow">
            {follow.isPending ? <Loader2 className="size-4 animate-spin" /> : citizen.isFollowing ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
            {citizen.isFollowing ? ct("following") : ct("follow_me")}
          </Button>
        </div>
      )}

      {/* Calls / add / host are visible to everyone; the owner sees no relationship actions on their own profile. */}
      {!citizen.isSelf && <div className="mx-3 mt-3"><ProfileToolbar citizen={citizen} onMessage={onMessage} showMenus={false} /></div>}
      {tools && <div className="mx-3 mt-3" data-testid="citizen-profile-tools">{tools}</div>}

      <Tabs defaultValue="all" className="mx-3 mt-4">
        <TabsList className="grid w-full grid-cols-3" data-testid="fb-tabs">
          <TabsTrigger value="all" data-testid="fb-tab-all">{ct("all")}</TabsTrigger>
          <TabsTrigger value="clips" data-testid="fb-tab-clips">Clips</TabsTrigger>
          <TabsTrigger value="more" data-testid="fb-tab-more">{ct("more")}</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-5 pt-3">
          <section data-testid="fb-glance">
            <h3 className="mb-2 font-semibold">{ct("glance")}</h3>
            <ul className="space-y-1.5 text-sm">
              {citizen.city && <li className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" /> {citizen.city}</li>}
              {citizen.age != null && <li className="flex items-center gap-2"><Cake className="size-4 text-muted-foreground" /> {ct("years_old", { n: citizen.age })}</li>}
              <li className="flex items-center gap-2"><Heart className="size-4 text-muted-foreground" /> {STATUS[citizen.status] ? ct(STATUS[citizen.status]) : citizen.status}</li>
              {(citizen.interests ?? []).length > 0 && <li className="flex flex-wrap gap-1.5 pt-1">{(citizen.interests ?? []).map(i => <span key={i} className="rounded-full bg-secondary px-2 py-0.5 text-xs">{i}</span>)}</li>}
              {!citizen.city && citizen.age == null && (citizen.interests ?? []).length === 0 && <li className="text-xs text-muted-foreground">{ct("no_public_info")}</li>}
            </ul>
          </section>

          <section data-testid="fb-featured">
            <h3 className="mb-2 flex items-center gap-1.5 font-semibold"><Pin className="size-4" /> {ct("featured")}</h3>
            {posts === null ? <Loader2 className="size-4 animate-spin" /> : <MediaGrid posts={media.slice(0, 3)} owner={citizen} hidden={hidden?.gallery} emptyText={ct("no_pinned")} />}
          </section>

          <section id="profile-posts" data-testid="fb-posts">
            <h3 className="mb-2 font-semibold">{ct("all_posts")}</h3>
            {posts === null ? <Loader2 className="size-4 animate-spin" /> : <PostsList posts={posts} owner={citizen} hidden={hidden?.posts} />}
          </section>
        </TabsContent>

        <TabsContent value="clips" className="pt-3" id="profile-videos">
          {(citizen.videos ?? []).length === 0 && media.filter(p => p.mediaType === "video").length === 0
            ? <p className="rounded-md border bg-card px-3 py-6 text-center text-sm text-muted-foreground" data-testid="fb-clips-empty">{ct("no_clips")}</p>
            : <div className="grid grid-cols-3 gap-2">
                {(citizen.videos ?? []).map(v => (
                  <a key={v.id} href={v.url} className="block overflow-hidden rounded-md border bg-muted" data-testid={`citizen-video-${v.id}`}>
                    {v.thumbnailUrl
                      ? <img src={citizenMediaSrc(v.thumbnailUrl)} alt={v.title} className="aspect-[9/16] w-full object-cover" />
                      : <div className="flex aspect-[9/16] items-center justify-center p-1 text-center text-xs text-muted-foreground"><VideoIcon className="size-4" /> {v.title}</div>}
                  </a>
                ))}
                {media.filter(p => p.mediaType === "video").map(p => (
                  <video key={p.id} src={citizenMediaSrc(p.imageUrl)} className="aspect-[9/16] w-full rounded-md object-cover" controls preload="metadata" />
                ))}
              </div>}
        </TabsContent>

        <TabsContent value="more" className="space-y-5 pt-3">
          <section id="profile-gallery" data-testid="fb-gallery">
            <h3 className="mb-2 font-semibold">{ct("gallery_n", { n: media.length })}</h3>
            {posts === null ? <Loader2 className="size-4 animate-spin" /> : <MediaGrid posts={posts} owner={citizen} hidden={hidden?.gallery} />}
          </section>
          <section data-testid="fb-friends">
            <h3 className="mb-2 font-semibold">{ct("friends")}</h3>
            {friends === null ? <Loader2 className="size-4 animate-spin" />
              : friends.hidden ? <p className="flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="fb-friends-private"><Lock className="size-3.5" /> {ct("friends_private")}</p>
              : friends.friends.length === 0 ? <p className="text-xs text-muted-foreground">{ct("no_friends")}</p>
              : <ul className="flex flex-wrap gap-2">{friends.friends.map(f => <li key={f.id}><Link href={`/u/${f.username}`} className="rounded-full bg-secondary px-3 py-1 text-xs" data-testid={`fb-friend-${f.username}`}>@{f.username}</Link></li>)}</ul>}
          </section>
          {citizen.isSelf && <OwnerPrivacyPanel onChanged={() => setVer(v => v + 1)} />}
        </TabsContent>
      </Tabs>

      <ProfileMenu panel={panel} open={menu !== null} onOpenChange={v => { if (!v) setMenu(null); }} citizen={citizen} onPrivacyChanged={() => setVer(v => v + 1)} />
      <BottomNav />
    </div>
  );
}

/** Tools and settings of THIS profile only. Site settings and phone settings are separate screens. */
function ProfileMenu({ panel, open, onOpenChange, citizen, onPrivacyChanged }: { panel: "actions" | "tools"; open: boolean; onOpenChange: (v: boolean) => void; citizen: CitizenProfile; onPrivacyChanged: () => void }) {
  const ct = useCt();
  const [, navigate] = useLocation();
  const upload = useUploadProfileMedia();
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const pick = (kind: "avatar" | "cover") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (file) upload.mutate({ kind, file }, { onSuccess: () => onOpenChange(false) });
  };
  const go = (path: string) => { onOpenChange(false); navigate(path); };
  const { logout } = useAuth();
  const [settings, setSettings] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  // The panel always reopens on its first list.
  useEffect(() => { if (!open) { setSettings(false); setPrivacy(false); setLogoutFailed(false); } }, [open]);
  const signOut = async () => {
    setLogoutFailed(false);
    try { await logout(); onOpenChange(false); navigate("/"); }
    catch { setLogoutFailed(true); }
  };
  const row = (icon: React.ReactNode, title: CitizenKey, hint: CitizenKey, onClick: () => void, tid: string) => (
    <button type="button" onClick={onClick} data-testid={tid}
      className="flex w-full items-center gap-4 rounded-lg px-3 py-3 text-start hover:bg-muted">
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-base">{ct(title)}</span>
        <span className="block text-sm text-muted-foreground">{ct(hint)}</span>
      </span>
    </button>
  );
  const item = (icon: React.ReactNode, label: string, path: string, tid: string) => (
    <button key={tid} type="button" onClick={() => go(path)} data-testid={tid}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-start text-sm hover:bg-muted">
      <span className="text-muted-foreground">{icon}</span><span className="flex-1">{label}</span><ChevronLeft className="size-4 text-muted-foreground" />
    </button>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md" data-testid="fb-profile-menu">
        <SheetHeader>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={ct("back")} onClick={() => settings ? setSettings(false) : window.history.back()} data-testid="fb-menu-back"><ArrowRight className="size-4" /></Button>
            <Button variant="ghost" size="icon" aria-label={ct("forward")} onClick={() => window.history.forward()}><ArrowLeft className="size-4" /></Button>
          </div>
          <SheetTitle>{settings ? ct("settings_privacy") : citizen.displayName}</SheetTitle>
          <SheetDescription>{ct("profile_tools")}</SheetDescription>
        </SheetHeader>
        {settings ? (
          <div className="mt-2 space-y-1" data-testid="fb-settings">
            {!isZenith && row(<KeyRound className="size-5" />, "set_account", "set_account_hint", () => go("/dashboard#account-settings"), "fb-set-account")}
            {row(<Lock className="size-5" />, "privacy", "set_privacy_hint", () => setPrivacy(v => !v), "fb-set-privacy")}
            {privacy && <OwnerPrivacyPanel onChanged={onPrivacyChanged} />}
            {row(<MessageCircle className="size-5" />, "set_chats", "set_chats_hint", () => go("/messages"), "fb-set-chats")}
            {row(<Bell className="size-5" />, "nav_notifications", "set_notifications_hint", () => go("/messages?tab=settings"), "fb-set-notifications")}
            {row(<HelpCircle className="size-5" />, "help_support", "set_help_hint", () => go("/legal"), "fb-set-help")}
            <button type="button" onClick={() => void signOut()} data-testid="fb-set-logout"
              className="flex w-full items-center gap-4 rounded-lg px-3 py-3 text-start text-base text-destructive hover:bg-muted">
              <LogOut className="size-5" />{ct("set_logout")}
            </button>
            {logoutFailed && <p role="alert" className="px-3 text-sm text-destructive">{ct("set_logout_failed")}</p>}
          </div>
        ) : panel === "actions" ? (
        <div className="mt-2 space-y-1" data-testid="fb-actions">
          {citizen.isSelf && (<>
            <input ref={avatarInput} type="file" accept="image/*" hidden onChange={pick("avatar")} data-testid="fb-input-avatar" />
            <input ref={coverInput} type="file" accept="image/*" hidden onChange={pick("cover")} data-testid="fb-input-cover" />
            <button type="button" disabled={upload.isPending} onClick={() => avatarInput.current?.click()} data-testid="fb-menu-avatar"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-start text-sm hover:bg-muted">
              <Camera className="size-5 text-muted-foreground" /><span className="flex-1">{ct("change_photo")}</span>
            </button>
            <button type="button" disabled={upload.isPending} onClick={() => coverInput.current?.click()} data-testid="fb-menu-cover"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-start text-sm hover:bg-muted">
              <ImageIcon className="size-5 text-muted-foreground" /><span className="flex-1">{ct("change_cover")}</span>
            </button>
          </>)}
          <ShareButton username={citizen.username} iconOnly={false} />
        </div>
        ) : (
        <div className="mt-2 space-y-1" data-testid="fb-tools">
          {item(<Users className="size-5" />, ct("friends_contacts"), "/messages?contacts=add", "fb-menu-friends")}
          {!isZenith && citizen.isSelf && item(<LayoutDashboard className="size-5" />, ct("creator_dash"), "/dashboard", "fb-menu-dashboard")}
          {citizen.isSelf && (
            <button type="button" onClick={() => setSettings(true)} data-testid="fb-menu-settings"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-start text-sm hover:bg-muted">
              <Settings className="size-5 text-muted-foreground" /><span className="flex-1">{ct("settings_privacy")}</span><ChevronLeft className="size-4 text-muted-foreground" />
            </button>
          )}
          {item(<HelpCircle className="size-5" />, ct("help_support"), "/legal", "fb-menu-help")}
        </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function BottomNav() {
  const ct = useCt();
  const tabs: { href: string; label: string; Icon: typeof Home }[] = [
    { href: "/", label: ct("nav_home"), Icon: Home },
    { href: "/clips", label: "Clips", Icon: Clapperboard },
    { href: "/messages", label: ct("friends"), Icon: Users },
    { href: "/market", label: "Marketplace", Icon: Store },
    { href: "/social", label: ct("nav_notifications"), Icon: Bell },
    { href: "/u/me", label: ct("nav_profile"), Icon: UserRound },
  ];
  // Portaled to <body>: an ancestor transform in the site shell would otherwise anchor "fixed" to the page, not the screen.
  return createPortal(
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-white/95 text-neutral-700 backdrop-blur" data-testid="fb-bottom-nav">
      {tabs.filter(tab => !isZenith || allowedOnZenith(tab.href)).map(({ href, label, Icon }) => (
        <Link key={href} href={href} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground hover:text-foreground">
          <Icon className="size-5" />{label}
        </Link>
      ))}
    </nav>,
    document.body,
  );
}
