import assert from "node:assert/strict";
import test from "node:test";
import type { CallRecord } from "./call-signal-store";
import { canIssueAgoraCallToken } from "./agora-call-authorization";

const call = {
  caller: { id: 1 }, callee: { id: 2 }, status: "ringing", transport: { provider: "agora" },
  expiresAt: new Date(2000),
} as CallRecord;

test("caller gets a token on any phone; other accounts do not", () => {
  assert.equal(canIssueAgoraCallToken(call, 1, 1000), true);
  assert.equal(canIssueAgoraCallToken(call, 2, 1000), false);
  assert.equal(canIssueAgoraCallToken(call, 3, 1000), false);
});

test("callee gets a token after answering, regardless of device", () => {
  const answered: CallRecord = { ...call, status: "answered", answerer: { userId: 2 } } as CallRecord;
  assert.equal(canIssueAgoraCallToken(answered, 2), true);
  assert.equal(canIssueAgoraCallToken(answered, 3), false);
  assert.equal(canIssueAgoraCallToken({ ...answered, endedAt: new Date() }, 2), false);
});

test("expired, terminal, wrong-provider and unknown calls never mint tokens", () => {
  for (const candidate of [null, call, { ...call, status: "declined" as const },
    { ...call, transport: { provider: "webrtc" as const, version: 1 as const } }]) {
    assert.equal(canIssueAgoraCallToken(candidate, 1, 3000), false);
  }
});
