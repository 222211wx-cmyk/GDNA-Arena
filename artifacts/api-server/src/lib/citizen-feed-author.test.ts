import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { citizenFeedAuthor } from "./citizen-feed-author";

const row = { id: 7, username: "sofyan", displayName: "Sofyan T", avatarUrl: "/a.jpg", visibility: "everyone", avatarVisibility: null, friend: false, blocked: false };

describe("citizenFeedAuthor", () => {
  it("shows the platform profile name and photo", () => {
    assert.deepEqual(citizenFeedAuthor(row, null), { id: 7, username: "sofyan", displayName: "Sofyan T", avatarUrl: "/a.jpg" });
  });
  it("respects privacy and blocks, but not against the owner", () => {
    const shown = (change: object, viewer: number) => {
      const { displayName, avatarUrl } = citizenFeedAuthor({ ...row, ...change }, viewer);
      return [displayName, avatarUrl];
    };
    assert.deepEqual(shown({ visibility: "private" }, 1), ["sofyan", null]);
    assert.deepEqual(shown({ avatarVisibility: "friends" }, 1), ["Sofyan T", null]);
    assert.deepEqual(shown({ blocked: true }, 1), ["sofyan", null]);
    assert.deepEqual(shown({ visibility: "private" }, 7), ["Sofyan T", "/a.jpg"]);
  });
});
