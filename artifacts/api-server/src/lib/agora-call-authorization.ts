import type { CallRecord } from "./call-signal-store";

/**
 * The account (userId) is the participant, not the phone: a token is minted for the
 * caller, or for the callee once the call is answered, whichever session/device they
 * use. Protection is login + session; there is no device binding.
 */
export function canIssueAgoraCallToken(
  call: CallRecord | null, userId: number, now = Date.now(),
): boolean {
  if (!call || call.endedAt || call.transport.provider !== "agora" ||
      (call.status !== "ringing" && call.status !== "answered") ||
      (call.status === "ringing" && call.expiresAt.getTime() <= now)) return false;
  if (call.caller.id === userId) return true;
  return call.status === "answered" && call.callee.id === userId && call.answerer?.userId === userId;
}