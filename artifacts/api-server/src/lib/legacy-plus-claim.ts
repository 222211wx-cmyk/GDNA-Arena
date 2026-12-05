// Accounts migrated from Clips Plus (scripts/unify-clips-plus.mjs) have password_hash='!disabled' and password_must_set=true.
// They can only be activated with PROOF of ownership:
//   - an account that had a password: the old Plus password (scrypt), checked against legacy_plus_password_hash;
//   - a guest: the device's `gid` cookie, whose sha256 equals legacy_plus_guest_token.
// A handle alone is never enough. Raw SQL on purpose: the columns exist only after the migration ran, so a missing column means "nothing to claim".
import bcrypt from "bcrypt";
import { createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { pool as nullablePool } from "@workspace/db";

const pool = nullablePool!;
const UNDEFINED_COLUMN = "42703";

function scryptMatches(password: string, stored: string | null): boolean {
  const [alg, salt, hash] = String(stored ?? "").split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(password, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function guestTokenFromCookie(cookieHeader: string | undefined): string | null {
  const m = /(?:^|;\s*)gid=([a-f0-9]{32})/.exec(cookieHeader || "");
  return m ? m[1] : null;
}

type Claimable = { id: number; legacy_plus_password_hash: string | null; legacy_plus_guest_token: string | null };

async function claimable(where: string, arg: string | number): Promise<Claimable | null> {
  try {
    const { rows } = await pool.query(
      `SELECT id, legacy_plus_password_hash, legacy_plus_guest_token FROM users WHERE password_must_set AND legacy_plus_id IS NOT NULL AND ${where}`, [arg]);
    return rows[0] ?? null;
  } catch (e) {
    if ((e as { code?: string }).code === UNDEFINED_COLUMN) return null;
    throw e;
  }
}

async function activate(userId: number, newPassword: string): Promise<void> {
  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query(
    "UPDATE users SET password_hash=$2, password_must_set=false, legacy_plus_password_hash=NULL, legacy_plus_guest_token=NULL WHERE id=$1 AND password_must_set",
    [userId, hash]);
}

/** Login with the OLD Plus password: if it matches, re-hash it with bcrypt and clear the flag. */
export async function loginWithLegacyPassword(userId: number, password: string): Promise<boolean> {
  const row = await claimable("id = $1", userId);
  if (!row || !scryptMatches(password, row.legacy_plus_password_hash)) return false;
  await activate(userId, password);
  return true;
}

/** First-login claim: returns the user id once ownership is proven and the new password is stored, else null. */
export async function claimLegacyAccount(
  username: string, newPassword: string, proof: { oldPassword?: string; cookieHeader?: string },
): Promise<number | null> {
  const row = await claimable("lower(username) = lower($1)", username);
  if (!row) return null;
  let proven = false;
  if (proof.oldPassword) proven = scryptMatches(proof.oldPassword, row.legacy_plus_password_hash);
  const gid = guestTokenFromCookie(proof.cookieHeader);
  if (!proven && gid && row.legacy_plus_guest_token) {
    const a = Buffer.from(createHash("sha256").update(gid).digest("hex"));
    const b = Buffer.from(row.legacy_plus_guest_token);
    proven = a.length === b.length && timingSafeEqual(a, b);
  }
  if (!proven) return null;
  await activate(row.id, newPassword);
  return row.id;
}
