import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import type { AddressInfo } from "node:net";
import router from "./social-media";

test("social media upload requires login and a real image", async () => {
  let uid: number | undefined;
  const app = express();
  app.use((req, _res, next) => { (req as unknown as { session: { userId?: number } }).session = { userId: uid }; next(); });
  app.use("/api", router);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/social/v2/media`;
  try {
    assert.equal((await fetch(base, { method: "POST" })).status, 401);
    uid = 1;
    const form = new FormData();
    form.append("image", new Blob(["not an image"]), "x.png");
    assert.equal((await fetch(base, { method: "POST", body: form })).status, 400);
    assert.equal((await fetch(`${base}/1/bad`)).status, 404);
  } finally { server.close(); }
});
