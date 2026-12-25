import assert from "node:assert/strict";
import { test } from "node:test";
import { issuePermit, renewPermit } from "./titan-permit.js";

const claims = (token: string) => JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString());

test("renews the same upload for the same citizen only", () => {
  const token = issuePermit("s", "1", 100);
  assert.equal(claims(renewPermit("s", token, "1")!).jti, claims(token).jti);
  assert.equal(renewPermit("s", token, "2"), null);
  assert.equal(renewPermit("other", token, "1"), null);
  assert.equal(renewPermit("s", "v1.x", "1"), null);
});

test("stops renewing a day after expiry", (t) => {
  const token = issuePermit("s", "1", 100);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 25 * 3600_000 });
  assert.equal(renewPermit("s", token, "1"), null);
});
