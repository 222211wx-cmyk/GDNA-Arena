import { Router, type IRouter, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "@workspace/db";
import { parseContactPrivacy } from "../lib/contacts-privacy";

// Receives only what the user enabled in ContactSync (sections 1 and 4). Device contacts, names and
// phone numbers of contacts never arrive here: family members are citizen account IDs only.
const router: IRouter = Router();
const auth: RequestHandler = (req, res, next) => {
  if (!req.session?.userId) { res.status(401).json({ error: "Login required" }); return; }
  next();
};
const limited = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  keyGenerator: req => req.session?.userId ? `user:${req.session.userId}` : "unauthenticated" });

let tableReady: Promise<unknown> | null = null;
function ensureTable() {
  tableReady ??= pool.query(`CREATE TABLE IF NOT EXISTS contact_privacy (
    user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`).catch(err => { tableReady = null; throw err; });
  return tableReady;
}

router.post("/contacts/privacy", auth, limited, async (req, res): Promise<void> => {
  const data = parseContactPrivacy(req.body);
  if (!data) { res.status(400).json({ error: "Invalid privacy payload" }); return; }
  try {
    await ensureTable();
    // Nothing enabled = private: drop the row instead of storing an empty record.
    if (!Object.keys(data).length) await pool.query("DELETE FROM contact_privacy WHERE user_id=$1", [req.session.userId]);
    else await pool.query(`INSERT INTO contact_privacy (user_id, data) VALUES ($1,$2)
      ON CONFLICT (user_id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()`, [req.session.userId, JSON.stringify(data)]);
    res.json({ ok: true });
  } catch {
    res.status(503).json({ error: "Privacy settings unavailable" });
  }
});

export default router;
