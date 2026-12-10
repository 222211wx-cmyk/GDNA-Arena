/**
 * Single source of truth for the origins/cookie domain the app trusts.
 * Railway: https://gdnaarena.app (+ www). Replit vars remain supported so the
 * Replit dev workspace keeps working. Extra origins: APP_ORIGINS (comma list).
 */
export const PRIMARY_DOMAIN = "gdnaarena.app";

export function trustedOrigins(): Set<string> {
  const out = new Set<string>([`https://${PRIMARY_DOMAIN}`, `https://www.${PRIMARY_DOMAIN}`]);
  const add = (v?: string | null) => {
    const t = v?.trim();
    if (!t) return;
    try { out.add(new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`).origin); } catch { /* ignore */ }
  };
  add(process.env.APP_PUBLIC_URL);
  add(process.env.FRONTEND_URL);
  add(process.env.BACKEND_URL);
  add(process.env.CORS_ORIGIN);
  add(process.env.RAILWAY_PUBLIC_DOMAIN);
  add(process.env.REPLIT_DEV_DOMAIN);
  add(process.env.REPLIT_EXPO_DEV_DOMAIN);
  for (const d of (process.env.REPLIT_DOMAINS ?? "").split(",")) add(d);
  for (const d of (process.env.APP_ORIGINS ?? "").split(",")) add(d);
  if (process.env.NODE_ENV !== "production") {
    out.add("http://localhost:80");
    out.add("http://localhost");
  }
  return out;
}

/**
 * Cookie Domain. Production default is gdnaarena.app so the session is shared
 * by apex and www. Set COOKIE_DOMAIN to override, or COOKIE_DOMAIN=off for a
 * host-only cookie (e.g. testing on *.up.railway.app).
 */
export function cookieDomain(): string | undefined {
  const v = process.env.COOKIE_DOMAIN?.trim();
  if (v) return v.toLowerCase() === "off" ? undefined : v;
  return process.env.NODE_ENV === "production" ? PRIMARY_DOMAIN : undefined;
}
