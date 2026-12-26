import { describe, expect, it } from "vitest";
import { safeArenaBack } from "./arena-return";

describe("safeArenaBack", () => {
  it("accepts the Hassania pages of Arena-Clips", () => {
    for (const path of ["/hassania-agadir", "/hassania-agadir/joueurs/u21", "/hassania"])
      expect(safeArenaBack(`https://zenith-royal.net${path}`)).toBe(`https://zenith-royal.net${path}`);
  });
  it("refuses other sites, other pages and scripts", () => {
    for (const value of [null, "", "/hassania-agadir", "javascript:alert(1)", "https://evil.example/hassania-agadir",
      "https://zenith-royal.net.evil.example/hassania", "https://zenith-royal.net/profile"])
      expect(safeArenaBack(value)).toBeNull();
  });
});
