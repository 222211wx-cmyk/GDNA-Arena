import { Router, type IRouter } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

const router: IRouter = Router();

/** The site certifications shown to an admin once they re-enter their own password. */
export const CERTIFICATIONS = ["GDPR", "SSL/TLS 1.3", "ISO 27001", "AI moderation", "180+ countries", "CCPA", "OpenAI", "W3C"];

const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILS = 5;
const fails = new Map<number, { count: number; first: number }>();

function blocked(userId: number): boolean {
  const entry = fails.get(userId);
  if (!entry) return false;
  if (Date.now() - entry.first > WINDOW_MS) { fails.delete(userId); return false; }
  return entry.count >= MAX_FAILS;
}

// POST /admin/certifications/unlock — admin only; verifies the admin's own password.
router.post("/admin/certifications/unlock", async (req, res): Promise<void> => {
  res.setHeader("Cache-Control", "private, no-store");
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Login required" }); return; }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.isAdmin !== true) { res.status(403).json({ error: "Admin only" }); return; }
  if (blocked(userId)) { res.status(429).json({ error: "Too many attempts. Try again in 10 minutes.", code: "too_many_attempts" }); return; }
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  let ok = false;
  try { ok = password.length > 0 && await bcrypt.compare(password, user.passwordHash); } catch { /* fail closed */ }
  if (!ok) {
    const now = Date.now();
    const entry = fails.get(userId);
    fails.set(userId, entry && now - entry.first <= WINDOW_MS ? { count: entry.count + 1, first: entry.first } : { count: 1, first: now });
    res.status(401).json({ error: "Wrong password", code: "wrong_password" });
    return;
  }
  fails.delete(userId);
  res.json({ certifications: CERTIFICATIONS });
});

export default router;
