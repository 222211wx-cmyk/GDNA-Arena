// A visitor sent here by a Hassania page of Arena-Clips (SRV, STR, C&M) keeps a way back to that exact page,
// and is not shown the rest of the site's menus. The address arrives once as ?arena_back= and lasts for the tab.
const KEY = "gdna.arenaBack";
const ORIGINS = [
  "https://zenith-royal.net",
  "https://arene-gdna-clips-production.up.railway.app",
  "https://arene-gdna-clips-production-f925d435.up.railway.app",
  ...(import.meta.env.DEV ? ["http://localhost:8080"] : []),
];
const PAGE = /^\/(hassania-agadir(\/[a-z0-9]+){0,2}|hassania|husa|clips\/hassania)\/?$/i;

/** Only a Hassania page on Arena-Clips is accepted: this value becomes a link. */
export function safeArenaBack(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ORIGINS.includes(url.origin) && PAGE.test(url.pathname) ? url.origin + url.pathname : null;
  } catch {
    return null;
  }
}

function capture(): string | null {
  try {
    const url = new URL(window.location.href);
    const given = safeArenaBack(url.searchParams.get("arena_back"));
    if (url.searchParams.has("arena_back")) {
      // Out of the address bar: sign-in return paths must stay exactly as they were.
      url.searchParams.delete("arena_back");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    if (given) {
      sessionStorage.setItem(KEY, given);
      // The button that sent them already asked Arena-Clips who is signed in. Asking again reloads the whole page
      // a few seconds after it appears, and taps made in between are lost.
      sessionStorage.setItem("gdna_sso_pulled", String(Date.now()));
    }
    return given ?? safeArenaBack(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

/** Read once, before the app can redirect. */
export const arenaBack = capture();
