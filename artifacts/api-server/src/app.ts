import path from "node:path";
import { existsSync } from "node:fs";
import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "@workspace/db";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { startFirebaseCallExpirationSweep } from "./lib/firebase-call-push";
import { trustedOrigins, cookieDomain, withRequestHost } from "./lib/app-origins.js";
import { clipAwareJsonBody } from "./lib/clip-metadata-json.js";
import { PERSISTENT_SESSION_TTL_MS } from "./lib/session-policy";
import { fenceSessionStore, requireLiveSession } from "./lib/session-security";
import { startOfflineRecoveryRevocationSweep } from "./lib/offline-recovery-revocation";

const app: Express = express();

// Behind the Railway edge proxy (was Replit router) — needed for correct client IPs (rate
// limiting) and secure cookies in production.
app.set("trust proxy", 1);

// ── Security headers ─────────────────────────────────────────────────────────
app.use(
  helmet({
    contentSecurityPolicy: false, // API only — the frontend is served separately
    crossOriginResourcePolicy: { policy: "cross-origin" }, // allow media/images to the app
    // Google sign-in opens a popup that talks back to this page through window.opener. helmet's default
    // "same-origin" cuts that link and the popup stays blank on accounts.google.com/gsi/transform.
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  }),
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// ── CORS ─────────────────────────────────────────────────────────────────────
// Only the app's own origins may make credentialed cross-origin requests.
// Reflecting arbitrary origins with credentials would let any website drive a
// logged-in citizen's browser against these APIs (CSRF-style abuse, OpenAI
// cost drain on public AI endpoints).
const allowedOrigins = trustedOrigins();

app.use(
  cors({
    origin(origin, callback) {
      // Same-origin and non-browser requests carry no Origin header — allow
      // them (they are not subject to CORS anyway).
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(null, false); // no CORS headers → browser blocks the response
      }
    },
    credentials: true,
  }),
);

// Tus endpoints authenticate using the session before consuming any body bytes.
// Completion installs its small JSON parser after auth; PATCH reads bounded chunks.
const isClipUploadRequest = (path: string) =>
  /^\/api\/clips\/uploads(?:\/|$)/.test(path) ||
  path === "/api/clip/upload" ||
  path === "/api/clip/upload-simple" ||
  path === "/api/clip/upload-final";
const jsonBody = clipAwareJsonBody();
const formBody = express.urlencoded({ extended: true });
app.use((req, res, next) => isClipUploadRequest(req.path) ? next() : jsonBody(req, res, next));
app.use((req, res, next) => isClipUploadRequest(req.path) ? next() : formBody(req, res, next));

// Exported so the WebSocket signaling server can authenticate upgrades
// against the same session store.
// Persistent session store (PostgreSQL) — sessions survive server restarts
// and republishes, so citizens stay logged in instead of being kicked out.
const PgStore = connectPgSimple(session);
// Create the table ourselves — the store's createTableIfMissing reads a .sql
// file from disk, which breaks in the bundled production build.
// Do not serve requests before the store is ready. In particular, unrelated
// legacy schema changes must not prevent the session table from being created.
export const sessionStoreReady = pool.query(`
    CREATE TABLE IF NOT EXISTS "user_sessions" (
      "sid" varchar NOT NULL COLLATE "default" PRIMARY KEY,
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL
    );
    CREATE INDEX IF NOT EXISTS "IDX_user_sessions_expire" ON "user_sessions" ("expire");
  `);
void sessionStoreReady.then(() => pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uniq ON users (LOWER(email));
    CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_uniq ON users (LOWER(username));
    -- Citizen accounts use username + password only. Remove obsolete mail
    -- verification state and code tables permanently.
    ALTER TABLE users DROP COLUMN IF EXISTS email_verified;
    DROP TABLE IF EXISTS email_verification_codes;
    DROP TABLE IF EXISTS password_reset_codes;
    -- AMIS unified messenger: per-conversation mute + per-user messenger settings
    ALTER TABLE dm_room_members ADD COLUMN IF NOT EXISTS muted boolean NOT NULL DEFAULT false;
    CREATE TABLE IF NOT EXISTS dm_user_settings (
      user_id integer PRIMARY KEY,
      notifications boolean NOT NULL DEFAULT true,
      read_receipts boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `)).then(async () => {
    // Legacy admin bootstrap remains independent from citizen authentication.
    // It sends no mail and does not make email part of register/login.
    // Bootstrap admin access: grant is_admin to emails listed in ADMIN_EMAILS
    // (comma-separated). Needed because production DB writes can only happen
    // from the running app — there is no manual SQL path to prod.
    const adminEmails = (process.env.ADMIN_EMAILS ?? "")
      .split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
    if (adminEmails.length && pool) {
      const result = await pool.query(
        `UPDATE users SET is_admin = true WHERE LOWER(email) = ANY($1) AND is_admin = false`,
        [adminEmails]
      );
      if (result.rowCount) logger.info(`Granted admin to ${result.rowCount} account(s)`);
    }
    return undefined;
  }).catch((err) => logger.error(err, "Failed to update legacy auth indexes / schema"));
// Never run production with a forgeable fallback secret — refuse to start.
const sessionSecret = process.env.SESSION_SECRET
  ?? (process.env.NODE_ENV === "production"
    ? (() => { logger.error("SESSION_SECRET is required in production"); process.exit(1); })()
    : "gdna-arena-dev-secret");
export const sessionMiddleware = session({
  store: pool
    ? fenceSessionStore(new PgStore({ pool, tableName: "user_sessions", createTableIfMissing: false }))
    : undefined,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  // Netflix-style: every visit slides the expiry window forward, so active
  // citizens are never asked to log in again.
  rolling: true,
  cookie: {
    // Production cookies must never silently downgrade to non-Secure if the
    // reverse proxy loses X-Forwarded-Proto. trust proxy 1 reads that header.
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    domain: cookieDomain(),
    maxAge: PERSISTENT_SESSION_TTL_MS,
    sameSite: "lax",
  },
});

app.use((req, _res, next) => withRequestHost(req.hostname, next));
// A stale host-only "connect.sid" (issued before the cookie got Domain=gdnaarena.app) is sent next to the
// fresh domain cookie. express-session reads the FIRST one, the stale one, so every request looks signed out
// right after a good login, and the domain-scoped clearCookie can never delete the host-only copy.
// With two session cookies keep the newest for this request and expire the host-only copy.
app.use((req, res, next) => {
  const header = req.headers.cookie;
  if (header && (header.match(/(?:^|;\s*)connect\.sid=/g) ?? []).length > 1) {
    // Browsers list older cookies first, so the last connect.sid is the freshest one.
    const parts = header.split(";").map(c => c.trim());
    const lastSid = parts.map(c => c.startsWith("connect.sid=")).lastIndexOf(true);
    req.headers.cookie = parts.filter((c, i) => !c.startsWith("connect.sid=") || i === lastSid).join("; ");
    res.clearCookie("connect.sid", { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  next();
});
app.use(sessionMiddleware);
// Self-heal: a session cookie issued with a wrong/stale Domain is re-issued
// with the correct one on the next response (rolling), no re-login needed.
// Applied at header-write time (not here) because login/logout regenerate the
// session, which rebuilds its cookie from the static startup options.
app.use((req, res, next) => {
  const domain = cookieDomain();
  const writeHead = res.writeHead;
  res.writeHead = function (this: typeof res, ...args: Parameters<typeof writeHead>) {
    if (req.session?.cookie) req.session.cookie.domain = domain;
    return writeHead.apply(this, args);
  } as typeof res.writeHead;
  next();
});
app.use("/api", requireLiveSession);

// ── Rate limiting (brute-force & abuse shields) ──────────────────────────────
// Strict shield on credential endpoints: 10 attempts / 15 min per IP.
// A person is counted by IP + the account they are trying (e-mail, name, phone or challenge), so one citizen's typos
// never lock out everyone who shares the same network (mobile carriers put thousands behind one IP). A looser
// per-IP ceiling still stops one address from spraying many accounts.
const attemptWho = (req: express.Request): string => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const v = b.identifier ?? b.email ?? b.username ?? b.phone ?? b.challengeId ?? "";
  return String(v).trim().toLowerCase().slice(0, 120);
};
const tooMany = (windowMs: number) => (_req: express.Request, res: express.Response) => {
  const secs = Math.ceil(windowMs / 1000);
  res.setHeader("Retry-After", String(secs));
  res.status(429).json({ error: "TOO_MANY_ATTEMPTS", code: "TOO_MANY_ATTEMPTS", retryAfterSeconds: secs });
};
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const authLimiter = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
  skipSuccessfulRequests: true, // only FAILED attempts count — legit citizens never locked
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => `${ipKeyGenerator(req.ip ?? "")}|${attemptWho(req)}`,
  handler: tooMany(AUTH_WINDOW_MS),
});
const authIpLimiter = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  limit: Number(process.env.AUTH_IP_RATE_LIMIT) || 300,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => ipKeyGenerator(req.ip ?? ""),
  handler: tooMany(AUTH_WINDOW_MS),
});
// Code sends (forgot password, sign-up) are already paced per phone/e-mail by the OTP cooldown; this only caps one IP.
const SEND_WINDOW_MS = 10 * 60 * 1000;
const authSendLimiter = rateLimit({
  windowMs: SEND_WINDOW_MS,
  limit: 60,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => ipKeyGenerator(req.ip ?? ""),
  handler: tooMany(SEND_WINDOW_MS),
});
const AUTH_PATHS = ["/api/auth/login", "/api/auth/register", "/api/auth/change-password", "/api/auth/v2/login", "/api/auth/v2/register", "/api/auth/v2/claim-legacy", "/api/auth/v2/developer/enable", "/api/auth/v2/google", "/api/auth/v2/device/verify", "/api/auth/v2/device/send", "/api/auth/v2/forgot/reset"];
app.use(AUTH_PATHS, authIpLimiter, authLimiter);
app.use("/api/auth/v2/forgot/email/send", authSendLimiter);

// AI-powered endpoints are expensive — 30 requests / 5 min per IP.
const aiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "طلبات كثيرة على النظام الذكي — انتظر قليلاً" },
});
app.use(["/api/smart", "/api/archon", "/api/chat", "/api/neural", "/api/ameeq", "/api/ai", "/api/stars"], aiLimiter);

// General safety net for the whole API: 600 requests / 5 min per IP.
const globalLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  // A multi-GB resumable transfer legitimately uses thousands of bounded PATCH
  // requests. Session ownership and per-chunk byte/offset checks still apply.
  skip: req => Boolean((req.session as { userId?: number } | undefined)?.userId) &&
    (req.method === "PATCH" || req.method === "HEAD") &&
    /^\/api\/clips\/uploads\/[0-9a-f-]+(?:\?|$)/i.test(req.originalUrl),
  message: { error: "الكثير من الطلبات — تمهّل قليلاً" },
});
app.use("/api", globalLimiter);

// Update last_seen_at for authenticated users on every request
app.use("/api", (req, _res, next) => {
  if (req.method === "PATCH" && req.path.startsWith("/clips/uploads/")) { next(); return; }
  const userId = (req.session as any)?.userId;
  if (userId) {
    // fire-and-forget — don't await so it never slows down requests
    import("@workspace/db").then(({ pool }) => {
      pool?.query(`UPDATE "users" SET "last_seen_at" = NOW() WHERE id = $1`, [userId]).catch(() => {});
    }).catch(() => {});
  }
  next();
});
app.use("/api", router);

// The same service answers on gdnaarena.app and on its *.up.railway.app domains.
// Keep search engines on the custom domain only: the Railway hostnames stay
// reachable (uploads and API clients may use them) but are marked noindex and
// point to the canonical URL. robots.txt must NOT disallow them, or crawlers
// could never see the noindex header and would keep the old URLs listed.
const CANONICAL_ORIGIN = process.env.CANONICAL_ORIGIN || "https://gdnaarena.app";
app.use((req, res, next) => {
  const host = String(req.headers.host ?? "").split(":")[0].toLowerCase();
  if (host.endsWith(".up.railway.app")) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (req.method === "GET" || req.method === "HEAD") {
      res.setHeader("Link", `<${CANONICAL_ORIGIN}${req.originalUrl}>; rel="canonical"`);
    }
  }
  next();
});

// Serve the built GDNA Arena web app at the domain root (SPA fallback for non-API routes).
const webRoot = process.env.WEB_DIST_DIR || path.resolve(process.cwd(), "artifacts/gdna-arena/dist/public");
if (existsSync(path.join(webRoot, "index.html"))) {
  app.use(express.static(webRoot, { index: "index.html", maxAge: "1h", setHeaders: (res, file) => {
    if (/(sw\.js|\.html)$/.test(file)) res.setHeader("Cache-Control", "no-cache");
    else if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  } }));
  app.get(/^\/(?!api(\/|$)).*/, (_req, res) => res.sendFile(path.join(webRoot, "index.html")));
}

// Postgres call state is durable, so expiration cannot depend on a process
// timer surviving a restart. FCM availability is unrelated to this sweep.
startFirebaseCallExpirationSweep();
startOfflineRecoveryRevocationSweep();

export default app;
