import { Router, type IRouter } from "express";
import path from "path";
import fs from "fs";
import { pool as _pool } from "@workspace/db";
import { deleteChatObject } from "../lib/chatStorage";

// Per-account conversation tools: delete-for-me, archive, recording (saved copy), pins.
// Every write is scoped to session.userId and requires room membership.
const router: IRouter = Router();
const pool = _pool!;

async function member(roomId: number, userId: number): Promise<boolean> {
  const r = await pool.query("SELECT 1 FROM dm_room_members WHERE room_id=$1 AND user_id=$2", [roomId, userId]);
  return r.rows.length > 0;
}
async function messageInRoom(roomId: number, msgId: number): Promise<boolean> {
  const r = await pool.query("SELECT 1 FROM dm_messages WHERE id=$1 AND room_id=$2", [msgId, roomId]);
  return r.rows.length > 0;
}

router.use("/messages/rooms/:roomId", async (req, res, next): Promise<void> => {
  // Only guard the tool paths below; other routes keep their own checks.
  if (!/^\/(archive|recording|pins|wipe|messages\/\d+\/(hide|pin))$/.test(req.path)) { next(); return; }
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  const roomId = Number(req.params.roomId);
  if (!Number.isSafeInteger(roomId) || roomId < 1) { res.status(400).json({ error: "Invalid room ID" }); return; }
  if (!(await member(roomId, userId))) { res.status(403).json({ error: "Access denied — not a member of this room" }); return; }
  next();
});

// All my room flags in one call: { archived: number[], recorded: number[] }
router.get("/messages/room-state", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  const { rows } = await pool.query(
    "SELECT room_id, archived, recorded FROM dm_room_user_state WHERE user_id=$1 AND (archived OR recorded)", [userId]);
  res.json({
    archived: rows.filter(r => r.archived).map(r => r.room_id),
    recorded: rows.filter(r => r.recorded).map(r => r.room_id),
  });
});

function flagRoute(path: string, column: "archived" | "recorded") {
  for (const [method, value] of [["put", true], ["delete", false]] as const) {
    router[method](`/messages/rooms/:roomId/${path}`, async (req, res): Promise<void> => {
      const userId = req.session!.userId!;
      const roomId = Number(req.params.roomId);
      await pool.query(
        `INSERT INTO dm_room_user_state (user_id, room_id, ${column}) VALUES ($1,$2,$3)
         ON CONFLICT (user_id, room_id) DO UPDATE SET ${column}=EXCLUDED.${column}, updated_at=now()`,
        [userId, roomId, value]);
      res.json({ [column]: value });
    });
  }
}
flagRoute("archive", "archived");
flagRoute("recording", "recorded");

// Delete for me: hides the message from this account only.
router.post("/messages/rooms/:roomId/messages/:msgId/hide", async (req, res): Promise<void> => {
  const userId = req.session!.userId!;
  const roomId = Number(req.params.roomId), msgId = Number(req.params.msgId);
  if (!(await messageInRoom(roomId, msgId))) { res.status(404).json({ error: "Message not found" }); return; }
  await pool.query(
    "INSERT INTO dm_message_hidden (user_id, message_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [userId, msgId]);
  res.json({ hidden: true });
});

// Pins are shared by the room's members.
router.get("/messages/rooms/:roomId/pins", async (req, res): Promise<void> => {
  const roomId = Number(req.params.roomId);
  const { rows } = await pool.query(
    "SELECT p.message_id AS \"messageId\" FROM dm_message_pins p WHERE p.room_id=$1 ORDER BY p.created_at DESC LIMIT 50", [roomId]);
  res.json({ pins: rows.map(r => r.messageId) });
});
router.put("/messages/rooms/:roomId/messages/:msgId/pin", async (req, res): Promise<void> => {
  const userId = req.session!.userId!;
  const roomId = Number(req.params.roomId), msgId = Number(req.params.msgId);
  if (!(await messageInRoom(roomId, msgId))) { res.status(404).json({ error: "Message not found" }); return; }
  await pool.query(
    "INSERT INTO dm_message_pins (room_id, message_id, pinned_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [roomId, msgId, userId]);
  res.json({ pinned: true });
});
router.delete("/messages/rooms/:roomId/messages/:msgId/pin", async (req, res): Promise<void> => {
  await pool.query("DELETE FROM dm_message_pins WHERE room_id=$1 AND message_id=$2",
    [Number(req.params.roomId), Number(req.params.msgId)]);
  res.json({ pinned: false });
});

// Wipe a whole discussion for everyone. 1-1: either member. Group: its creator (admin) only.
// Removes messages, reactions, pins, hidden/archive/recording flags, attachments and the 1-1 call log.
router.post("/messages/rooms/:roomId/wipe", async (req, res): Promise<void> => {
  const userId = req.session!.userId!;
  const roomId = Number(req.params.roomId);
  if (req.body?.scope !== "all") { res.status(400).json({ error: "scope must be 'all'" }); return; }
  const client = await pool.connect();
  const files: string[] = [];
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ type: string; created_by: number | null }>(
      "SELECT type, created_by FROM dm_rooms WHERE id=$1 FOR UPDATE", [roomId]);
    const room = rows[0];
    if (!room) { await client.query("ROLLBACK"); res.status(404).json({ error: "Room not found" }); return; }
    if (room.type !== "direct" && room.created_by !== userId) {
      await client.query("ROLLBACK");
      res.status(403).json({ error: "Only the group admin can delete a group for everyone" }); return;
    }
    if (room.type === "direct") {
      await client.query(
        `DELETE FROM call_history WHERE caller_id IN (SELECT user_id FROM dm_room_members WHERE room_id=$1)
           AND callee_id IN (SELECT user_id FROM dm_room_members WHERE room_id=$1)`, [roomId]);
    }
    const urls = await client.query<{ u: string | null }>(
      `SELECT unnest(ARRAY[file_url, audio_url, video_url]) AS u FROM dm_messages WHERE room_id=$1`, [roomId]);
    for (const { u } of urls.rows) if (u && /^\/api\/messages\/files\/[A-Za-z0-9._-]+$/.test(u)) files.push(u);
    const ids = "SELECT id FROM dm_messages WHERE room_id=$1";
    await client.query(`DELETE FROM dm_message_reactions WHERE message_id IN (${ids})`, [roomId]);
    await client.query(`DELETE FROM dm_message_hidden WHERE message_id IN (${ids})`, [roomId]);
    await client.query("DELETE FROM dm_message_pins WHERE room_id=$1", [roomId]);
    await client.query("DELETE FROM dm_room_user_state WHERE room_id=$1", [roomId]);
    await client.query("DELETE FROM dm_messages WHERE room_id=$1", [roomId]);
    // Abuse reports are kept: a DB trigger archives them before the room row goes.
    await client.query("DELETE FROM dm_rooms WHERE id=$1", [roomId]);
    await client.query("DELETE FROM dm_room_members WHERE room_id=$1", [roomId]);
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* finished */ }
    throw error;
  } finally { client.release(); }
  const legacyDir = path.join(process.cwd(), "uploads", "chat");
  for (const url of new Set(files)) {
    const name = url.slice(url.lastIndexOf("/") + 1);
    try {
      await deleteChatObject(name);
      const p = path.join(legacyDir, name);
      if (p.startsWith(legacyDir) && fs.existsSync(p)) fs.unlinkSync(p);
    } catch (error) { console.error("Wipe attachment cleanup failed:", error); }
  }
  res.json({ wiped: true });
});

// Whole call journal: for me (hide every call from my log) or for everyone (remove those calls for both sides).
router.delete("/calls/history", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  const mine = "SELECT id FROM call_history WHERE caller_id=$1 OR callee_id=$1";
  if (req.query.scope === "all") {
    await pool.query(`DELETE FROM call_history_hidden WHERE call_id IN (${mine})`, [userId]);
    await pool.query("DELETE FROM call_history WHERE caller_id=$1 OR callee_id=$1", [userId]);
  } else {
    await pool.query(`INSERT INTO call_history_hidden (user_id, call_id) SELECT $1, id FROM (${mine}) c ON CONFLICT DO NOTHING`, [userId]);
  }
  res.json({ cleared: true, scope: req.query.scope === "all" ? "all" : "me" });
});

// Call log: delete one call for me only (hidden) or for everyone (1-1 call row removed).
router.delete("/calls/history/:id", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) { res.status(400).json({ error: "Invalid ID" }); return; }
  const scope = req.query.scope === "all" ? "all" : "me";
  const own = await pool.query("SELECT 1 FROM call_history WHERE id=$1 AND (caller_id=$2 OR callee_id=$2)", [id, userId]);
  if (!own.rows.length) { res.status(404).json({ error: "Call not found" }); return; }
  if (scope === "all") {
    await pool.query("DELETE FROM call_history_hidden WHERE call_id=$1", [id]);
    await pool.query("DELETE FROM call_history WHERE id=$1", [id]);
  } else {
    await pool.query("INSERT INTO call_history_hidden (user_id, call_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [userId, id]);
  }
  res.json({ deleted: true, scope });
});

export default router;
