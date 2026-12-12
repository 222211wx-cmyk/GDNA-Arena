import { Router, type IRouter } from "express";
import { pool as _pool } from "@workspace/db";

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
  if (!/^\/(archive|recording|pins|messages\/\d+\/(hide|pin))$/.test(req.path)) { next(); return; }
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

export default router;
