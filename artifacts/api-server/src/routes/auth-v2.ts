import { OTP_CHANNELS, channelEnabled, sendResetEmail } from "../lib/otp-channels";
import { cookieDomain } from "../lib/app-origins";
import { Router, type IRouter, type Request, type Response } from "express";
import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, usersTable, pool as nullablePool } from "@workspace/db";
import { disconnectSessionSockets, disconnectUserSockets } from "../lib/signaling";
import { configureSessionLifetime } from "../lib/session-policy";
import { authorizeNewSession } from "../lib/session-security";
import { revokeCallPushSession } from "../lib/firebase-call-push";
import { revokeRecoveryPushBindings } from "../lib/phone-recovery";
import { completeOfflineRecoveryRevocation } from "../lib/offline-recovery-revocation";
import { hasBlockedKeyword } from "../lib/moderate";
import { getSmsProvider, mockOutbox, smsIsReal } from "../lib/sms";
import {
  AuthError, DEVICE_COOKIE, DEVICE_TTL_MS, accountDestinations, authSchemaReady, channelOptions, checkOtp,
  consumeResetToken, decoyChallenge, findUserIdByVerifiedPhone, isTrustedDevice, issueOtp, maskPhone,
  mintResetToken, normalizePhone, openChallenge, resolveChannel, sendChallengeCode, trustDevice,
} from "../lib/auth-store";
import { serializeWithProfile } from "./auth";
import { ARENA_SOURCES, arenaOrigin } from "../lib/arena-clips";
import { DEVELOPER_PARTICLE, developerSchemaReady } from "../lib/developer-registration";
import { claimLegacyAccount, loginWithLegacyPassword } from "../lib/legacy-plus-claim";

const pool = nullablePool!;
const router: IRouter = Router();
const BASE = "/auth/v2";
const prod = () => process.env.NODE_ENV === "production";
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

router.use(BASE, (_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
router.use(BASE, (_req, _res, next) => { authSchemaReady.then(() => next(), next); });

function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

function setDeviceCookie(res: Response, token: string) {
  res.cookie(DEVICE_COOKIE, token, {
    path: "/", httpOnly: true, sameSite: "lax", secure: prod(), domain: cookieDomain(), maxAge: DEVICE_TTL_MS,
  });
}

const deviceLabel = (req: Request) => (req.get("user-agent") ?? "unknown").slice(0, 120);

export async function startSession(req: Request, res: Response, userId: number, credentialEpoch: number, rememberMe: boolean) {
  const previousSessionId = req.sessionID;
  const previousUserId = req.session.userId;
  await new Promise<void>((ok, bad) => req.session.regenerate(e => (e ? bad(e) : ok())));
  disconnectSessionSockets(previousSessionId);
  if (previousUserId) void revokeCallPushSession(previousUserId, previousSessionId).catch(() => {});
  req.session.userId = userId;
  authorizeNewSession(req.session, credentialEpoch);
  configureSessionLifetime(req.session, rememberMe);
  await new Promise<void>((ok, bad) => req.session.save(e => (e ? bad(e) : ok())));
}

async function loadUser(userId: number) {
  const r = await db.select({ user: usersTable, credentialEpoch: sql<number>`credential_epoch` })
    .from(usersTable).where(sql`${usersTable.id} = ${userId}`).limit(1);
  return r[0];
}

async function respondLoggedIn(req: Request, res: Response, userId: number, rememberMe: boolean, status = 200) {
  const row = await loadUser(userId);
  if (!row) throw new AuthError(401, "INVALID_CREDENTIALS");
  await startSession(req, res, userId, row.credentialEpoch, rememberMe);
  const device = await trustDevice(userId, readCookie(req, DEVICE_COOKIE), deviceLabel(req));
  setDeviceCookie(res, device);
  res.status(status).json({ status: "ok", user: await serializeWithProfile(row.user) });
}


function fail(req: Request, res: Response, err: unknown) {
  if (err instanceof AuthError) { res.status(err.status).json({ error: err.code, code: err.code }); return; }
  req.log.error(err, "auth v2 error");
  res.status(500).json({ error: "SERVER_ERROR", code: "SERVER_ERROR" });
}

/** Where a new account came from (a special invite link). Unknown values are ignored. */
const source = (v: unknown) => (typeof v === "string" && ARENA_SOURCES.has(v) ? v : null);
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const passwordOk = (v: unknown): v is string => typeof v === "string" && v.length >= 8 && Buffer.byteLength(v) <= 72;

async function uniqueUsername(base: string): Promise<string> {
  let clean = base.normalize("NFKD").replace(/[^\p{L}\p{N}_]+/gu, "").slice(0, 14);
  if (clean.length < 3 || hasBlockedKeyword(clean)) clean = `citizen${clean}`.slice(0, 14);
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? clean : `${clean}${randomBytes(2).toString("hex")}`.slice(0, 20);
    const r = await pool.query(`SELECT 1 FROM users WHERE LOWER(username)=LOWER($1)`, [candidate]);
    if (!r.rowCount) return candidate;
  }
  return `citizen${randomBytes(6).toString("hex")}`;
}

// ── Public config (drives which buttons the UI shows) ───────
router.get(`${BASE}/config`, (_req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? null,
    googleMock: !prod() && process.env.AUTH_MOCK_GOOGLE === "1",
    sms: getSmsProvider() !== null,
    smsProvider: getSmsProvider()?.name ?? null,
    smsReal: smsIsReal(),
    // Only channels that can really deliver. WhatsApp and Email appear once their keys are set.
    channels: OTP_CHANNELS.filter(channelEnabled),
  });
});

// ── Sign up: full name + e-mail + password. No code, no phone, no Google. Signed in as soon as the account exists. ──
router.post(`${BASE}/register`, async (req, res) => {
  try {
    const name = str(req.body?.name, 40);
    const email = str(req.body?.email, 254).toLowerCase();
    const password = req.body?.password;
    if (name.length < 3 || hasBlockedKeyword(name)) throw new AuthError(400, "NAME_INVALID");
    if (!EMAIL_RE.test(email)) throw new AuthError(400, "EMAIL_INVALID");
    if (!passwordOk(password)) throw new AuthError(400, "PASSWORD_WEAK");
    const taken = await pool.query(
      `SELECT 1 FROM users WHERE LOWER(email)=$1 UNION SELECT 1 FROM auth_profiles WHERE LOWER(email)=$1`, [email]);
    if (taken.rowCount) throw new AuthError(409, "EMAIL_TAKEN");
    const passwordHash = await bcrypt.hash(password, 10);
    const username = await uniqueUsername(name);

    let userId: number;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const u = await client.query(
        `INSERT INTO users (username, email, password_hash) VALUES ($1,$2,$3) RETURNING id`, [username, email, passwordHash]);
      userId = u.rows[0].id;
      await client.query(
        `INSERT INTO auth_profiles (user_id, email, display_name, phone_e164, phone_verified, signup_source) VALUES ($1,$2,$3,NULL,false,$4)`,
        [userId, email, name, source(req.body?.source)]);
      await client.query("COMMIT");
    } catch (e: any) {
      await client.query("ROLLBACK").catch(() => {});
      if (e?.code === "23505") throw new AuthError(409, /username/i.test(String(e.constraint ?? e.detail)) ? "USERNAME_TAKEN" : "EMAIL_TAKEN");
      throw e;
    } finally { client.release(); }

    await respondLoggedIn(req, res, userId, true, 201);
  } catch (e) { fail(req, res, e); }
});

// ── Developer access: an existing account + its password turns developer on. Same login, same account. ──
// Grants developer access to the signed-in account. Same login, same account, no new user.
router.post(`${BASE}/developer/enable`, async (req, res) => {
  try {
    await developerSchemaReady();
    const userId = req.session?.userId;
    if (!userId) throw new AuthError(401, "UNAUTHENTICATED");
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const row = await pool.query(`SELECT password_hash FROM users WHERE id=$1`, [userId]);
    const ok = !!row.rows[0] && (await bcrypt.compare(password, row.rows[0].password_hash).catch(() => false));
    if (!ok) throw new AuthError(401, "INVALID_CREDENTIALS");
    await pool.query(
      `INSERT INTO developer_particles (user_id, particle, value) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [userId, DEVELOPER_PARTICLE.key, DEVELOPER_PARTICLE.value]);
    res.json({ status: "ok", developer: true });
  } catch (e) { fail(req, res, e); }
});

// ── Login with email OR username ─────────────────────────────
router.post(`${BASE}/login`, async (req, res) => {
  try {
    const identifier = str(req.body?.identifier, 254);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const rememberMe = req.body?.rememberMe !== false;
    if (!identifier || !password) throw new AuthError(400, "CREDENTIALS_REQUIRED");
    const lower = identifier.toLowerCase();
    // One identifier can match more than one account (e.g. a username equal to
    // another account's email). Check the password against each candidate and
    // accept the account whose password matches, email matches first.
    const found = await pool.query(
      `SELECT u.id, u.password_hash, (LOWER(u.email) = $1 OR LOWER(p.email) = $1) AS email_match
       FROM users u LEFT JOIN auth_profiles p ON p.user_id = u.id
       WHERE LOWER(p.email) = $1 OR LOWER(u.email) = $1 OR LOWER(u.username) = $1
       ORDER BY email_match DESC, u.id LIMIT 5`, [lower]);
    // Accounts made through the sign-up form are named after the full name typed there, so the same
    // full name is accepted here as long as it points at exactly one account (the password is still checked).
    if (found.rowCount === 0) {
      const byName = await pool.query(
        `SELECT u.id, u.password_hash, false AS email_match FROM auth_profiles p JOIN users u ON u.id = p.user_id
         WHERE LOWER(p.display_name) = $1 LIMIT 2`, [lower]);
      if (byName.rowCount === 1) found.rows.push(byName.rows[0]);
    }
    let matched: { id: number } | undefined;
    if (found.rowCount === 0) await bcrypt.compare(password, "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali").catch(() => false);
    for (const row of found.rows) {
      if (await bcrypt.compare(password, row.password_hash).catch(() => false)) { matched = row; break; }
      if (await loginWithLegacyPassword(row.id, password)) { matched = row; break; } // migrated Clips Plus account, old password
    }
    if (!matched) {
      // Reason only, never the identifier or the password: lets a wrong-credentials report be traced to its cause.
      req.log.warn({ candidates: found.rows.length }, "auth v2 login rejected");
      throw new AuthError(401, "INVALID_CREDENTIALS");
    }
    const userId: number = matched.id;

    // The password alone signs in (the owner's choice: codes by e-mail arrive late or not at all).
    // REQUIRE_DEVICE_CODE=1 brings back the code on new devices.
    if (process.env.REQUIRE_DEVICE_CODE === "1" && !(await isTrustedDevice(userId, readCookie(req, DEVICE_COOKIE)))) {
      // New device: no code is sent yet. The user chooses a channel on /device/send.
      const dest = await accountDestinations(userId);
      const channels = channelOptions(dest);
      if (channels.length) {
        const challengeId = await openChallenge("device", (dest.phone ?? dest.email)!, userId);
        res.json({ status: "device_verification", challengeId, channels, rememberMe });
        return;
      }
    }
    await respondLoggedIn(req, res, userId, rememberMe);
  } catch (e) { fail(req, res, e); }
});

// Clips Plus accounts migrated into GDNA: set a new password on first login, only with proof (old password or the guest device cookie).
router.post(`${BASE}/claim-legacy`, async (req, res) => {
  try {
    const username = str(req.body?.username, 64);
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    const oldPassword = typeof req.body?.oldPassword === "string" ? req.body.oldPassword : undefined;
    if (!username || newPassword.length < 6) throw new AuthError(400, "CREDENTIALS_REQUIRED");
    const userId = await claimLegacyAccount(username, newPassword, { oldPassword, cookieHeader: req.headers.cookie });
    if (!userId) throw new AuthError(401, "INVALID_CREDENTIALS");
    await respondLoggedIn(req, res, userId, req.body?.rememberMe !== false);
  } catch (e) { fail(req, res, e); }
});

// ── New-device verification: the user picks a channel each time ──
const deviceSend = async (req: Request, res: Response) => {
  try {
    const challengeId = str(req.body?.challengeId, 64);
    const old = await pool.query(`SELECT user_id FROM auth_otps WHERE id=$1 AND purpose='device' AND NOT consumed`, [challengeId]);
    const userId: number | undefined = old.rows[0]?.user_id;
    if (!userId) throw new AuthError(400, "OTP_EXPIRED");
    const { channel, destination } = resolveChannel(req.body?.channel, await accountDestinations(userId));
    const c = await sendChallengeCode(challengeId, "device", channel, destination);
    res.json({ challengeId, channel, resendIn: c.resendIn });
  } catch (e) { fail(req, res, e); }
};
router.post(`${BASE}/device/send`, deviceSend);
router.post(`${BASE}/device/resend`, deviceSend);

router.post(`${BASE}/device/verify`, async (req, res) => {
  try {
    const { userId } = await checkOtp(req.body?.challengeId, req.body?.code, "device");
    if (!userId) throw new AuthError(400, "OTP_INVALID");
    await respondLoggedIn(req, res, userId, req.body?.rememberMe !== false);
  } catch (e) { fail(req, res, e); }
});

// ── Google sign-in (Google Identity Services ID token) ───────
interface GoogleIdentity { sub: string; email: string; name: string; picture: string | null }

async function verifyGoogle(credential: string): Promise<GoogleIdentity> {
  if (!prod() && process.env.AUTH_MOCK_GOOGLE === "1" && credential.startsWith("mock:")) {
    const [, sub, email, name] = credential.split(":");
    if (sub && email) return { sub, email: email.toLowerCase(), name: name || email.split("@")[0], picture: null };
  }
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new AuthError(503, "GOOGLE_UNAVAILABLE");
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new AuthError(401, "GOOGLE_INVALID");
  const t = (await r.json()) as Record<string, string>;
  const issOk = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== clientId || !issOk || t.email_verified !== "true" && (t.email_verified as unknown) !== true || !t.sub || !t.email) {
    throw new AuthError(401, "GOOGLE_INVALID");
  }
  return { sub: t.sub, email: t.email.toLowerCase(), name: t.name || t.email.split("@")[0], picture: t.picture ?? null };
}

router.post(`${BASE}/google`, async (req, res) => {
  try {
    const g = await verifyGoogle(str(req.body?.credential, 4096));
    const rememberMe = req.body?.rememberMe !== false;
    let userId: number | null = null;
    const bySub = await pool.query(`SELECT user_id FROM auth_profiles WHERE google_sub=$1`, [g.sub]);
    if (bySub.rows[0]) userId = bySub.rows[0].user_id;
    if (!userId) {
      // Google verified this address, so an existing account with the same email is the same person.
      const byEmail = await pool.query(
        `SELECT u.id FROM users u LEFT JOIN auth_profiles p ON p.user_id=u.id
         WHERE LOWER(p.email)=$1 OR LOWER(u.email)=$1 ORDER BY u.id LIMIT 1`, [g.email]);
      if (byEmail.rows[0]) {
        userId = byEmail.rows[0].id;
        await pool.query(
          `INSERT INTO auth_profiles (user_id, email, display_name, avatar_url, google_sub) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (user_id) DO UPDATE SET google_sub=EXCLUDED.google_sub,
             email=COALESCE(auth_profiles.email, EXCLUDED.email),
             display_name=COALESCE(auth_profiles.display_name, EXCLUDED.display_name),
             avatar_url=COALESCE(auth_profiles.avatar_url, EXCLUDED.avatar_url)`,
          [userId, g.email, g.name, g.picture, g.sub]);
      }
    }
    let created = false;
    if (!userId) {
      const username = await uniqueUsername(g.name);
      const hash = await bcrypt.hash(randomBytes(32).toString("hex"), 10); // unusable; sign-in is via Google
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const u = await client.query(`INSERT INTO users (username,email,password_hash) VALUES ($1,$2,$3) RETURNING id`, [username, g.email, hash]);
        userId = u.rows[0].id as number;
        await client.query(
          `INSERT INTO auth_profiles (user_id,email,display_name,avatar_url,google_sub,signup_source) VALUES ($1,$2,$3,$4,$5,$6)`,
          [userId, g.email, g.name, g.picture, g.sub, source(req.body?.source)]);
        await client.query("COMMIT");
        created = true;
      } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; }
      finally { client.release(); }
    } else if (g.picture) {
      await pool.query(`UPDATE auth_profiles SET avatar_url = COALESCE(avatar_url, $2) WHERE user_id=$1`, [userId, g.picture]);
    }
    await respondLoggedIn(req, res, userId!, rememberMe, created ? 201 : 200);
  } catch (e) { fail(req, res, e); }
});

// ── Forgot password: e-mail link only. No phone, no code. ──
// Email reset: emails a link that carries a one-time token in the URL hash (never in a query string or logs).
// The response is the same whether or not the address belongs to a member.
router.post(`${BASE}/forgot/email/send`, async (req, res) => {
  try {
    const email = str(req.body?.email, 254).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new AuthError(400, "EMAIL_INVALID");
    if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) throw new AuthError(503, "CHANNEL_UNAVAILABLE");
    // The address can live on the profile or, for older accounts, only on the user row.
    const found = await pool.query<{ user_id: number }>(
      `SELECT user_id FROM auth_profiles WHERE LOWER(email)=$1 AND user_id IS NOT NULL
       UNION SELECT id FROM users WHERE LOWER(email)=$1 AND password_hash <> 'DELETED'
       ORDER BY user_id LIMIT 1`, [email]);
    const userId = found.rows[0]?.user_id;
    if (userId) {
      const token = await mintResetToken(userId, email);
      // www once served a stale build; a configured www address is sent to the apex.
      const base = (process.env.APP_PUBLIC_URL || "https://gdnaarena.app").replace(/\/$/, "").replace("//www.gdnaarena.app", "//gdnaarena.app");
      // Asked from the Hassania page: the link brings the user back there.
      const arena = arenaOrigin();
      const link = source(req.body?.source) && arena ? `${arena}/hassania-agadir/login` : `${base}/login`;
      await sendResetEmail(email, `${link}#reset-token=${token}`).catch(err => { req.log.error(err, "reset email failed"); throw new AuthError(502, "EMAIL_SEND_FAILED"); });
    }
    res.json({ ok: true });
  } catch (e) { fail(req, res, e); }
});

router.post(`${BASE}/forgot/reset`, async (req, res) => {
  try {
    if (!passwordOk(req.body?.newPassword)) throw new AuthError(400, "PASSWORD_WEAK");
    const userId = await consumeResetToken(req.body?.resetToken);
    const hash = await bcrypt.hash(req.body.newPassword, 10);
    const client = await pool.connect();
    let revoked: string[] = [];
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(47201, 1)");
      const up = await client.query(
        `UPDATE users SET password_hash=$1, credential_epoch=credential_epoch+1 WHERE id=$2 AND password_hash <> 'DELETED' RETURNING credential_epoch`,
        [hash, userId]);
      if (!up.rows[0]) throw new AuthError(400, "RESET_INVALID");
      await client.query(
        `INSERT INTO auth_offline_recovery_revocations (user_id, credential_epoch) VALUES ($1,$2)
         ON CONFLICT (user_id) DO UPDATE SET credential_epoch=EXCLUDED.credential_epoch, created_at=NOW()`,
        [userId, up.rows[0].credential_epoch]);
      const s = await client.query<{ sid: string }>(`DELETE FROM user_sessions WHERE sess->>'userId'=$1::text RETURNING sid`, [userId]);
      revoked = s.rows.map(r => r.sid);
      // Every other device must prove itself again with the new password (and an SMS code).
      await client.query(`DELETE FROM auth_trusted_devices WHERE user_id=$1`, [userId]);
      await revokeRecoveryPushBindings(client, userId);
      await client.query("COMMIT");
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; }
    finally { client.release(); }
    for (const sid of revoked) disconnectSessionSockets(sid);
    disconnectUserSockets(userId);
    await completeOfflineRecoveryRevocation(userId).catch(() => false);
    // The citizen just proved the phone from this browser, so this browser stays trusted.
    setDeviceCookie(res, await trustDevice(userId, readCookie(req, DEVICE_COOKIE), deviceLabel(req)));
    res.json({ status: "ok" });
  } catch (e) { fail(req, res, e); }
});

// ── Attach / verify a phone for a signed-in citizen ──────────
router.post(`${BASE}/phone/send`, async (req, res) => {
  try {
    const userId = req.session.userId;
    if (!userId) throw new AuthError(401, "AUTH_REQUIRED");
    const phone = normalizePhone(req.body?.phone);
    if (!phone) throw new AuthError(400, "PHONE_INVALID");
    const owner = await findUserIdByVerifiedPhone(phone);
    if (owner && owner !== userId) throw new AuthError(409, "PHONE_TAKEN");
    const c = await issueOtp("phone-verify", phone, userId);
    res.json({ challengeId: c.id, resendIn: c.resendIn });
  } catch (e) { fail(req, res, e); }
});

router.post(`${BASE}/phone/verify`, async (req, res) => {
  try {
    const userId = req.session.userId;
    if (!userId) throw new AuthError(401, "AUTH_REQUIRED");
    const { userId: owner, phone } = await checkOtp(req.body?.challengeId, req.body?.code, "phone-verify");
    if (owner !== userId) throw new AuthError(400, "OTP_INVALID");
    try {
      await pool.query(
        `INSERT INTO auth_profiles (user_id, phone_e164, phone_verified) VALUES ($1,$2,true)
         ON CONFLICT (user_id) DO UPDATE SET phone_e164=EXCLUDED.phone_e164, phone_verified=true`, [userId, phone]);
    } catch (e: any) {
      if (e?.code === "23505") throw new AuthError(409, "PHONE_TAKEN");
      throw e;
    }
    res.json({ status: "ok", maskedPhone: maskPhone(phone) });
  } catch (e) { fail(req, res, e); }
});

// ── Development only: read the last mock SMS so tests can finish an OTP flow ──
if (!prod()) {
  router.get(`${BASE}/dev/last-sms`, (req, res) => {
    if (process.env.AUTH_EXPOSE_DEV_OTP !== "1") { res.status(404).end(); return; }
    const to = typeof req.query.phone === "string" ? req.query.phone : "";
    const hit = [...mockOutbox].reverse().find(m => m.to === to);
    res.json({ code: hit?.text.match(/\d{6}/)?.[0] ?? null });
  });
}

export default router;
