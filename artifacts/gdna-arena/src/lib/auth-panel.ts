/** The inline sign-in / sign-up panel at the top of /login, opened by the header buttons. */
export type AuthPanelMode = "login" | "signup";

/** Fired on every header click, so clicking the current mode's button again is never a no-op. */
export const AUTH_PANEL_EVENT = "gdna:auth-panel";

export function authPanelMode(search: string): AuthPanelMode | null {
  const mode = new URLSearchParams(search).get("mode");
  return mode === "login" || mode === "signup" ? mode : null;
}

/** /login with the panel open in `mode` (closed when null), keeping the other query parameters. */
export function authPanelHref(mode: AuthPanelMode | null, search = ""): string {
  const params = new URLSearchParams(search);
  if (mode) params.set("mode", mode); else params.delete("mode");
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}
