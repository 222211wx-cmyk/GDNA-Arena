import { describe, expect, it } from "vitest";
import { CLIPS_BACK_LABEL, clipsBackLabel } from "./clipsPlusBackLabel";

describe("clips plus back label", () => {
  it("covers every supported language", () => {
    expect(Object.keys(CLIPS_BACK_LABEL).sort()).toEqual(["ar", "de", "en", "es", "fr"]);
    for (const lang of Object.keys(CLIPS_BACK_LABEL) as (keyof typeof CLIPS_BACK_LABEL)[]) {
      expect(clipsBackLabel(lang)).toContain("Clips");
    }
  });
});
