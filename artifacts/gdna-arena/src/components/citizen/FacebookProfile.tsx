import { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft, ArrowRight, Menu, MoreHorizontal, Home, Clapperboard, Users, Store, Bell, UserRound,
  MapPin, Cake, Heart, Loader2, UserPlus, UserCheck, Lock, ChevronLeft, LayoutDashboard, Settings2, HelpCircle, Pin, Video as VideoIcon,
} from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@workspace/gdna-ds/components/ui/avatar";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@workspace/gdna-ds/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@workspace/gdna-ds/components/ui/sheet";
import { citizenMediaSrc } from "@/lib/citizen";
import { useFollowCitizen, type CitizenProfile } from "@/hooks/use-citizen";
import { ProfileToolbar, useProfilePosts, PostsList, MediaGrid, HostButton, useProfileFriends, OwnerPrivacyPanel } from "./CitizenProfileExtras";

const STATUS: Record<string, string> = { available: "متاح للتعارف", busy: "مشغول", private: "خاص" };

/**
 * Facebook-style profile page. The profile comes first and alone: cover, photo, name, counts, actions, tabs.
 * The ☰ / ⋯ buttons are the only way to reach this profile's own tools and settings, and they open
 * a panel that belongs to THIS profile (site and phone settings live elsewhere).
 */
export function FacebookProfile({
  citizen, onMessage, tools,
}: { citizen: CitizenProfile; onMessage: (c: CitizenProfile) => void; tools?: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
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
    <div className="pb-20" data-testid="fb-profile">
      {/* Top bar */}
      <div className="mb-2 flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="رجوع" onClick={() => window.history.back()} data-testid="fb-back"><ArrowRight className="size-5" /></Button>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="المزيد" onClick={() => setMenuOpen(true)} data-testid="fb-dots"><MoreHorizontal className="size-5" /></Button>
          <Button variant="ghost" size="icon" aria-label="قائمة الملف" onClick={() => setMenuOpen(true)} data-testid="fb-menu"><Menu className="size-5" /></Button>
        </div>
      </div>

      {/* Cover + photo */}
      <div className="relative">
        <div className="h-40 w-full overflow-hidden rounded-lg bg-gradient-to-br from-primary/30 to-muted">
          {citizen.coverUrl && <img src={citizenMediaSrc(citizen.coverUrl)} alt="" className="h-full w-full object-cover" />}
        </div>
        <Avatar className="absolute -bottom-12 start-4 size-28 border-4 border-background">
          {citizen.avatarUrl && <AvatarImage src={citizenMediaSrc(citizen.avatarUrl)} alt={citizen.displayName} />}
          <AvatarFallback className="bg-secondary text-2xl text-secondary-foreground">{initials}</AvatarFallback>
        </Avatar>
      </div>

      <div className="mt-14 space-y-1 px-1">
        <h2 className="text-xl font-bold leading-tight" data-testid="text-citizen-name">{citizen.displayName}</h2>
        <p className="text-sm text-muted-foreground">@{citizen.username}</p>
        {tagline && <p className="text-sm" data-testid="fb-tagline">{tagline}</p>}
        <p className="text-sm text-muted-foreground" data-testid="fb-counts">
          <b className="text-foreground">{citizen.stats.followers}</b> متابِع · <b className="text-foreground">{citizen.stats.following}</b> متابَع
          {citizen.isFriend && " · صديق"}
        </p>
      </div>

      {/* Follow + Host side by side; Host is visible to everyone except on your own profile. */}
      {!citizen.isSelf && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant={citizen.isFollowing ? "outline" : "default"} className="gap-1.5" disabled={follow.isPending}
            onClick={() => follow.mutate({ username: citizen.username, follow: !citizen.isFollowing })} data-testid="button-follow">
            {follow.isPending ? <Loader2 className="size-4 animate-spin" /> : citizen.isFollowing ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
            {citizen.isFollowing ? "متابَع" : "أتابع"}
          </Button>
          <HostButton citizen={citizen} />
        </div>
      )}

      {/* Calls / add / host are visible to everyone; the owner sees no relationship actions on their own profile. */}
      {!citizen.isSelf && <div className="mt-3"><ProfileToolbar citizen={citizen} onMessage={onMessage} showMenus={false} /></div>}
      {tools && <div className="mt-3" data-testid="citizen-profile-tools">{tools}</div>}

      <Tabs defaultValue="all" className="mt-4">
        <TabsList className="grid w-full grid-cols-3" data-testid="fb-tabs">
          <TabsTrigger value="all" data-testid="fb-tab-all">الكل</TabsTrigger>
          <TabsTrigger value="reels" data-testid="fb-tab-reels">Reels</TabsTrigger>
          <TabsTrigger value="more" data-testid="fb-tab-more">المزيد</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-5 pt-3">
          <section data-testid="fb-glance">
            <h3 className="mb-2 font-semibold">لمحة سريعة</h3>
            <ul className="space-y-1.5 text-sm">
              {citizen.city && <li className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" /> {citizen.city}</li>}
              {citizen.age != null && <li className="flex items-center gap-2"><Cake className="size-4 text-muted-foreground" /> {citizen.age} سنة</li>}
              <li className="flex items-center gap-2"><Heart className="size-4 text-muted-foreground" /> {STATUS[citizen.status] ?? citizen.status}</li>
              {citizen.interests.length > 0 && <li className="flex flex-wrap gap-1.5 pt-1">{citizen.interests.map(i => <span key={i} className="rounded-full bg-secondary px-2 py-0.5 text-xs">{i}</span>)}</li>}
              {!citizen.city && citizen.age == null && citizen.interests.length === 0 && <li className="text-xs text-muted-foreground">لا توجد معلومات عامة.</li>}
            </ul>
          </section>

          <section data-testid="fb-featured">
            <h3 className="mb-2 flex items-center gap-1.5 font-semibold"><Pin className="size-4" /> المميّز</h3>
            {posts === null ? <Loader2 className="size-4 animate-spin" /> : <MediaGrid posts={media.slice(0, 3)} owner={citizen} hidden={hidden?.gallery} emptyText="لا يوجد محتوى مثبّت." />}
          </section>

          <section id="profile-posts" data-testid="fb-posts">
            <h3 className="mb-2 font-semibold">كل المنشورات</h3>
            {posts === null ? <Loader2 className="size-4 animate-spin" /> : <PostsList posts={posts} owner={citizen} hidden={hidden?.posts} />}
          </section>
        </TabsContent>

        <TabsContent value="reels" className="pt-3" id="profile-videos">
          {citizen.videos.length === 0 && media.filter(p => p.mediaType === "video").length === 0
            ? <p className="rounded-md border bg-card px-3 py-6 text-center text-sm text-muted-foreground" data-testid="fb-reels-empty">لا توجد Reels.</p>
            : <div className="grid grid-cols-3 gap-2">
                {citizen.videos.map(v => (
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
            <h3 className="mb-2 font-semibold">المعرض ({media.length})</h3>
            {posts === null ? <Loader2 className="size-4 animate-spin" /> : <MediaGrid posts={posts} owner={citizen} hidden={hidden?.gallery} />}
          </section>
          <section data-testid="fb-friends">
            <h3 className="mb-2 font-semibold">الأصدقاء</h3>
            {friends === null ? <Loader2 className="size-4 animate-spin" />
              : friends.hidden ? <p className="flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="fb-friends-private"><Lock className="size-3.5" /> لائحة الأصدقاء خاصة.</p>
              : friends.friends.length === 0 ? <p className="text-xs text-muted-foreground">لا يوجد أصدقاء بعد.</p>
              : <ul className="flex flex-wrap gap-2">{friends.friends.map(f => <li key={f.id}><Link href={`/u/${f.username}`} className="rounded-full bg-secondary px-3 py-1 text-xs" data-testid={`fb-friend-${f.username}`}>@{f.username}</Link></li>)}</ul>}
          </section>
          {citizen.isSelf && <OwnerPrivacyPanel onChanged={() => setVer(v => v + 1)} />}
        </TabsContent>
      </Tabs>

      <ProfileMenu open={menuOpen} onOpenChange={setMenuOpen} citizen={citizen} />
      <BottomNav />
    </div>
  );
}

/** Tools and settings of THIS profile only. Site settings and phone settings are separate screens. */
function ProfileMenu({ open, onOpenChange, citizen }: { open: boolean; onOpenChange: (v: boolean) => void; citizen: CitizenProfile }) {
  const [, navigate] = useLocation();
  const go = (path: string) => { onOpenChange(false); navigate(path); };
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
            <Button variant="ghost" size="icon" aria-label="رجوع" onClick={() => window.history.back()}><ArrowRight className="size-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="أمام" onClick={() => window.history.forward()}><ArrowLeft className="size-4" /></Button>
          </div>
          <SheetTitle>{citizen.displayName}</SheetTitle>
          <SheetDescription>أدوات وإعدادات هذا الملف فقط.</SheetDescription>
        </SheetHeader>
        <div className="mt-2 space-y-1">
          {item(<Users className="size-5" />, "الأصدقاء وجهات الاتصال", "/messages?contacts=add", "fb-menu-friends")}
          {citizen.isSelf && item(<LayoutDashboard className="size-5" />, "لوحة المنشئ", "/dashboard", "fb-menu-dashboard")}
          {citizen.isSelf && item(<Settings2 className="size-5" />, "الإعدادات والخصوصية (ملفي)", "/u/me", "fb-menu-settings")}
          {item(<HelpCircle className="size-5" />, "المساعدة والدعم", "/legal", "fb-menu-help")}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function BottomNav() {
  const tabs: { href: string; label: string; Icon: typeof Home }[] = [
    { href: "/", label: "الرئيسية", Icon: Home },
    { href: "/clips", label: "Reels", Icon: Clapperboard },
    { href: "/messages", label: "الأصدقاء", Icon: Users },
    { href: "/market", label: "Marketplace", Icon: Store },
    { href: "/social", label: "الإشعارات", Icon: Bell },
    { href: "/u/me", label: "الملف", Icon: UserRound },
  ];
  // Portaled to <body>: an ancestor transform in the site shell would otherwise anchor "fixed" to the page, not the screen.
  return createPortal(
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background/95 backdrop-blur" data-testid="fb-bottom-nav">
      {tabs.map(({ href, label, Icon }) => (
        <Link key={href} href={href} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground hover:text-foreground">
          <Icon className="size-5" />{label}
        </Link>
      ))}
    </nav>,
    document.body,
  );
}
