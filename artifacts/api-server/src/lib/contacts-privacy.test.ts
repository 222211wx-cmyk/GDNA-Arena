import assert from "node:assert/strict";
import test from "node:test";
import { parseContactPrivacy } from "./contacts-privacy";

test("accepts only enabled personal items and family account IDs", () => {
  assert.deepEqual(
    parseContactPrivacy({ personal: { phone: "+212600", posts: true }, family: { memberIds: ["amina_r", "amina_r"] } }),
    { personal: { phone: "+212600", posts: true }, family: { memberIds: ["amina_r"] } });
});
test("accepts an empty payload (everything private)", () => { assert.deepEqual(parseContactPrivacy({}), {}); });
test("rejects unknown keys, false flags and phone-like member IDs", () => {
  assert.equal(parseContactPrivacy({ contacts: [] }), null);
  assert.equal(parseContactPrivacy({ personal: { gallery: false } }), null);
  assert.equal(parseContactPrivacy({ personal: { name: "x" } }), null);
  assert.equal(parseContactPrivacy({ family: { memberIds: ["+212 600"] } }), null);
  assert.equal(parseContactPrivacy({ family: { memberIds: [], phones: [] } }), null);
});
