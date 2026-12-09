// Strict allowlist for POST /api/contacts/privacy. No dependencies so it can be unit-tested alone.
const text = (v: unknown, max: number) => v === null || (typeof v === "string" && v.length <= max);
const ID = /^[A-Za-z0-9._-]{1,64}$/;

export function parseContactPrivacy(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, any>;
  if (Object.keys(b).some(k => k !== "personal" && k !== "family")) return null;
  const out: Record<string, unknown> = {};
  if (b.personal !== undefined) {
    const p = b.personal;
    if (!p || typeof p !== "object" || Array.isArray(p)) return null;
    const personal: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(p)) {
      if (k === "status" || k === "phone" || k === "email") { if (!text(v, 200)) return null; personal[k] = v; }
      else if (k === "gallery" || k === "posts") { if (v !== true) return null; personal[k] = true; }
      else return null;
    }
    if (Object.keys(personal).length) out.personal = personal;
  }
  if (b.family !== undefined) {
    const f = b.family;
    if (!f || typeof f !== "object" || Object.keys(f).some(k => k !== "memberIds") ||
        !Array.isArray(f.memberIds) || f.memberIds.length > 50 || f.memberIds.some((m: unknown) => typeof m !== "string" || !ID.test(m))) return null;
    out.family = { memberIds: [...new Set<string>(f.memberIds)] };
  }
  return out;
}

