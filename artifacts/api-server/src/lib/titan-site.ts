/** The QaisyPro TITAN site, which signs its subscribers in with their GDNA account. TITAN_SITE_URL overrides. */
export function titanOrigin(): string | null {
  const v = process.env.TITAN_SITE_URL || (process.env.NODE_ENV === "production" ? "https://titan.gdnaarena.app" : "");
  try { return new URL(v).origin; } catch { return null; }
}
