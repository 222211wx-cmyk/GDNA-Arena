import { pool } from "@workspace/db";
import { logger } from "./logger";
import { sendBrowserEventPush } from "./browser-push";
import { sendFcmEventPush } from "./firebase-call-push";
import { sendExpoPush } from "./expo-push";
import { pushText, type PushKind } from "./push-texts";

export interface NotifyInput {
  userId: number;           // recipient
  fromId?: number | null;   // actor; the actor never notifies themselves, and blocks are honoured
  fromName: string;
  kind: PushKind;
  url: string;              // where a tap opens
  eventKey: string;         // one card per event per device
  bypassPrefs?: boolean;    // admin reports are not muted by chat settings
}

async function recipientLang(userId: number): Promise<string> {
  try {
    const r = await pool.query("SELECT lang FROM user_lang_pref WHERE user_id=$1", [userId]);
    return r.rows[0]?.lang ?? "ar";
  } catch { return "ar"; }
}

/**
 * The one entry point for event notifications: in-app row + live socket, then push to every device of the user
 * (browser Web Push, Firebase, Expo), in the recipient's own language. Never throws.
 * Returns what was attempted so callers and tests can see that push really went out.
 */
export async function notifyUser(input: NotifyInput): Promise<{ inApp: boolean; browser: number; fcm: number; skipped?: string }> {
  const none = { inApp: false, browser: 0, fcm: 0 };
  try {
    if (input.fromId && input.fromId === input.userId) return { ...none, skipped: "self" };
    if (input.fromId) {
      const b = await pool.query(
        "SELECT 1 FROM citizen_blocks WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1) LIMIT 1",
        [input.userId, input.fromId]);
      if (b.rowCount) return { ...none, skipped: "blocked" };
    }
    if (!input.bypassPrefs) {
      const s = await pool.query("SELECT notifications FROM dm_user_settings WHERE user_id=$1", [input.userId]).catch(() => null);
      if (s?.rows[0]?.notifications === false) return { ...none, skipped: "notifications-off" };
    }
    const lang = await recipientLang(input.userId);
    const { title, body } = pushText(input.kind, lang, input.fromName);

    let inApp = false;
    try {
      const { pushNotification } = await import("../routes/notifications");
      await pushNotification({ userId: input.userId, type: input.kind, title, body, linkPath: input.url, sourceRef: input.eventKey });
      inApp = true;
    } catch { /* in-app is best effort */ }

    const data: Record<string, string> = { type: "GDNA_EVENT", kind: input.kind, title, body, url: input.url, tag: input.eventKey };
    const [browser, fcm] = await Promise.all([
      sendBrowserEventPush(input.userId, input.eventKey, data).catch(() => 0),
      sendFcmEventPush(input.userId, input.eventKey, data),
      sendExpoPush(input.userId, input.eventKey, { title, body, data: { type: "event", kind: input.kind, url: input.url }, ttl: 86_400 }).catch(() => {}),
    ]);
    return { inApp, browser, fcm };
  } catch (error) {
    logger.warn({ errorType: error instanceof Error ? error.name : "unknown" }, "[notify] failed");
    return none;
  }
}

/** Fan out to every admin (moderator) account. */
export async function notifyAdmins(input: Omit<NotifyInput, "userId" | "bypassPrefs">): Promise<void> {
  try {
    const admins = await pool.query<{ id: number }>("SELECT id FROM users WHERE is_admin = true LIMIT 50");
    await Promise.all(admins.rows.map(a => notifyUser({ ...input, userId: a.id, bypassPrefs: true })));
  } catch { /* never block the action */ }
}
