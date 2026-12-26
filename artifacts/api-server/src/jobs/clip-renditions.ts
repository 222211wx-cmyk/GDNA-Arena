// A second, smaller quality for video clips, so the quality menu has something
// real to switch to. One clip at a time, at low CPU priority.
import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { pool } from "@workspace/db";
import { clipFile, providerSibling } from "../lib/clip-storage.js";
import { logger } from "../lib/logger.js";
import { runClipStorageCleanupBatch } from "./clip-storage-cleanup.js";

export const RENDITION_SHORT_SIDE = 360;
const MAX_SOURCE_BYTES = 1.5 * 1024 ** 3;
const MAX_ATTEMPTS = 3;
const ENCODE_TIMEOUT_MS = 45 * 60_000;
const exec = promisify(execFile);
let timer: NodeJS.Timeout | undefined;

/** Copies of deleted or replaced clips go to the durable storage cleanup queue. */
async function sweepStale(): Promise<void> {
  const { rows } = await pool.query<{ clip_id: number }>(
    `WITH stale AS (
       DELETE FROM clip_renditions r WHERE NOT EXISTS (
         SELECT 1 FROM clips c WHERE c.id=r.clip_id AND c.object_name=r.source_object)
       RETURNING r.clip_id, r.object_name
     )
     INSERT INTO clip_storage_cleanup (object_name, clip_id)
     SELECT object_name, clip_id FROM stale WHERE object_name IS NOT NULL
     ON CONFLICT (object_name) DO UPDATE SET retry_at=NOW()
     RETURNING clip_id`,
  );
  for (const row of rows) await runClipStorageCleanupBatch(row.clip_id);
}

async function shortSide(file: string): Promise<number> {
  const { stdout } = await exec("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe",
    "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", file], { timeout: 60_000 });
  const stream = (JSON.parse(stdout) as { streams?: { width?: number; height?: number }[] }).streams?.[0];
  if (!stream?.width || !stream.height) throw new Error("No video stream");
  return Math.min(stream.width, stream.height);
}

function encode(source: string, destination: string): Promise<void> {
  const side = RENDITION_SHORT_SIDE;
  return new Promise((resolve, reject) => {
    const child = spawn("nice", ["-n", "15", "ffmpeg", "-hide_banner", "-nostdin", "-v", "error",
      "-protocol_whitelist", "file,pipe", "-threads", "1", "-i", source, "-map", "0:v:0", "-map", "0:a?",
      "-vf", `scale=w='if(gt(iw,ih),-2,${side})':h='if(gt(iw,ih),${side},-2)'`,
      "-filter_threads", "1", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28",
      "-maxrate", "600k", "-bufsize", "1200k", "-pix_fmt", "yuv420p", "-threads", "1",
      "-c:a", "aac", "-b:a", "96k", "-map_metadata", "-1", "-movflags", "+faststart", "-y", destination],
    { stdio: ["ignore", "ignore", "pipe"], timeout: ENCODE_TIMEOUT_MS });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-2000); });
    child.once("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${stderr}`)));
  });
}

export async function runClipRenditionBatch(): Promise<number> {
  const client = await pool.connect();
  let locked = false;
  try {
    locked = (await client.query("SELECT pg_try_advisory_lock(19183724,1) AS ok")).rows[0].ok === true;
    if (!locked) return 0;
    await sweepStale();
    const { rows } = await pool.query<{ id: number; object_name: string; size_bytes: string; previous: string | null; attempts: number }>(
      `SELECT c.id, c.object_name, c.size_bytes, r.object_name AS previous, COALESCE(r.attempts,0) AS attempts
       FROM clips c LEFT JOIN clip_renditions r ON r.clip_id=c.id
       WHERE c.content_type LIKE 'video/%' AND c.is_frozen=FALSE AND c.object_name IS NOT NULL
         AND (r.clip_id IS NULL OR (r.state IN ('processing','failed') AND r.attempts < $1 AND r.retry_at <= NOW()))
       ORDER BY (r.clip_id IS NOT NULL), c.id DESC LIMIT 1`, [MAX_ATTEMPTS],
    );
    const clip = rows[0];
    if (!clip) return 0;
    const output = providerSibling(clip.object_name, `rendition_${randomUUID().replaceAll("-", "")}_${RENDITION_SHORT_SIDE}p.mp4`);
    const discard = (name: string) => pool.query(
      `INSERT INTO clip_storage_cleanup (object_name, clip_id) VALUES ($1,$2)
       ON CONFLICT (object_name) DO UPDATE SET retry_at=NOW()`, [name, clip.id]);
    if (clip.previous) await discard(clip.previous);
    // The object name is recorded before anything is written, so a crash leaves no orphan.
    await pool.query(
      `INSERT INTO clip_renditions (clip_id, source_object, object_name, state, attempts, retry_at)
       VALUES ($1,$2,$3,'processing',1,NOW()+INTERVAL '1 hour')
       ON CONFLICT (clip_id) DO UPDATE SET source_object=$2, object_name=$3, state='processing',
         attempts=clip_renditions.attempts+1, retry_at=NOW()+INTERVAL '1 hour'`,
      [clip.id, clip.object_name, output]);
    const finish = (state: "ready" | "single" | "failed", side: number | null, size: number | null) => pool.query(
      `UPDATE clip_renditions SET state=$2, source_short_side=$3, size_bytes=$4, object_name=$5,
         retry_at=NOW()+INTERVAL '10 minutes' WHERE clip_id=$1`,
      [clip.id, state, side, size, state === "ready" ? output : null]);
    let directory: string | undefined;
    try {
      if (Number(clip.size_bytes) > MAX_SOURCE_BYTES) { await finish("single", null, null); return 1; }
      directory = await mkdtemp(path.join(tmpdir(), "clip-rendition-"));
      const source = path.join(directory, "source");
      const encoded = path.join(directory, "encoded.mp4");
      await pipeline(clipFile(clip.object_name).createReadStream(), createWriteStream(source));
      const side = await shortSide(source);
      if (side <= RENDITION_SHORT_SIDE) { await finish("single", side, null); return 1; }
      await encode(source, encoded);
      const { size } = await stat(encoded);
      // A "lower" copy that is not lighter helps nobody: the clip has one quality.
      if (size >= Number(clip.size_bytes)) { await finish("single", side, null); return 1; }
      await pipeline(createReadStream(encoded), clipFile(output).createWriteStream({
        metadata: { contentType: "video/mp4" },
      }));
      await finish("ready", side, size);
      return 1;
    } catch (error) {
      logger.warn({ err: error, clipId: clip.id }, "[clips] lower quality copy failed; original still plays");
      await discard(output);
      await finish("failed", null, null);
      return 0;
    } finally {
      if (directory) await rm(directory, { recursive: true, force: true });
    }
  } finally {
    if (locked) await client.query("SELECT pg_advisory_unlock(19183724,1)").catch(() => {});
    client.release();
  }
}

export function startClipRenditionJob(): void {
  if (timer) return;
  const tick = async () => {
    let made = 0;
    try { made = await runClipRenditionBatch(); }
    catch (err) { logger.error({ err }, "[clips] rendition worker failed"); }
    finally { timer = setTimeout(tick, made ? 2_000 : 30_000); timer.unref(); }
  };
  timer = setTimeout(tick, 10_000);
  timer.unref();
}
