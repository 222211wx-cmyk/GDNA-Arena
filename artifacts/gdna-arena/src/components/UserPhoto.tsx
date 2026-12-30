import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { citizenMediaSrc } from "@/lib/citizen";
import { apiPath } from "@/lib/network";

// Screens that only know a username ask here; requests made together are sent as one.
const STALE_MS = 60_000;
const photos = new Map<string, { avatarUrl: string | null; at: number }>();
const queued = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

async function flush() {
  timer = undefined;
  const names = [...queued];
  queued.clear();
  const asked = generation;
  for (let i = 0; i < names.length; i += 100) {
    const batch = names.slice(i, i + 100);
    try {
      const res = await fetch(apiPath(`/api/user-media?names=${encodeURIComponent(batch.join(","))}`), { credentials: "include" });
      if (!res.ok) continue;
      const { users } = (await res.json()) as { users?: Record<string, { avatarUrl: string | null }> };
      if (asked !== generation) return;
      for (const name of batch) photos.set(name, { avatarUrl: users?.[name]?.avatarUrl ?? null, at: Date.now() });
      emit();
    } catch { /* offline: keep the initials, ask again on the next mount */ }
  }
}

function request(name: string) {
  queued.add(name);
  timer ??= setTimeout(() => void flush(), 20);
}

/** Forget every cached photo (after an upload, or when the signed-in account changes). */
export function refreshUserPhotos() {
  generation++;
  photos.clear();
  emit();
}

export function useUserPhoto(username: string | null | undefined, enabled = true): string | undefined {
  const name = enabled ? username?.trim().toLowerCase() : undefined;
  const url = useSyncExternalStore(subscribe, () => (name ? photos.get(name)?.avatarUrl : null), () => null);
  useEffect(() => {
    if (!name) return;
    const hit = photos.get(name);
    if (!hit || Date.now() - hit.at > STALE_MS) request(name);
  }, [name, url === undefined]);
  return citizenMediaSrc(url);
}

/** An image that shows `children` when there is no URL or it fails to load. */
export function FallbackImage({ src, className, children = null }: { src?: string; className?: string; children?: ReactNode }) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) return <>{children}</>;
  return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className={className ?? "w-full h-full object-cover"} style={{ borderRadius: "inherit" }} onError={() => setFailed(src)} />;
}

/** Fills its (sized) parent with the user's avatar; `children` are the initials fallback. */
export default function UserPhoto({ name, enabled, children }: { name: string | null | undefined; enabled?: boolean; children: ReactNode }) {
  return <FallbackImage src={useUserPhoto(name, enabled)}>{children}</FallbackImage>;
}
