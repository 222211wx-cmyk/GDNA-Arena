/** Public items other surfaces (Arena-Clips) may show as suggestions: member posts and upcoming events. */
import { Router, type IRouter } from "express";
import { pool as nullablePool } from "@workspace/db";

const pool = nullablePool!;
const router: IRouter = Router();

router.get("/discover", async (_req, res, next) => {
  try {
    // profile_privacy is created on first use; without it nobody has restricted their posts yet.
    const privacy = (await pool.query(`SELECT to_regclass('profile_privacy') AS t`)).rows[0]?.t;
    const posts = await pool.query(
      `SELECT p.id, p.username, p.content, p.image_url AS "mediaUrl", p.media_type AS "mediaType", p.domain, p.likes, p.created_at AS "createdAt"
         FROM pulse_posts p
         JOIN users u ON u.id = p.user_id AND u.password_hash <> 'DELETED'
         ${privacy ? "LEFT JOIN profile_privacy v ON v.user_id = p.user_id" : ""}
        WHERE p.is_visible AND p.created_at > NOW() - interval '90 days'
          ${privacy ? "AND COALESCE(v.posts, 'public') = 'public'" : ""}
        ORDER BY p.created_at DESC LIMIT 40`);
    const events = await pool.query(
      `SELECT id, title, domain, location, event_date AS "eventDate", impact_score AS "impact"
         FROM pulse_events
        WHERE event_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND left(event_date, 10) >= to_char(NOW(), 'YYYY-MM-DD')
        ORDER BY event_date LIMIT 20`);
    res.setHeader("Cache-Control", "public, max-age=60");
    res.json({ posts: posts.rows, events: events.rows });
  } catch (e) { next(e); }
});

export default router;
