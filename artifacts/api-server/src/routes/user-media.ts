import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { citizenFieldVisible } from "../lib/citizen-policy";

const router: IRouter = Router();

// Photos for every screen that only knows usernames (chats, posts, stories, member lists).
// Same privacy rules as the profile page: visibility, per-field choices, friendship and blocks.
router.get("/user-media", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const names = [...new Set(String(req.query.names ?? "").split(",").map(n => n.trim().toLowerCase()).filter(Boolean))];
  if (names.length > 100) { res.status(400).json({ error: "Ask for at most 100 users" }); return; }
  const viewer = req.session?.userId ?? 0;
  const { rows } = names.length ? await pool.query(`SELECT u.id, lower(u.username) AS name, p.avatar_url, p.cover_url, p.visibility, p.field_visibility,
      EXISTS(SELECT 1 FROM user_follows WHERE follower_id=$2 AND following_id=u.id)
        AND EXISTS(SELECT 1 FROM user_follows WHERE follower_id=u.id AND following_id=$2) AS friend,
      EXISTS(SELECT 1 FROM citizen_blocks WHERE (blocker_id=$2 AND blocked_id=u.id) OR (blocker_id=u.id AND blocked_id=$2)) AS blocked
    FROM users u JOIN citizen_profiles p ON p.user_id=u.id
    WHERE lower(u.username) = ANY($1::text[]) AND u.password_hash <> 'DELETED'`, [names, viewer]) : { rows: [] };
  const users: Record<string, { avatarUrl: string | null; coverUrl: string | null }> = {};
  for (const row of rows) {
    const visible = (field: "avatarUrl" | "coverUrl") => citizenFieldVisible(row.visibility ?? "everyone",
      row.field_visibility?.[field], row.id === viewer, row.friend, row.blocked);
    users[row.name] = {
      avatarUrl: visible("avatarUrl") ? row.avatar_url : null,
      coverUrl: visible("coverUrl") ? row.cover_url : null,
    };
  }
  res.json({ users });
});

export default router;
