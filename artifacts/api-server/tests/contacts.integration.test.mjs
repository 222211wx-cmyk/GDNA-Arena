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
// The push fan-out is replaced by a recorder: this file proves the router calls it, notify.integration.test.mjs proves what it does.
const notifyStub = { name: "notify-stub", setup(b) {
  b.onResolve({ filter: /lib\/notify$/ }, () => ({ path: "notify-stub", namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ loader: "js", contents:
    "globalThis.__notified = globalThis.__notified || [];" +
    "exports.notifyUser = async (i) => { globalThis.__notified.push(i); return {}; };" +
    "exports.notifyAdmins = async (i) => { globalThis.__notified.push({ ...i, admins: true }); };" }));
} };
await build({ entryPoints: [new URL("../src/routes/contacts.ts", import.meta.url).pathname], bundle: true, platform: "node", format: "cjs",
  outfile: out, external: ["pg", "express", "express-rate-limit"], plugins: [notifyStub], logLevel: "silent" });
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
  for (const n of ["alice", "bob", "carol", "dave"]) ids[n] = (await pool.query("SELECT id FROM users WHERE username=$1", [n])).rows[0].id;
  await call(ids.alice, "GET", "/contacts"); // creates tables
  await pool.query("DELETE FROM contacts; DELETE FROM contact_invites; DELETE FROM contact_spam_reports; DELETE FROM citizen_blocks");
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

test("Message Request: reply without accepting creates no contact; sender sees the reply", async () => {
  assert.equal((await call(ids.alice, "POST", "/contacts/invites", { username: "dave", kind: "message", message: "salam" })).status, 201);
  assert.equal((await (await call(ids.dave, "GET", "/contacts/invites/count")).json()).incoming, 1);
  const inv = (await (await call(ids.dave, "GET", "/contacts/invites")).json()).invites[0];
  assert.equal(inv.kind, "message"); assert.equal(inv.message, "salam");
  assert.equal((await call(ids.alice, "POST", `/contacts/invites/${inv.id}/reply`, { text: "x" })).status, 404, "sender cannot reply");
  assert.equal((await call(ids.dave, "POST", `/contacts/invites/${inv.id}/reply`, { text: "marhba" })).status, 200);
  const out = (await (await call(ids.alice, "GET", "/contacts/invites")).json()).invites.find(i => i.id === inv.id);
  assert.equal(out.reply, "marhba");
  assert.equal((await (await call(ids.dave, "GET", "/contacts/invites/count")).json()).incoming, 0);
  assert.equal((await (await call(ids.dave, "GET", "/contacts")).json()).contacts.filter(c => c.contactUsername === "alice").length, 0);
});

test("Spam: request closes, sender cannot resend, report is kept for the moderator only", async () => {
  const inv = (await (await call(ids.dave, "GET", "/contacts/invites")).json()).invites[0];
  assert.equal((await call(ids.dave, "POST", `/contacts/invites/${inv.id}/spam`)).status, 200);
  assert.equal((await call(ids.alice, "POST", "/contacts/invites", { username: "dave" })).status, 201, "looks sent");
  assert.deepEqual((await (await call(ids.dave, "GET", "/contacts/invites")).json()).invites, []);
  const rep = (await (await call(ids.dave, "GET", "/contacts/spam-reports")).json()).reports;
  assert.equal(rep.length, 1); assert.equal(rep[0].reported, "alice");
  assert.equal((await call(ids.bob, "GET", "/contacts/spam-reports")).status, 403);
});

test("Block: removes the contact link, blocks both directions, new requests reach nobody", async () => {
  await call(ids.alice, "POST", "/contacts/invites", { username: "bob" });
  const inv = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites[0];
  assert.equal((await call(ids.bob, "POST", `/contacts/invites/${inv.id}/block`)).status, 200);
  assert.equal((await (await call(ids.bob, "GET", "/contacts")).json()).contacts.filter(c => c.contactUsername === "alice").length, 0);
  assert.equal((await pool.query("SELECT 1 FROM citizen_blocks WHERE blocker_id=$1 AND blocked_id=$2", [ids.bob, ids.alice])).rowCount, 1);
  assert.equal((await call(ids.alice, "POST", "/contacts/invites", { username: "bob" })).status, 201);
  assert.deepEqual((await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites, []);
  assert.equal((await call(ids.bob, "POST", "/contacts/invites", { username: "alice" })).status, 403);
  assert.deepEqual((await (await call(ids.bob, "GET", "/contacts/blocks")).json()).blocks, [{ username: "alice" }]);
});

test("Language is saved on the account and follows the user", async () => {
  assert.equal((await call(null, "GET", "/contacts/lang")).status, 401);
  assert.equal((await call(ids.alice, "PUT", "/contacts/lang", { lang: "klingon" })).status, 400);
  assert.equal((await call(ids.alice, "PUT", "/contacts/lang", { lang: "ary" })).status, 200);
  assert.equal((await (await call(ids.alice, "GET", "/contacts/lang")).json()).lang, "ary");
  assert.equal((await (await call(ids.bob, "GET", "/contacts/lang")).json()).lang, null);
});

test("Translate: only the two sides, a supported language, and never leaks when the provider is off", async () => {
  assert.equal((await call(ids.carol, "POST", "/contacts/invites", { username: "bob", kind: "message", message: "hola" })).status, 201);
  const inv = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites.find(i => i.message === "hola");
  assert.equal((await call(ids.dave, "POST", `/contacts/invites/${inv.id}/translate`, { target: "fr" })).status, 404, "third party");
  assert.equal((await call(ids.bob, "POST", `/contacts/invites/${inv.id}/translate`, { target: "xx" })).status, 400);
  assert.equal((await call(ids.bob, "POST", `/contacts/invites/${inv.id}/translate`, { target: "fr" })).status, 503, "provider off");
});

test("Requests, replies, accepts, spam and block notify the right person (in-app + push path)", async () => {
  const log = () => globalThis.__notified;
  await pool.query("DELETE FROM contacts; DELETE FROM contact_invites; DELETE FROM citizen_blocks");
  const wait = () => new Promise(r => setTimeout(r, 150));
  log().length = 0;
  await call(ids.alice, "POST", "/contacts/invites", { username: "bob", kind: "call" }); await wait();
  assert.deepEqual(log().map(n => [n.userId, n.kind, n.url]), [[ids.bob, "request_call", "/messages?requests=1"]]);
  const inv = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites[0];
  log().length = 0;
  await call(ids.bob, "POST", `/contacts/invites/${inv.id}/reply`, { text: "hi" }); await wait();
  assert.deepEqual(log().map(n => [n.userId, n.kind]), [[ids.alice, "request_reply"]]);
  log().length = 0;
  await call(ids.bob, "POST", `/contacts/invites/${inv.id}/accept`); await wait();
  assert.deepEqual(log().map(n => [n.userId, n.kind]), [[ids.alice, "request_accepted"]]);
  await pool.query("DELETE FROM contacts; DELETE FROM contact_invites");
  await call(ids.carol, "POST", "/contacts/invites", { username: "bob" });
  const i2 = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites[0];
  log().length = 0;
  await call(ids.bob, "POST", `/contacts/invites/${i2.id}/spam`); await wait();
  assert.deepEqual(log().map(n => [!!n.admins, n.kind]), [[true, "spam_report"]]);
  await pool.query("DELETE FROM contact_invites");
  await call(ids.carol, "POST", "/contacts/invites", { username: "bob" });
  const i3 = (await (await call(ids.bob, "GET", "/contacts/invites")).json()).invites[0];
  log().length = 0;
  await call(ids.bob, "POST", `/contacts/invites/${i3.id}/block`); await wait();
  assert.deepEqual(log().map(n => [!!n.admins, n.kind]), [[true, "block_report"]]);
  // A request that reaches nobody (blocked) must not notify.
  log().length = 0;
  await call(ids.carol, "POST", "/contacts/invites", { username: "bob" }); await wait();
  assert.equal(log().length, 0);
});

test("teardown", async () => { server.close(); await pool.end(); });
