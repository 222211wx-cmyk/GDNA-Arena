import { SOCIAL_MEDIA_URL } from "./social-media";
import { Router, type IRouter } from "express";
import { eq, desc, sql, and, gt, inArray } from "drizzle-orm";
import { db, pool as _pool, platformStories, storyLikes, storyViews, usersTable, transactionsTable } from "@workspace/db";
import { moderateText, hasBlockedKeyword, isDomainAllowed } from "../lib/moderate";

const router: IRouter = Router();
const pool = _pool!;

// ── GET /stories/feed ─────────────────────────────────────────────────────────
router.get("/stories/feed", async (req, res): Promise<void> => {
  const domain = typeof req.query.domain === "string" ? req.query.domain : undefined;
  const now    = new Date();

  const rows = domain && domain !== "all"
    ? await db.select().from(platformStories)
        .where(and(eq(platformStories.isVisible, true), eq(platformStories.domain, domain), gt(platformStories.expiresAt, now)))
        .orderBy(desc(platformStories.createdAt)).limit(40)
    : await db.select().from(platformStories)
        .where(and(eq(platformStories.isVisible, true), gt(platformStories.expiresAt, now)))
        .orderBy(desc(platformStories.createdAt)).limit(40);

  // View counts for everyone; viewer names only for the story's owner.
  const ids = rows.map(r => r.id);
  const me = req.session?.userId
    ? (await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1))[0]?.username
    : undefined;
  const views = ids.length ? await db.select().from(storyViews).where(inArray(storyViews.storyId, ids)).orderBy(desc(storyViews.createdAt)) : [];
  res.json({
    stories: rows.map(r => {
      const v = views.filter(x => x.storyId === r.id);
      return { ...r, viewCount: v.length, viewers: me && me === r.username ? v.map(x => x.viewerName) : undefined };
    }),
  });
});

// ── POST /stories ─────────────────────────────────────────────────────────────
router.post("/stories", async (req, res): Promise<void> => {
  const userId = req.session?.userId ?? null;
  const { content, audioUrl, imageUrl, type = "text", domain = "general" } = req.body as {
    content: string; audioUrl?: string; imageUrl?: string; type?: string; domain?: string;
  };

  if (!content?.trim() || content.length > 400) {
    res.status(400).json({ error: "Content required (max 400 chars)" }); return;
  }

  if (imageUrl !== undefined && (typeof imageUrl !== "string" || !(SOCIAL_MEDIA_URL.test(imageUrl) || /^https:\/\/[^\s]{1,1990}$/.test(imageUrl)))) {
    res.status(400).json({ error: "Invalid image" }); return;
  }

  // Anti-trivial filter
  if (hasBlockedKeyword(content)) {
    res.status(400).json({ error: "Prohibited content detected." }); return;
  }
  const mod = await moderateText(content);
  if (!mod.ok) { res.status(400).json({ error: `Blocked: ${mod.reason}` }); return; }

  let username = "Anonymous";
  let coinsEarned = 0;
  if (userId) {
    const [u] = await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (u) username = u.username;
    await db.update(usersTable).set({ balance: sql`${usersTable.balance} + 10` }).where(eq(usersTable.id, userId));
    await db.insert(transactionsTable).values({ userId, amount: 10, type: "story", description: "Story post — +10 Coins" });
    coinsEarned = 10;
  }

  const expiresAt = new Date(Date.now() + 48 * 3600 * 1000);
  const [story] = await db.insert(platformStories)
    .values({ userId, username, content: content.trim(), audioUrl, imageUrl, type, domain, expiresAt })
    .returning();

  res.status(201).json({ story, coinsEarned });
});

// ── POST /stories/:id/like ─────────────────────────────────────────────────────
router.post("/stories/:id/like", async (req, res): Promise<void> => {
  const storyId = parseInt(req.params.id);
  if (isNaN(storyId)) { res.status(400).json({ error: "Invalid ID" }); return; }

  const voterIp = (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim()
    ?? req.socket.remoteAddress ?? "unknown";

  const [existing] = await db.select().from(storyLikes)
    .where(and(eq(storyLikes.storyId, storyId), eq(storyLikes.voterIp, voterIp))).limit(1);
  if (existing) { res.json({ alreadyLiked: true }); return; }

  await db.insert(storyLikes).values({ storyId, voterIp });
  const [updated] = await db.update(platformStories)
    .set({ likes: sql`${platformStories.likes} + 1` })
    .where(eq(platformStories.id, storyId))
    .returning({ likes: platformStories.likes });

  res.json({ likes: updated?.likes ?? 0 });
});

// ── POST /stories/:id/view (one view per logged-in user) ──────────────────────
router.post("/stories/:id/view", async (req, res): Promise<void> => {
  const storyId = parseInt(req.params.id);
  const userId = req.session?.userId;
  if (isNaN(storyId) || !userId) { res.status(400).json({ error: "Invalid" }); return; }
  const [u] = await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const [st] = await db.select({ username: platformStories.username }).from(platformStories)
    .where(and(eq(platformStories.id, storyId), gt(platformStories.expiresAt, new Date()))).limit(1);
  if (!u || !st) { res.status(404).json({ error: "Not found" }); return; }
  if (u.username !== st.username) {
    await db.insert(storyViews).values({ storyId, viewerName: u.username }).onConflictDoNothing();
  }
  const [c] = await db.select({ n: sql<number>`count(*)::int` }).from(storyViews).where(eq(storyViews.storyId, storyId));
  res.json({ viewCount: c?.n ?? 0 });
});

// ── GET /stories/circle: people I exchanged messages or calls with, most recent first ──
router.get("/stories/circle", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.json({ contacts: [] }); return; }
  const { rows } = await pool.query<{ username: string; last_at: Date }>(
    `SELECT username, MAX(at) AS last_at FROM (
       SELECT m2.username AS username, MAX(msg.created_at) AS at
         FROM dm_room_members m1
         JOIN dm_rooms r ON r.id = m1.room_id AND r.type = 'direct'
         JOIN dm_room_members m2 ON m2.room_id = m1.room_id AND m2.user_id <> m1.user_id
         JOIN dm_messages msg ON msg.room_id = m1.room_id
        WHERE m1.user_id = $1 GROUP BY m2.username
       UNION ALL
       SELECT CASE WHEN caller_id = $1 THEN callee_username ELSE caller_username END, MAX(started_at)
         FROM call_history WHERE caller_id = $1 OR callee_id = $1 GROUP BY 1
     ) x WHERE username <> '' GROUP BY username ORDER BY last_at DESC LIMIT 40`, [userId]);
  res.json({ contacts: rows.map((r: { username: string; last_at: Date }) => ({ username: r.username, lastAt: r.last_at })) });
});

// ── Search trace: what the user searched in the Actus search box (part of the similarity signal) ──
router.post("/stories/trace", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  const term = typeof req.body?.term === "string" ? req.body.term.trim().toLowerCase().slice(0, 60) : "";
  if (!userId || term.length < 2) { res.status(400).json({ error: "Invalid" }); return; }
  await pool.query(`INSERT INTO search_trace (user_id, term) VALUES ($1, $2)`, [userId, term]);
  await pool.query(`DELETE FROM search_trace WHERE user_id = $1 AND id NOT IN (SELECT id FROM search_trace WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100)`, [userId]);
  res.json({ ok: true });
});

router.get("/stories/trace", async (req, res): Promise<void> => {
  const userId = req.session?.userId;
  if (!userId) { res.json({ terms: [] }); return; }
  const { rows } = await pool.query(`SELECT term FROM search_trace WHERE user_id = $1 GROUP BY term ORDER BY MAX(created_at) DESC LIMIT 30`, [userId]);
  res.json({ terms: rows.map((r: { term: string }) => r.term) });
});

// ── GET /stories/stats ────────────────────────────────────────────────────────
router.get("/stories/stats", async (_req, res): Promise<void> => {
  const now  = new Date();
  const [live] = await db.select({ cnt: sql<number>`count(*)::int` }).from(platformStories)
    .where(and(eq(platformStories.isVisible, true), gt(platformStories.expiresAt, now)));
  res.json({ activeStories: live?.cnt ?? 0 });
});

export default router;
