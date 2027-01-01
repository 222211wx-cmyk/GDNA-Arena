import { describe, expect, it } from "vitest";
import { splitVideoLinks, splitSharedMedia } from "./video-links";

const link = "https://cdn.gdnaarena.app/qaisypro/1-WhatsApp%20Video%202026-12-25%20at%2012.24.15.mp4";

describe("splitVideoLinks", () => {
  it("takes the video link out and keeps the words", () => {
    expect(splitVideoLinks(`WhatsApp Video.mp4\n${link}`)).toEqual({ text: "WhatsApp Video.mp4", videos: [link] });
  });
  it("handles webm, mov, a query and trailing punctuation", () => {
    expect(splitVideoLinks("a https://x.test/a.webm, b https://x.test/B.MOV?t=1.").videos)
      .toEqual(["https://x.test/a.webm", "https://x.test/B.MOV?t=1"]);
  });
  it("leaves other links and text alone", () => {
    const text = "see https://x.test/page.mp4.html and https://youtu.be/abc  ";
    expect(splitVideoLinks(text)).toEqual({ text, videos: [] });
  });
});

test("our shared media is played, other links stay text", () => {
  const r = splitSharedMedia(`Regarde ${link}\nhttps://evil.example/a.mp4`);
  expect(r.media).toEqual([{ url: link, kind: "video" }]);
  expect(r.text).toBe("Regarde \nhttps://evil.example/a.mp4");
});
