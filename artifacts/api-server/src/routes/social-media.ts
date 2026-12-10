import { Router, type IRouter } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { r2Config, r2Client } from "../lib/r2-storage";
import { citizenImageType } from "../lib/citizen-policy";
import { validateCitizenImage } from "../lib/citizen-image";

// Photos attached to Actus posts and stories. Stored in R2 (not local disk, which Railway wipes on deploy).
const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } });
const limiter = rateLimit({
  windowMs: 10 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false,
  keyGenerator: req => `social-media:${req.session?.userId ?? "anon"}`,
  message: { error: "Too many uploads — try again in a few minutes" },
});
export const SOCIAL_MEDIA_URL = /^\/api\/social\/v2\/media\/\d+\/[a-f0-9-]{36}$/;

router.post("/social/v2/media", (req, res, next) => {
  if (!req.session?.userId) { res.status(401).json({ error: "Login required" }); return; }
  next();
}, limiter, (req, res, next) => {
  upload.single("image")(req, res, error => {
    if (error) {
      const tooLarge = (error as { code?: string }).code === "LIMIT_FILE_SIZE";
      res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? "Image too large (max 5 MB)" : "Upload one image" }); return;
    }
    next();
  });
}, async (req, res) => {
  const file = req.file;
  const type = file ? citizenImageType(file.buffer) : null;
  if (!file || !type) { res.status(400).json({ error: "JPEG, PNG or WebP image required" }); return; }
  try {
    if (!await validateCitizenImage(file.buffer)) { res.status(400).json({ error: "Image cannot be decoded" }); return; }
  } catch { res.status(503).json({ error: "Image validation unavailable" }); return; }
  const config = r2Config();
  if (!config) { res.status(503).json({ error: "Image storage is not configured" }); return; }
  const id = req.session.userId!;
  const token = randomUUID();
  try {
    await r2Client().send(new PutObjectCommand({ Bucket: config.bucket, Key: `social-media/${id}/${token}`, Body: file.buffer, ContentType: type }));
  } catch { res.status(503).json({ error: "Image storage unavailable" }); return; }
  res.status(201).json({ url: `/api/social/v2/media/${id}/${token}` });
});

router.get("/social/v2/media/:id/:token", async (req, res) => {
  const { id, token } = req.params;
  if (!/^\d+$/.test(id) || !/^[a-f0-9-]{36}$/.test(token)) { res.status(404).end(); return; }
  const config = r2Config();
  if (!config) { res.status(503).end(); return; }
  try {
    const object = await r2Client().send(new GetObjectCommand({ Bucket: config.bucket, Key: `social-media/${id}/${token}` }));
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.type(object.ContentType ?? "application/octet-stream");
    res.send(Buffer.from(await object.Body!.transformToByteArray()));
  } catch { res.status(404).end(); }
});

export default router;
