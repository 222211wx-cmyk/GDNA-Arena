// Which project the visitor is browsing. zenith-royal.net serves this same app itself under /z/ (its server
// passes the requests through), so the shared tabs never send anyone to another domain.
const onZenith = typeof window !== "undefined" && /^\/z(\/|$)/.test(window.location.pathname);

export const originSite: "zenith" | "gdna" = onZenith ? "zenith" : "gdna";
export const isZenith = onZenith;
export const routerBase = onZenith ? "/z" : import.meta.env.BASE_URL.replace(/\/$/, "");

// Each entry remembers how many steps it is from where the shared tabs were entered, so Back can retrace them
// one by one and never step further out than the page of zenith that opened them.
if (onZenith) {
  for (const [name, step] of [["pushState", 1], ["replaceState", 0]] as const) {
    const original = history[name];
    history[name] = (data: unknown, unused: string, url?: string | URL | null) =>
      original.call(history, { ...(data as object | null), zdepth: depth() + step }, unused, url);
  }
}
export function depth(): number {
  return (history.state as { zdepth?: number } | null)?.zdepth ?? 0;
}

const SHARED = /^\/(services|shop|market|souk|messages|mes|messagerie|message-calle|messages\.call|messages-calls|missed-calls)(\/|$)/;
const ACCOUNT = /^\/(login|register|recover-account|recover-with-code|recovery-phone|recovery-code|legal|u|wallet|finance)(\/|$)/;
export const isSharedTab = (path: string) => SHARED.test(path);
/** Screens zenith-royal.net shows from this app; anything else there belongs to its own pages. */
export const allowedOnZenith = (path: string) => SHARED.test(path) || ACCOUNT.test(path);

const RETURN = "origin_return";
const LAST_TAB = "origin_last_tab";
const read = (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* private mode */ } };

/** Only a path of this same site: the value becomes a link. */
export const safePath = (value: string | null) => (value && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : "/");

export function rememberSite() {
  write("origin_site", originSite);
  document.cookie = `origin_site=${originSite}; path=/; SameSite=Lax`;
}

/** Called on every navigation: the last page outside the shared tabs is where "back" leads. */
export function rememberPage(path: string) {
  if (isSharedTab(path)) write(LAST_TAB, path);
  // On zenith the page to go back to is one of its own, saved by the button that opened the tab.
  else if (!onZenith && !/^\/(login|register|recover)/.test(path)) write(RETURN, path + window.location.search);
}

export const returnPath = () => safePath(read(RETURN));
export const lastTab = () => read(LAST_TAB);
