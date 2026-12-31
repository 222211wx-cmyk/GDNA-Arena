/**
 * Automatic sign-in between GDNA Arena and Arena-Clips (two different domains).
 * No shared secret and nothing long-lived in a URL: the side that knows the user issues a random
 * single-use code (60 s); the other side redeems it server to server over HTTPS. A state cookie
 * ties the code to the browser that asked for it.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { createHash, randomBytes } from "node:crypto";
import { pool as nullablePool } from "@workspace/db";
import { cookieDomain, trustedOrigins } from "../lib/app-origins";
import { authSchemaReady } from "../lib/auth-store";
import { arenaOrigin, arenaOrigins } from "../lib/arena-clips";
import { titanOrigin } from "../lib/titan-site";
import { startSession } from "./auth-v2";
import { disconnectSessionSockets } from "../lib/signaling";

const pool = nullablePool!;
const router: IRouter = Router();
const STATE = "gdna_sso_state";
const OFF = "gdna_sso_off";

const ready = () => authSchemaReady.then(() => pool.query(`
  CREATE TABLE IF NOT EXISTS auth_sso_codes (
    code_hash text PRIMARY KEY, user_id integer NOT NULL, purpose text NOT NULL, expires_at timestamptz NOT NULL
  )`));
let schema: Promise<unknown> | null = null;
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

async function issueCode(userId: number, purpose: "login" | "logout"): Promise<string> {
  await (schema ??= ready());
  const code = randomBytes(32).toString("base64url");
  await pool.query(`DELETE FROM auth_sso_codes WHERE expires_at < NOW()`);
  await pool.query(`INSERT INTO auth_sso_codes VALUES ($1,$2,$3,NOW() + interval '60 seconds')`, [sha(code), userId, purpose]);
  return code;
}

function readCookie(req: Request, name: string): string | undefined {
  return new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(req.headers.cookie ?? "")?.[1];
}
const cookieOpts = (maxAge: number) => ({
  path: "/", httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", domain: cookieDomain(), maxAge,
});
/** Only same-site paths: never an open redirect. */
const safePath = (v: unknown) => (typeof v === "string" && /^\/(?![\/\\])[^\s\\]{0,500}$/.test(v) && !v.startsWith("/api/") ? v : "/");
const selfOrigin = (req: Request) => {
  const origin = `${req.protocol}://${req.get("host")}`;
  return process.env.NODE_ENV !== "production" || trustedOrigins().has(origin) ? origin : "https://gdnaarena.app";
};
const liveUser = async (req: Request) => {
  if (!req.session.userId) return null;
  const r = await pool.query(
    `SELECT u.id, u.username, u.email, u.credential_epoch AS epoch, p.display_name, p.email AS profile_email, p.signup_source, p.avatar_url
     FROM users u LEFT JOIN auth_profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.password_hash <> 'DELETED'`, [req.session.userId]);
  return r.rows[0] ?? null;
};
const identity = (u: any) => ({
  id: u.id, epoch: u.epoch, username: u.username, name: u.display_name ?? u.username,
  email: u.profile_email ?? u.email ?? null, source: u.signup_source ?? null, avatar: u.avatar_url ?? null,
});

router.use("/sso", (_req, res, next) => { res.setHeader("Cache-Control", "no-store"); res.setHeader("Referrer-Policy", "no-referrer"); next(); });
router.use("/sso", (_req, _res, next) => { authSchemaReady.then(() => next(), next); });

// OFF holds the moment of the last sign-out: only a sign-in made after it on the other site is handed over.
const offSince = (req: Request) => Number(readCookie(req, OFF)) || 0;
// Signed in again (by any route): automatic sign-in is back on for this browser.
router.use((req, res, next) => {
  if (req.session?.userId && readCookie(req, OFF) && !req.path.startsWith("/sso/")) res.clearCookie(OFF, cookieOpts(0));
  next();
});

router.get("/sso/identity", async (req, res, next) => {
  try {
    const u = await liveUser(req);
    if (!u) { res.status(401).json({ error: "AUTH_REQUIRED" }); return; }
    res.json(identity(u));
  } catch (e) { next(e); }
});

/** Arena-Clips or TITAN asks: who is signed in on this browser? Both redeem at /sso/redeem. */
router.get("/sso/authorize", async (req, res, next) => {
  try {
    const back = String(req.query.return ?? "");
    const state = String(req.query.state ?? "");
    if (!(arenaOrigins().has(back) || back === titanOrigin()) || !/^[\w-]{16,128}$/.test(state)) { res.status(400).send("Bad request"); return; }
    const signedInAt = (req.session as { signedInAt?: number }).signedInAt ?? 0;
    const since = Number(req.query.since) || 0;
    const u = !since || signedInAt > since ? await liveUser(req) : null;
    const q = u ? `code=${await issueCode(u.id, "login")}` : "none=1";
    res.redirect(303, `${back}/sso/callback?${q}&state=${state}`);
  } catch (e) { next(e); }
});

/** Arena-Clips redeems a code we issued (server to server). Single use. */
router.post("/sso/redeem", async (req, res, next) => {
  try {
    await (schema ??= ready());
    const r = await pool.query(
      `DELETE FROM auth_sso_codes WHERE code_hash = $1 AND expires_at > NOW() RETURNING user_id, purpose`, [sha(String(req.body?.code ?? ""))]);
    if (!r.rows[0]) { res.status(400).json({ error: "CODE_INVALID" }); return; }
    const u = await pool.query(
      `SELECT u.id, u.username, u.email, u.credential_epoch AS epoch, p.display_name, p.email AS profile_email, p.signup_source, p.avatar_url
       FROM users u LEFT JOIN auth_profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.password_hash <> 'DELETED'`, [r.rows[0].user_id]);
    if (!u.rows[0]) { res.status(400).json({ error: "CODE_INVALID" }); return; }
    res.json({ purpose: r.rows[0].purpose, ...identity(u.rows[0]) });
  } catch (e) { next(e); }
});

/** Signed out here: ask Arena-Clips whether this browser is signed in there. */
router.get("/sso/pull", async (req, res, next) => {
  try {
    const dest = safePath(req.query.next);
    const arena = arenaOrigin();
    const skip = req.session.userId || !arena
      // Arena-Clips down: stay here instead of sending the visitor to an error page.
      || !(await fetch(`${arena}/health`, { signal: AbortSignal.timeout(1500) }).then(r => r.ok, () => false));
    if (skip) { res.redirect(303, dest); return; }
    const state = randomBytes(24).toString("base64url");
    res.cookie(STATE, `${state}.${Buffer.from(dest).toString("base64url")}`, cookieOpts(300_000));
    res.redirect(303, `${arena}/sso/authorize?state=${state}&return=${encodeURIComponent(selfOrigin(req))}&since=${offSince(req)}`);
  } catch (e) { next(e); }
});

router.get("/sso/callback", async (req, res, next) => {
  try {
    const [state, dest64] = (readCookie(req, STATE) ?? "").split(".");
    const dest = safePath(Buffer.from(dest64 ?? "", "base64url").toString());
    res.clearCookie(STATE, cookieOpts(0));
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const arena = arenaOrigin();
    if (arena && code && state && req.query.state === state) {
      const who = await redeemAtArena(code);
      if (who?.purpose === "login") {
        const u = await pool.query(`SELECT credential_epoch FROM users WHERE id = $1 AND password_hash <> 'DELETED'`, [who.userId]);
        // A password change or reset since Arena-Clips signed this person in cancels the hand-over.
        if (u.rows[0] && u.rows[0].credential_epoch === who.epoch) await startSession(req, res, who.userId, who.epoch, true);
      }
    }
    res.redirect(303, dest);
  } catch (e) { next(e); }
});

async function redeemAtArena(code: string): Promise<{ purpose: string; userId: number; epoch: number } | null> {
  const r = await fetch(`${arenaOrigin()}/sso/redeem`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  return r?.ok ? (await r.json()) as { purpose: string; userId: number; epoch: number } : null;
}

async function destroySession(req: Request, res: Response) {
  const sid = req.sessionID;
  await new Promise<void>((ok, bad) => req.session.destroy(e => (e ? bad(e) : ok())));
  disconnectSessionSockets(sid);
  res.clearCookie("connect.sid", cookieOpts(0));
}

/** The user logged out on Arena-Clips: end this browser's session too. */
router.get("/sso/logout", async (req, res, next) => {
  try {
    const who = arenaOrigin() && typeof req.query.code === "string" ? await redeemAtArena(req.query.code) : null;
    if (who?.purpose === "logout" && req.session.userId === who.userId) await destroySession(req, res);
    if (who?.purpose === "logout") res.cookie(OFF, String(Date.now()), cookieOpts(365 * 864e5));
    const arena = arenaOrigin();
    res.redirect(303, arena ? `${arena}${safePath(req.query.next)}` : "/");
  } catch (e) { next(e); }
});

/** The user logged out here (the SPA already did): tell Arena-Clips, then come back. */
router.get("/sso/logout-arena", async (req, res, next) => {
  try {
    res.cookie(OFF, String(Date.now()), cookieOpts(365 * 864e5));
    res.setHeader("Referrer-Policy", "origin"); // Arena-Clips only honours a logout that comes from this site
    const arena = arenaOrigin();
    const up = arena && await fetch(`${arena}/health`, { signal: AbortSignal.timeout(1500) }).then(r => r.ok, () => false);
    res.redirect(303, up && !req.session.userId ? `${arena}/sso/logout` : "/");
  } catch (e) { next(e); }
});

export default router;
