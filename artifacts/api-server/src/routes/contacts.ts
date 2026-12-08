import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { pool as _pool } from "@workspace/db";
import { logger } from "../lib/logger";

const router: IRouter = Router();
const pool = _pool!;
const MAX_CONTACTS = 500;

const limiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false,
  keyGenerator: req => String(req.session?.userId ?? "anonymous"),
  message: { error: "Too many contact syncs. Please try later." } });

let schemaReady: Promise<void> | null = null;
function ensureSchema(): Promise<void> {
  schemaReady ??= pool.query(`
    CREATE TABLE IF NOT EXISTS user_contacts (
      id bigserial PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL DEFAULT '',
      phone text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, phone)
    );
    CREATE TABLE IF NOT EXISTS user_contact_sync (
      user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      activated_at timestamptz NOT NULL DEFAULT now()
    );
  `).then(() => undefined).catch(err => { schemaReady = null; throw err; });
  return schemaReady;
}

function normPhone(v: unknown): string {
  const s = String(v ?? "").trim();
  const digits = s.replace(/[^\d]/g, "");
  if (digits.length < 6 || digits.length > 15) return "";
  return (s.startsWith("+") ? "+" : "") + digits;
}

// Activate contact sync: store the contacts the user picked on their device.
router.post("/contacts/activate", limiter, async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  const input = req.body?.contacts;
  if (!Array.isArray(input) || input.length > MAX_CONTACTS) {
    res.status(400).json({ error: `contacts must be an array of at most ${MAX_CONTACTS}` }); return;
  }
  const rows = new Map<string, string>();
  for (const c of input) {
    const name = String(c?.name ?? "").trim().slice(0, 120);
    const tels: unknown[] = Array.isArray(c?.tel) ? c.tel : [];
    for (const t of tels) { const p = normPhone(t); if (p) rows.set(p, name); }
  }
  try {
    await ensureSchema();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "INSERT INTO user_contact_sync (user_id) VALUES ($1) ON CONFLICT (user_id) DO UPDATE SET activated_at = now()", [userId]);
      for (const [phone, name] of rows) {
        await client.query(
          "INSERT INTO user_contacts (user_id, name, phone) VALUES ($1,$2,$3) ON CONFLICT (user_id, phone) DO UPDATE SET name = EXCLUDED.name",
          [userId, name, phone]);
      }
      await client.query("COMMIT");
    } catch (e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
    const { rows: [c] } = await pool.query("SELECT count(*)::int AS n FROM user_contacts WHERE user_id=$1", [userId]);
    res.json({ activated: true, saved: rows.size, total: c.n });
  } catch (err) {
    logger.error({ err }, "contacts activate failed");
    res.status(500).json({ error: "Could not save contacts" });
  }
});

// Restore linked contacts on a new device.
router.get("/contacts", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  try {
    await ensureSchema();
    const { rows } = await pool.query(
      "SELECT name, phone FROM user_contacts WHERE user_id=$1 ORDER BY name, phone LIMIT $2", [userId, MAX_CONTACTS]);
    const s = await pool.query("SELECT 1 FROM user_contact_sync WHERE user_id=$1", [userId]);
    res.json({ activated: !!s.rowCount, contacts: rows });
  } catch (err) {
    logger.error({ err }, "contacts list failed");
    res.status(500).json({ error: "Could not load contacts" });
  }
});

export default router;
