import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/** A permit lets one signed-in citizen's browser send one file to TITAN, which checks it with the same secret. */
export const PERMIT_TTL_SECONDS = 15 * 60;
// An upload that slept past its permit may still renew it, for the same citizen only.
const RENEW_WINDOW_SECONDS = 24 * 60 * 60;

export type Permit = { aud: "titan"; jti: string; sub: string; max: number; exp: number };

const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");
const now = () => Math.floor(Date.now() / 1000);

export function issuePermit(secret: string, sub: string, max: number, jti: string = randomUUID()): string {
  const claims: Permit = { aud: "titan", jti, sub, max, exp: now() + PERMIT_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `v1.${body}.${sign(`v1.${body}`, secret)}`;
}

/** A fresh expiry for the same upload, or null when the old permit is not this citizen's. */
export function renewPermit(secret: string, token: string, sub: string): string | null {
  const [version, body, signature, extra] = token.split(".");
  if (version !== "v1" || !body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(`v1.${body}`, secret));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const claims = JSON.parse(Buffer.from(body, "base64url").toString()) as Permit;
  if (claims.sub !== sub || claims.exp + RENEW_WINDOW_SECONDS < now()) return null;
  return issuePermit(secret, sub, claims.max, claims.jti);
}
