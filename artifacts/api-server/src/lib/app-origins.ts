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

import { AsyncLocalStorage } from "node:async_hooks";

const hostStore = new AsyncLocalStorage<string>();

/** Remember the request host so cookieDomain() can self-correct per request. */
export function withRequestHost<T>(host: string | undefined, fn: () => T): T {
  return hostStore.run((host ?? "").split(":")[0].toLowerCase(), fn);
}

/**
 * Cookie Domain, always self-correcting. The configured/default domain is used
 * only when the request host is that domain or a subdomain of it; otherwise
 * (wrong or stale COOKIE_DOMAIN, *.up.railway.app, localhost) the cookie is
 * host-only, so no citizen ever has to set COOKIE_DOMAIN=off or re-login.
 */
export function cookieDomain(): string | undefined {
  const raw = process.env.COOKIE_DOMAIN?.trim().toLowerCase();
  if (raw === "off") return undefined;
  const wanted = (raw || (process.env.NODE_ENV === "production" ? PRIMARY_DOMAIN : ""))
    .replace(/^https?:\/\//, "").replace(/^\./, "").replace(/[/:].*$/, "");
  if (!wanted) return undefined;
  const host = hostStore.getStore();
  if (host === undefined) return wanted; // outside a request (startup)
  return host === wanted || host.endsWith(`.${wanted}`) ? wanted : undefined;
}
