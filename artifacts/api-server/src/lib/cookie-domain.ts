/**
 * One login for gdnaarena.app and www.gdnaarena.app: the session cookie is
 * scoped to the registrable domain. Other hosts (railway.app previews,
 * localhost) keep a host-only cookie, so login never breaks there.
 */
const SHARED_DOMAIN = (process.env.SESSION_COOKIE_DOMAIN ?? ".gdnaarena.app").trim();

export function sharedCookieDomain(host: string | undefined): string | undefined {
  if (!SHARED_DOMAIN || !host) return undefined;
  const bare = SHARED_DOMAIN.replace(/^\./, "").toLowerCase();
  const h = host.split(":")[0].toLowerCase();
  return h === bare || h.endsWith(`.${bare}`) ? `.${bare}` : undefined;
}
