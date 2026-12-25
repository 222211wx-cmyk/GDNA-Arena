/** Where Arena-Clips lives. ARENA_CLIPS_URL overrides; production has a built-in default. */
export const ARENA_SOURCES = new Set(["hassania-agadir"]);

const origin = (v: string) => { try { return new URL(v).origin; } catch { return null; } };

export function arenaOrigin(): string | null {
  const v = process.env.ARENA_CLIPS_URL || (process.env.NODE_ENV === "production" ? "https://zenith-royal.net" : "");
  return v ? origin(v) : null;
}

export function arenaOrigins(): Set<string> {
  const out = new Set<string>();
  const main = arenaOrigin();
  if (main) out.add(main);
  if (process.env.NODE_ENV === "production") {
    out.add("https://arene-gdna-clips-production.up.railway.app");
    out.add("https://arene-gdna-clips-production-f925d435.up.railway.app");
  }
  return out;
}
