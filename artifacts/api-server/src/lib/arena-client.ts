/**
 * Arena-Clips signs its visitors in through this server, so without help they would all count as one IP.
 * It sends the visitor's address signed with its own key; the public half is read from Arena-Clips
 * over HTTPS. No shared secret. An unsigned or invalid header changes nothing.
 */
import type { NextFunction, Request, Response } from "express";
import { createPublicKey, verify, type KeyObject } from "node:crypto";
import { isIP } from "node:net";
import { arenaOrigin } from "./arena-clips";
import { logger } from "./logger";

const MAX_AGE_MS = 60_000;
const REFETCH_MS = 10_000;
let key: KeyObject | null = null;
let fetchedAt = 0;
let pending: Promise<void> | null = null;
let confirmed = false;

async function loadKey(refresh: boolean): Promise<KeyObject | null> {
  if (key && !refresh) return key;
  if (!pending && Date.now() - fetchedAt >= REFETCH_MS) {
    fetchedAt = Date.now();
    pending = fetch(`${arenaOrigin()}/sso/public-key`, { signal: AbortSignal.timeout(3000) })
      .then(async r => {
        if (r.ok) key = createPublicKey(((await r.json()) as { key: string }).key);
        else logger.warn({ status: r.status }, "arena-client: public key not available");
      })
      .catch(err => logger.warn({ err }, "arena-client: public key fetch failed"))
      .finally(() => { pending = null; });
  }
  await pending;
  return key;
}

export async function arenaClient(req: Request, res: Response, next: NextFunction) {
  try {
    const [v, ip, at, sig] = (req.get("x-arena-client") ?? "").split("|");
    if (v === "v1" && sig && isIP(ip) && Math.abs(Date.now() - Number(at)) <= MAX_AGE_MS && arenaOrigin()) {
      const valid = (k: KeyObject | null) => !!k && verify(null, Buffer.from(`v1|${ip}|${at}`), k, Buffer.from(sig, "base64url"));
      if (valid(await loadKey(false)) || valid(await loadKey(true))) {
        // Every limiter below now counts the real visitor.
        Object.defineProperty(req, "ip", { value: ip, configurable: true });
        res.locals.arenaClient = true;
        if (!confirmed) { confirmed = true; logger.info("arena-client: public key loaded, visitor addresses verified"); }
      }
    }
  } catch { /* keep the connection's own address */ }
  next();
}
