import { describe, expect, it } from "vitest";
import { profileErrorMessage, validateProfileFields, validateProfileImage } from "./citizen-validation";

describe("citizen profile validation", () => {
  it("accepts a name with an empty bio", () => expect(validateProfileFields({ displayName: " Amal ", bio: "" })).toBeNull());
  it("rejects empty or oversized fields", () => {
    expect(validateProfileFields({ displayName: "  ", bio: "" })).toMatch(/مطلوب/);
    expect(validateProfileFields({ displayName: "a".repeat(81), bio: "" })).toMatch(/طويل/);
    expect(validateProfileFields({ displayName: "a", bio: "b".repeat(1001) })).toMatch(/النبذة/);
  });
  it("checks image type and size", () => {
    expect(validateProfileImage({ size: 1000, type: "image/jpeg" })).toBeNull();
    expect(validateProfileImage({ size: 1000, type: "image/jpg" })).toBeNull();
    expect(validateProfileImage({ size: 1000, type: "image/gif" })).toMatch(/غير مدعوم/);
    expect(validateProfileImage({ size: 6 * 1024 * 1024, type: "image/png" })).toMatch(/كبيرة/);
  });
  it("maps server codes", () => {
    expect(profileErrorMessage({ code: "image_too_large" })).toMatch(/5/);
    expect(profileErrorMessage({ status: 401 })).toMatch(/الجلسة/);
    expect(profileErrorMessage(new Error("x"))).toMatch(/خطأ/);
  });
});
