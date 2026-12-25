import { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import { createHash } from "node:crypto";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pool } from "@workspace/db";
import { issuePermit, renewPermit } from "../lib/titan-permit.js";
import { titanSource } from "../lib/titan-source.js";
import { publishClip } from "../lib/clip-publish.js";
import { ClipUploadError } from "../lib/clip-upload-protocol.js";
import { validateClipDisplayTitle } from "../lib/clip-title.js";
import { checkContent } from "../lib/check-content.js";
import { moderateText } from "../lib/moderate.js";
import { clipFile } from "../lib/clip-storage.js";
import { r2Config, r2Reference } from "../lib/r2-storage.js";
import { fsReference, fsRoot } from "../lib/fs-storage.js";
import { MAX_UPLOAD_BYTES } from "../lib/upload-policy.js";
import { logger } from "../lib/logger.js";

const router: IRouter = Router();
// Each request copies up to 1 GB, so only a few may run at once.
const MAX_COPIES = 2;
const busyUsers = new Set<number>();

/** Copies the TITAN object into our own storage and returns its size. */
async function copy(url: string, reference: string, contentType: string): Promise<number> {
  const signal = AbortSignal.timeout(10 * 60_000);
  const response = await fetch(url, { redirect: "error", signal });
  if (!response.ok || !response.body) throw new ClipUploadError(400, "TITAN file is not available");
  const tooLarge = () => new ClipUploadError(413, "File too large: maximum 1 GB (1000 MB)");
  if (Number(response.headers.get("content-length")) > MAX_UPLOAD_BYTES) {
    await response.body.cancel();
    throw tooLarge();
  }
  let size = 0;
  const limit = new Transform({
    transform(chunk, _encoding, done) {
      size += chunk.length;
      done(size > MAX_UPLOAD_BYTES ? tooLarge() : null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body as any), limit,
    clipFile(reference).createWriteStream({ resumable: false, metadata: { contentType } }), { signal });
  return size;
}

/** Publishing is for registered accounts: no anonymous, guest or deleted ones. */
async function requireRegistered(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.session?.userId;
    const found = userId ? await pool.query("SELECT password_hash FROM users WHERE id=$1", [userId]) : null;
    const hash: unknown = found?.rows[0]?.password_hash;
    if (typeof hash !== "string" || hash === "!guest" || hash === "DELETED") {
      res.status(401).json({ error: "Login required" }); return;
    }
    next();
  } catch (error) { next(error); }
}

router.post("/clips/upload-permit", requireRegistered, (req, res) => {
  const secret = process.env.TITAN_PERMIT_SECRET;
  if (!secret) { res.status(503).json({ error: "TITAN publishing is not configured" }); return; }
  if (!req.is("application/json")) { res.status(415).json({ error: "JSON required" }); return; }
  res.setHeader("Cache-Control", "no-store");
  const sub = String(req.session!.userId);
  if (typeof req.body?.renew === "string") {
    const permit = renewPermit(secret, req.body.renew, sub);
    if (permit) res.json({ permit });
    else res.status(403).json({ error: "Permit cannot be renewed" });
    return;
  }
  const size = req.body?.size;
  if (!Number.isSafeInteger(size) || size <= 0) { res.status(400).json({ error: "File size required" }); return; }
  if (size > MAX_UPLOAD_BYTES) { res.status(413).json({ error: "File too large: maximum 1 GB (1000 MB)" }); return; }
  if (!/\.(mp4|m4v|mov|webm)$/i.test(String(req.body?.name ?? ""))) { res.status(415).json({ error: "Video files only" }); return; }
  res.json({ permit: issuePermit(secret, sub, size) });
});

// The publisher is always the session user; nothing in the body can name one.
// "/upload/titan" is kept for pages loaded before this change.
router.post(["/clips/publish-from-titan", "/upload/titan"], requireRegistered, async (req, res) => {
  const userId = req.session!.userId!;
  const publicBase = process.env.TITAN_PUBLIC_URL?.trim();
  if (!publicBase) { res.status(503).json({ error: "TITAN publishing is not configured" }); return; }
  // A cross-origin page cannot send JSON with our cookie without passing CORS.
  if (!req.is("application/json")) { res.status(415).json({ error: "JSON required" }); return; }
  const source = titanSource(req.body?.url, publicBase);
  if (!source) { res.status(400).json({ error: "Not a TITAN video link" }); return; }
  const optional = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) || null : null;
  const description = optional(req.body?.description, 500);
  const music = optional(req.body?.music, 80);
  const commentsOpen = req.body?.commentsOpen !== false;
  // Retries are matched on the link below: it is fixed per TITAN upload, while
  // a client-chosen uploadId could be changed to publish the same file twice.
  const uploadId = optional(req.body?.uploadId, 100);
  if (busyUsers.has(userId) || busyUsers.size >= MAX_COPIES) {
    res.status(429).json({ error: "Publication busy, retry shortly" }); return;
  }
  busyUsers.add(userId);
  try {
    const title = validateClipDisplayTitle(req.body?.title) ?? "";
    for (const value of [title, description, music]) {
      if (!value) continue;
      const text = await moderateText(value, { allowTrivial: true });
      if (!text.ok) { res.json({ status: "refusé", reason: text.reason }); return; }
    }

    const key = `clips/original/${userId}/titan-${createHash("sha256").update(source.url).digest("hex").slice(0, 32)}.${source.ext}`;
    const reference = r2Config() || !fsRoot() ? r2Reference(key) : fsReference(key);
    const client = await pool.connect();
    try {
      await client.query("SELECT pg_advisory_lock(hashtextextended($1,0))", [reference]);
      // The same TITAN file published twice (reload, retry) stays one clip.
      const existing = await client.query(
        "SELECT id,code,title FROM clips WHERE user_id=$1 AND upload_object_name=$2", [userId, reference]);
      if (existing.rows[0]) { res.json({ status: "accepté", ...existing.rows[0] }); return; }
      let published = false;
      try {
        const size = await copy(source.url, reference, source.contentType);
        const clip = await publishClip({
          userId, filename: reference, title: source.filename, displayTitle: title,
          contentType: source.contentType, size, sha256: "", originalReady: true, deferThumbnail: true,
        }, client, async (_tx, row) => {
          const verdict = checkContent({ title, durationSec: Number(row.duration_sec), mediaType: row.media_type });
          if (verdict.status === "refusé") throw new ClipUploadError(422, verdict.reason);
          await _tx.query("UPDATE clips SET description=$2, music=$3, comments_open=$4 WHERE id=$1",
            [row.id, description, music, commentsOpen]);
        });
        published = true;
        res.json({ status: "accepté", id: clip.id, code: clip.code, title: clip.title });
      } finally {
        if (!published) {
          // Keep the object if a row references it (ambiguous COMMIT).
          const kept = await client.query("SELECT 1 FROM clips WHERE upload_object_name=$1", [reference]);
          if (!kept.rows[0]) await clipFile(reference).delete({ ignoreNotFound: true }).catch(() => {});
        }
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtextextended($1,0))", [reference]).catch(() => {});
      client.release();
    }
  } catch (error) {
    if (error instanceof ClipUploadError && error.status === 422) {
      res.json({ status: "refusé", reason: error.message });
    } else if (error instanceof ClipUploadError) {
      res.status(error.status).json({ error: error.message });
    } else {
      logger.error({ err: error, uploadId }, "[titan] publish failed");
      res.status(500).json({ error: "تعذر النشر، عاود المحاولة | Publication impossible, réessayez" });
    }
  } finally {
    busyUsers.delete(userId);
  }
});

export default router;
