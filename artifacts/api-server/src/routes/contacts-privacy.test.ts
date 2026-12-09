import { describe, expect, it, vi } from "vitest";
vi.mock("@workspace/db", () => ({ pool: { query: vi.fn() } }));
import { parseContactPrivacy } from "./contacts-privacy";

describe("parseContactPrivacy", () => {
  it("accepts only enabled personal items and family account IDs", () => {
    expect(parseContactPrivacy({ personal: { phone: "+212600", posts: true }, family: { memberIds: ["amina_r", "amina_r"] } }))
      .toEqual({ personal: { phone: "+212600", posts: true }, family: { memberIds: ["amina_r"] } });
  });
  it("accepts an empty payload (everything private)", () => { expect(parseContactPrivacy({})).toEqual({}); });
  it("rejects unknown keys, false flags and phone-like member IDs", () => {
    expect(parseContactPrivacy({ contacts: [] })).toBeNull();
    expect(parseContactPrivacy({ personal: { gallery: false } })).toBeNull();
    expect(parseContactPrivacy({ personal: { name: "x" } })).toBeNull();
    expect(parseContactPrivacy({ family: { memberIds: ["+212 600"] } })).toBeNull();
    expect(parseContactPrivacy({ family: { memberIds: [], phones: [] } })).toBeNull();
  });
});
