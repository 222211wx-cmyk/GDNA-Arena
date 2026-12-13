import { Router, type IRouter, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "@workspace/db";

// Contacts are NOT users. A contact is a private relation owned by ONE account:
//  - Add Friend: a phone contact the owner picked (phone_label, optional link to an account).
//  - Invite a Friend: a registered citizen the owner invited; the contact exists on both sides
//    only after the invitee accepts. Registered citizens are never contacts automatically.
// Every query is scoped to the session user: an account only ever sees its own rows.
const router: IRouter = Router();
const auth: RequestHandler = (req, res, next) => {
  if (!req.session?.userId) { res.status(401).json({ error: "Login required" }); return; }
  next();
};
const keyGenerator = (req: { session?: { userId?: number } }) => req.session?.userId ? `user:${req.session.userId}` : "unauthenticated";
const limited = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false, keyGenerator });
const inviteLimited = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, keyGenerator });

let tableReady: Promise<unknown> | null = null;
function ensureTables() {
  tableReady ??= (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS contacts (
      id serial PRIMARY KEY,
      owner_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contact_user_id integer REFERENCES users(id) ON DELETE SET NULL,
      name text NOT NULL DEFAULT '',
      phone_label text,
      city text,
      source text NOT NULL DEFAULT 'phone',
      status text NOT NULL DEFAULT 'active',
      created_at timestamptz NOT NULL DEFAULT now())`);
    await pool.query(`CREATE INDEX IF NOT EXISTS contacts_owner_idx ON contacts(owner_id)`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS contacts_owner_user_uq ON contacts(owner_id, contact_user_id) WHERE contact_user_id IS NOT NULL`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS contacts_owner_phone_uq ON contacts(owner_id, phone_label) WHERE phone_label IS NOT NULL`);
    await pool.query(`CREATE TABLE IF NOT EXISTS contact_invites (
      id serial PRIMARY KEY,
      from_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status text NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now(),
      responded_at timestamptz)`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS contact_invites_pending_uq ON contact_invites(from_user_id, to_user_id) WHERE status = 'pending'`);
  })().catch(err => { tableReady = null; throw err; });
  return tableReady;
}

const uid = (req: { session: { userId?: number } }) => req.session.userId as number;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const phoneKey = (v: string) => v.replace(/\D/g, "");

const SELECT = `SELECT c.id, c.name, c.phone_label AS "phoneLabel", c.city, c.source, c.status,
  c.contact_user_id AS "contactUserId", u.username AS "contactUsername"
  FROM contacts c LEFT JOIN users u ON u.id = c.contact_user_id`;

async function userIdByUsername(username: string): Promise<number | null> {
  if (!username) return null;
  const r = await pool.query("SELECT id FROM users WHERE lower(username)=lower($1) LIMIT 1", [username]);
  return r.rows[0]?.id ?? null;
}

const fail: (res: import("express").Response) => void = res => { res.status(503).json({ error: "Contacts unavailable" }); };

router.get("/contacts", auth, limited, async (req, res): Promise<void> => {
  try {
    await ensureTables();
    const r = await pool.query(`${SELECT} WHERE c.owner_id=$1 AND c.status='active' ORDER BY lower(c.name), c.id LIMIT 2000`, [uid(req)]);
    res.json({ contacts: r.rows });
  } catch { fail(res); }
});

// Add Friend: a contact picked from the phone. Optional accountUsername links it to a registered account.
router.post("/contacts", auth, limited, async (req, res): Promise<void> => {
  const name = str(req.body?.name, 120);
  const phone = str(req.body?.phoneLabel, 40);
  if (phoneKey(phone).length < 5) { res.status(400).json({ error: "Phone number required" }); return; }
  try {
    await ensureTables();
    const linked = await userIdByUsername(str(req.body?.accountUsername, 80));
    if (linked === uid(req)) { res.status(400).json({ error: "Cannot add yourself" }); return; }
    const r = await pool.query(`INSERT INTO contacts (owner_id, contact_user_id, name, phone_label, source)
      VALUES ($1,$2,$3,$4,'phone')
      ON CONFLICT (owner_id, phone_label) WHERE phone_label IS NOT NULL
      DO UPDATE SET name = EXCLUDED.name, contact_user_id = COALESCE(EXCLUDED.contact_user_id, contacts.contact_user_id)
      RETURNING id`, [uid(req), linked, name, phone]);
    const row = await pool.query(`${SELECT} WHERE c.id=$1 AND c.owner_id=$2`, [r.rows[0].id, uid(req)]);
    res.status(201).json({ contact: row.rows[0] });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") { res.status(409).json({ error: "Already a contact" }); return; }
    fail(res);
  }
});

// One-time move of a device-local list to the account (Add Friend, many at once).
router.post("/contacts/bulk", auth, limited, async (req, res): Promise<void> => {
  const list: unknown[] = Array.isArray(req.body?.contacts) ? req.body.contacts.slice(0, 500) : [];
  try {
    await ensureTables();
    const me = uid(req);
    for (const item of list) {
      const o = (item ?? {}) as Record<string, unknown>;
      const phone = str(o.phoneLabel, 40);
      if (phoneKey(phone).length < 5) continue;
      const linked = await userIdByUsername(str(o.accountUsername, 80));
      await pool.query(`INSERT INTO contacts (owner_id, contact_user_id, name, phone_label, city, source)
        VALUES ($1,$2,$3,$4,$5,'phone') ON CONFLICT DO NOTHING`,
        [me, linked === me ? null : linked, str(o.name, 120), phone, str(o.city, 80) || null]);
    }
    res.json({ ok: true });
  } catch { fail(res); }
});

router.patch("/contacts/:id", auth, limited, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Bad id" }); return; }
  try {
    await ensureTables();
    const me = uid(req);
    const own = await pool.query("SELECT id FROM contacts WHERE id=$1 AND owner_id=$2", [id, me]);
    if (!own.rows[0]) { res.status(404).json({ error: "Not found" }); return; }
    if (typeof req.body?.name === "string") await pool.query("UPDATE contacts SET name=$1 WHERE id=$2", [str(req.body.name, 120), id]);
    if (typeof req.body?.city === "string") await pool.query("UPDATE contacts SET city=$1 WHERE id=$2", [str(req.body.city, 80) || null, id]);
    if (typeof req.body?.accountUsername === "string") {
      const name = str(req.body.accountUsername, 80);
      const linked = name ? await userIdByUsername(name) : null;
      if (name && (!linked || linked === me)) { res.status(404).json({ error: "Account not found" }); return; }
      try { await pool.query("UPDATE contacts SET contact_user_id=$1 WHERE id=$2", [linked, id]); }
      catch (e) { if ((e as { code?: string }).code === "23505") { res.status(409).json({ error: "Account already linked to another contact" }); return; } throw e; }
    }
    const row = await pool.query(`${SELECT} WHERE c.id=$1 AND c.owner_id=$2`, [id, me]);
    res.json({ contact: row.rows[0] });
  } catch { fail(res); }
});

// Deletes only the contact. Conversations are separate and untouched here.
router.delete("/contacts/:id", auth, limited, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Bad id" }); return; }
  try {
    await ensureTables();
    await pool.query("DELETE FROM contacts WHERE id=$1 AND owner_id=$2", [id, uid(req)]);
    res.json({ ok: true });
  } catch { fail(res); }
});

// ── Invite a Friend ─────────────────────────────────────────────────────────
router.get("/contacts/invites", auth, limited, async (req, res): Promise<void> => {
  try {
    await ensureTables();
    const me = uid(req);
    const r = await pool.query(`SELECT i.id, i.status, i.created_at AS "createdAt",
        (i.to_user_id=$1) AS incoming, u.username AS username
      FROM contact_invites i JOIN users u ON u.id = CASE WHEN i.to_user_id=$1 THEN i.from_user_id ELSE i.to_user_id END
      WHERE (i.to_user_id=$1 OR i.from_user_id=$1) AND i.status='pending' ORDER BY i.id DESC LIMIT 100`, [me]);
    res.json({ invites: r.rows });
  } catch { fail(res); }
});

router.post("/contacts/invites", auth, inviteLimited, async (req, res): Promise<void> => {
  try {
    await ensureTables();
    const me = uid(req);
    const target = await userIdByUsername(str(req.body?.username, 80));
    if (!target) { res.status(404).json({ error: "Citizen not found" }); return; }
    if (target === me) { res.status(400).json({ error: "Cannot invite yourself" }); return; }
    const already = await pool.query("SELECT 1 FROM contacts WHERE owner_id=$1 AND contact_user_id=$2", [me, target]);
    if (already.rows[0]) { res.status(409).json({ error: "Already a contact" }); return; }
    // The other side already invited me: inviting back is accepting.
    const reverse = await pool.query("SELECT id FROM contact_invites WHERE from_user_id=$1 AND to_user_id=$2 AND status='pending'", [target, me]);
    if (reverse.rows[0]) { await acceptInvite(reverse.rows[0].id, me); res.json({ ok: true, accepted: true }); return; }
    await pool.query("INSERT INTO contact_invites (from_user_id, to_user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [me, target]);
    res.status(201).json({ ok: true });
  } catch { fail(res); }
});

async function acceptInvite(inviteId: number, me: number): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inv = await client.query(
      `UPDATE contact_invites SET status='accepted', responded_at=now()
       WHERE id=$1 AND to_user_id=$2 AND status='pending' RETURNING from_user_id, to_user_id`, [inviteId, me]);
    if (!inv.rows[0]) { await client.query("ROLLBACK"); return false; }
    const { from_user_id: a, to_user_id: b } = inv.rows[0] as { from_user_id: number; to_user_id: number };
    // Each side gets its own private row, named after the other's account.
    for (const [owner, other] of [[a, b], [b, a]] as const) {
      await client.query(`INSERT INTO contacts (owner_id, contact_user_id, name, source)
        SELECT $1, u.id, u.username, 'invite' FROM users u WHERE u.id=$2
        ON CONFLICT (owner_id, contact_user_id) WHERE contact_user_id IS NOT NULL DO NOTHING`, [owner, other]);
    }
    await client.query("COMMIT");
    return true;
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; }
  finally { client.release(); }
}

router.post("/contacts/invites/:id/accept", auth, inviteLimited, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Bad id" }); return; }
  try {
    await ensureTables();
    if (!(await acceptInvite(id, uid(req)))) { res.status(404).json({ error: "Invite not found" }); return; }
    res.json({ ok: true });
  } catch { fail(res); }
});

// Reject (invitee) or cancel (inviter): nothing is added.
router.post("/contacts/invites/:id/reject", auth, inviteLimited, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Bad id" }); return; }
  try {
    await ensureTables();
    const r = await pool.query(`UPDATE contact_invites SET status='rejected', responded_at=now()
      WHERE id=$1 AND status='pending' AND (to_user_id=$2 OR from_user_id=$2) RETURNING id`, [id, uid(req)]);
    if (!r.rows[0]) { res.status(404).json({ error: "Invite not found" }); return; }
    res.json({ ok: true });
  } catch { fail(res); }
});

export default router;
