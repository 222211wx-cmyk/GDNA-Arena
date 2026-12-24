import { test } from "node:test";
import assert from "node:assert/strict";
import { titanSource } from "./titan-source";

const base = "https://cdn.example.com";

test("accepts a TITAN video and strips the upload stamp", () => {
  const source = titanSource(`${base}/qaisypro/1700000000-my%20clip.MP4`, base);
  assert.equal(source?.contentType, "video/mp4");
  assert.equal(source?.filename, "my clip.MP4");
});

test("rejects other hosts, prefixes, types and tricks", () => {
  for (const url of [
    "https://cdn.example.com.evil.com/qaisypro/a.mp4",
    "http://cdn.example.com/qaisypro/a.mp4",
    "https://user@cdn.example.com/qaisypro/a.mp4",
    `${base}/clips/original/1/a.mp4`,
    `${base}/qaisypro/../clips/a.mp4`,
    `${base}/qaisypro/%2e%2e/clips/a.mp4`,
    `${base}/qaisypro/a.zip`,
    `${base}/qaisypro/a.mp4?x=1`,
    "not a url", 5,
  ]) assert.equal(titanSource(url, base), null, String(url));
});
