/**
 * Contacts vs citizens: contacts are private per account, created only by Add Friend or an accepted Invite.
 * Self-contained: mounts the real contacts router with a fake session. Requires DATABASE_URL with a `users(id, username)` table.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { rmSync } from "node:fs";

const requireFromApi = createRequire(import.meta.url);
const express = requireFromApi("express");
const out = new URL("./.contacts-router.tmp.cjs", import.meta.url).pathname;
await build({ entryPoints: [new URL("../src/routes/contacts.ts", import.meta.url).pathname], bundle: true, platform: "node", format: "cjs",
  outfile: out, external: ["pg", "express", "express-rate-limit"], logLevel: "silent" });
const router = requireFromApi(out).default;
rmSync(out, { force: true });
const requireFromDb = createRequire(new URL("../../../lib/db/package.json", import.meta.url));
const pool = new (requireFromDb("pg").Pool)({ connectionString: process.env.DATABASE_URL });

const app = express();
app.use(express.json());
app.use((req, _res, next) => { const id = Number(req.headers["x-test-user"]); if (id) req.session = { userId: id }; else req.session = {}; next(); });
app.use("/api", router);
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;
const call = (user, method, p, body) => fetch(base + p, { method, headers: { "content-type": "application/json", "x-test-user": String(user ?? "") }, body: body ? JSON.stringify(body) : undefined });

const ids = {};
test("setup", async () => {
  for (const n of ["alice", "bob", "carol"]) ids[n] = (await pool.query("SELECT id FROM users WHERE username=$1", [n])).rows[0].id;
  await call(ids.alice, "GET", "/contacts"); // creates tables
  await pool.query("DELETE FROM contacts; DELETE FROM contact_invites");
});

test("registered citizens are not contacts by default", async () => {
  const r = await (await call(ids.alice, "GET", "/contacts")).json();
  assert.deepEqual(r.contacts, []);
});

test("requires login", async () => { assert.equal((await call(null, "GET", "/contacts")).status, 401); });

test("Add Friend from phone: private to the owner", async () => {
  const r = await call(ids.alice, "POST", "/contacts", { name: "Mama", phoneLabel: "+212 600 000 000" });
  assert.equal(r.status, 201);
  const mine = await (await call(ids.alice, "GET", "/contacts")).json();
  assert.equal(mine.contacts.length, 1);
  assert.equal(mine.contacts[0].contactUserId, null);
  assert.deepEqual((await (await call(ids.bob, "GET", "/contacts")).json()).contacts, []);
  const id = mine.contacts[0].id;
  assert.equal((await call(ids.bob, "PATCH", `/contacts/${id}`, { city: "x" })).status, 404);
  await call(ids.bob, "DELETE", `/contacts/${id}`);
  assert.equal((await (await call(ids.alice, "GET", "/contacts")).json()).contacts.length, 1);
});

test("same phone twice is one contact; link to an account by username", async () => {
  await call(ids.alice, "POST", "/contacts", { name: "Mama 2", phoneLabel: "+212 600 000 000" });
  const list = (await (await call(ids.alice, "GET", "/contacts")).json()).contacts;
  assert.equal(list.length, 1);
  const p = await (await call(ids.alice, "PATCH", `/contacts/${list[0].id}`, { accountUsername: "carol" })).json();
  assert.equal(p.contact.contactUsername, "carol");
  assert.equal((await call(ids.alice, "PATCH", `/contacts/${list[0].id}`, { accountUsername: "nobody" })).status, 404);
});

test("Invite rejected: nobody is added", async () => {
  assert.equal((await call(ids.alice, "POST", "/contacts/invites", { username: "bob" })).status, 201);
  const inv = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites;
  assert.equal(inv.length, 1); assert.equal(inv[0].incoming, true); assert.equal(inv[0].username, "alice");
  assert.equal((await call(ids.alice, "POST", `/contacts/invites/${inv[0].id}/accept`)).status, 404, "inviter cannot accept");
  assert.equal((await call(ids.bob, "POST", `/contacts/invites/${inv[0].id}/reject`)).status, 200);
  assert.deepEqual((await (await call(ids.bob, "GET", "/contacts")).json()).contacts, []);
  assert.equal((await (await call(ids.alice, "GET", "/contacts")).json()).contacts.filter(c => c.contactUsername === "bob").length, 0);
});

test("Invite accepted: contact appears on both sides, only for each owner", async () => {
  await call(ids.alice, "POST", "/contacts/invites", { username: "bob" });
  const inv = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites;
  assert.equal((await call(ids.bob, "POST", `/contacts/invites/${inv[0].id}/accept`)).status, 200);
  const a = (await (await call(ids.alice, "GET", "/contacts")).json()).contacts.map(c => c.contactUsername);
  const b = (await (await call(ids.bob, "GET", "/contacts")).json()).contacts.map(c => c.contactUsername);
  assert.ok(a.includes("bob")); assert.deepEqual(b, ["alice"]);
  assert.deepEqual((await (await call(ids.carol, "GET", "/contacts")).json()).contacts, []);
  assert.equal((await call(ids.alice, "POST", "/contacts/invites", { username: "bob" })).status, 409);
  assert.equal((await call(ids.alice, "POST", "/contacts/invites", { username: "alice" })).status, 400);
});

test("Deleting a contact removes only that contact, not the other side's", async () => {
  const mine = (await (await call(ids.alice, "GET", "/contacts")).json()).contacts.find(c => c.contactUsername === "bob");
  assert.equal((await call(ids.alice, "DELETE", `/contacts/${mine.id}`)).status, 200);
  assert.equal((await (await call(ids.bob, "GET", "/contacts")).json()).contacts.length, 1);
});

test("teardown", async () => { server.close(); await pool.end(); });
