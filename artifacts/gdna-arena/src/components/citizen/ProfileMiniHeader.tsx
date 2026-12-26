import { Link } from "wouter";

/** Small, light, fixed site header used on full-page profiles: site GD icon + QAISYPRO. */
export function ProfileMiniHeader() {
  return (
    <header className="sticky top-0 z-50 flex h-11 items-center justify-center px-12 border-b border-border bg-white/95 backdrop-blur" data-testid="profile-mini-header">
      <Link href="/" className="flex items-center gap-2" aria-label="GD QAISYPRO">
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="size-7 rounded-md object-cover" />
        <span className="text-sm font-black tracking-wide text-neutral-900">GD</span>
        <span className="text-[11px] font-semibold tracking-widest text-neutral-500">QAISYPRO</span>
      </Link>
    </header>
  );
}
