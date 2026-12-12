import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { TurnConfigurationError, getConfiguredCallMediaProvider } from "../lib/turn-config";
import { getRtcIceServers, getTurnCredentials } from "../server/turn";

const router: IRouter = Router();
const iceConfigLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => req.session.userId ? `user:${req.session.userId}` : "unauthenticated",
});

router.get(["/rtc/ice-servers", "/rtc/turn-ice-servers", "/turn/creds"], iceConfigLimiter, (req, res): void => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  res.setHeader("Cache-Control", "no-store, private");
  try {
    const diagnostic = req.path === "/rtc/turn-ice-servers" || req.path === "/turn/creds";
    const config = diagnostic
      ? getTurnCredentials(req.session.userId, req.sessionID)
      : getRtcIceServers(req.session.userId, req.sessionID);
    if (diagnostic) req.log.info({ turnUrls: process.env.TURN_URLS?.split(",").map(url => url.trim()) }, "TURN relay diagnostic configuration issued");
    res.json(config);
  } catch (error) {
    if (error instanceof TurnConfigurationError) {
      // Agora/hybrid calls do not need a custom relay: the client already falls
      // back to Agora's managed network. Report "no relay" instead of a 503.
      if (getConfiguredCallMediaProvider() !== "webrtc") {
        res.json({ iceServers: [], configured: false });
        return;
      }
      req.log.error({ error: error.message }, "WebRTC provider is opted in but TURN is not ready");
      res.status(503).json({
        error: "المكالمة غير متوفرة دابا، جرب من بعد", code: "CALL_UNAVAILABLE",
      });
      return;
    }
    throw error;
  }
});

export default router;
