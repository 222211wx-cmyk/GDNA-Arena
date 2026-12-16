import { Router, type IRouter } from "express";
import multer from "multer";
import { tmpdir } from "node:os";
import { createReadStream } from "node:fs";
import { open, readFile, rm, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { r2Config, r2Client } from "../lib/r2-storage";
import { citizenImageType } from "../lib/citizen-policy";
import { validateCitizenImage } from "../lib/citizen-image";

// Photos attached to Actus posts and stories. Stored in R2 (not local disk, which Railway wipes on deploy).
const router: IRouter = Router();
// No size cap and no upload quota. Files go to a temp file on disk (not RAM) and are streamed to R2.
const upload = multer({ storage: multer.diskStorage({ destination: tmpdir() }), limits: { files: 1, fields: 0 } });
export const SOCIAL_MEDIA_URL = /^\/api\/social\/v2\/media\/\d+\/[a-f0-9-]{36}(\.mp4|\.mov|\.webm)?$/;

// Video containers sniffed from magic bytes (the client MIME type is not trusted).
function videoType(b: Buffer): { type: string; ext: string } | null {
  if (b.length > 12 && b.toString("latin1", 4, 8) === "ftyp") {
    const brand = b.toString("latin1", 8, 12);
    return brand.startsWith("qt") ? { type: "video/quicktime", ext: ".mov" } : { type: "video/mp4", ext: ".mp4" };
  }
  if (b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { type: "video/webm", ext: ".webm" };
  return null;
}
const EXT_TYPE: Record<string, string> = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm" };

router.post("/social/v2/media", (req, res, next) => {
  if (!req.session?.userId) { res.status(401).json({ error: "Login required" }); return; }
  next();
}, (req, res, next) => {
  upload.single("image")(req, res, error => {
    if (error) { res.status(400).json({ error: "Upload one file" }); return; }
    next();
  });
}, async (req, res) => {
  const file = req.file;
  const cleanup = () => { if (file) void rm(file.path, { force: true }); };
  try {
    if (!file) { res.status(400).json({ error: "JPEG, PNG or WebP image, or MP4/MOV/WebM video required" }); return; }
    const fh = await open(file.path, "r");
    const head = Buffer.alloc(16);
    const { bytesRead } = await fh.read(head, 0, 16, 0);
    await fh.close();
    const video = videoType(head.subarray(0, bytesRead));
    let type: string | null = video?.type ?? null;
    if (!video) {
      const buf = await readFile(file.path);
      type = citizenImageType(buf);
      if (type && buf.length <= 5 * 1024 * 1024) {
        try { if (!await validateCitizenImage(buf)) { res.status(400).json({ error: "Image cannot be decoded" }); return; } }
        catch { res.status(503).json({ error: "Image validation unavailable" }); return; }
      }
    }
    if (!type) { res.status(400).json({ error: "JPEG, PNG or WebP image, or MP4/MOV/WebM video required" }); return; }
    const config = r2Config();
    if (!config) { res.status(503).json({ error: "Image storage is not configured" }); return; }
    const id = req.session.userId!;
    const token = randomUUID();
    try {
      const { size } = await stat(file.path);
      await r2Client().send(new PutObjectCommand({ Bucket: config.bucket, Key: `social-media/${id}/${token}`, Body: createReadStream(file.path), ContentLength: size, ContentType: type }));
    } catch { res.status(503).json({ error: "Image storage unavailable" }); return; }
    res.status(201).json({ url: `/api/social/v2/media/${id}/${token}${video?.ext ?? ""}` });
  } finally { cleanup(); }
});

router.get("/social/v2/media/:id/:token", async (req, res) => {
  const { id } = req.params;
  const ext = /\.(mp4|mov|webm)$/.exec(req.params.token)?.[0] ?? "";
  const token = ext ? req.params.token.slice(0, -ext.length) : req.params.token;
  if (!/^\d+$/.test(id) || !/^[a-f0-9-]{36}$/.test(token)) { res.status(404).end(); return; }
  const config = r2Config();
  if (!config) { res.status(503).end(); return; }
  try {
    // Forward the Range header to R2 and stream, instead of downloading the whole file for every request.
    const range = ext && /^bytes=(\d*)-(\d*)$/.test(req.headers.range ?? "") ? req.headers.range : undefined;
    const object = await r2Client().send(new GetObjectCommand({ Bucket: config.bucket, Key: `social-media/${id}/${token}`, Range: range }));
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.type((ext && EXT_TYPE[ext]) || object.ContentType || "application/octet-stream");
    if (ext) res.setHeader("Accept-Ranges", "bytes");
    if (range && object.ContentRange) { res.status(206).setHeader("Content-Range", object.ContentRange); }
    if (object.ContentLength != null) res.setHeader("Content-Length", String(object.ContentLength));
    const body = object.Body as unknown as NodeJS.ReadableStream;
    body.on("error", () => res.destroy());
    res.on("close", () => (body as { destroy?: () => void }).destroy?.());
    body.pipe(res);
  } catch (err) {
    const code = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (code === 416) { res.status(416).end(); return; }
    res.status(404).end();
  }
});

export default router;
