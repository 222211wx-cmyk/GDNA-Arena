import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const { Client } = createRequire(new URL("../../../lib/db/package.json", import.meta.url))("pg");

const apiBaseUrl = (process.env.API_BASE_URL ?? "http://localhost:80/api").replace(/\/$/, "");
const cookieOf = r => r.headers.get("set-cookie").split(";", 1)[0];
const req = (path, o = {}) => fetch(`${apiBaseUrl}${path}`, { redirect: "manual", ...o, headers: { "content-type": "application/json", ...(o.headers ?? {}) } });
async function register(username) {
  const r = await req("/auth/register", { method: "POST", body: JSON.stringify({ username, password: "disposable-messenger-test-pw", birthDate: "1990-01-01" }) });
  assert.equal(r.status, 201, await r.clone().text());
  return cookieOf(r);
}

test("delete-for-me, archive, recording and pins are per-account and member-only", async t => {
  const s = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
  const aName = `ta${s}`, bName = `tb${s}`, cName = `tc${s}`;
  const a = await register(aName), b = await register(bName), c = await register(cName);
  t.after(() => Promise.allSettled([a, b, c].map(k => req("/auth/me", { method: "DELETE", headers: { cookie: k } }))));

  const room = (await (await req("/messages/rooms", { method: "POST", headers: { cookie: a }, body: JSON.stringify({ targetUsername: bName }) })).json()).room;
  const roomId = room.id;
  const send = await req(`/messages/rooms/${roomId}/send`, { method: "POST", headers: { cookie: a }, body: JSON.stringify({ content: "hello", type: "text" }) });
  assert.equal(send.status, 201, await send.clone().text());
  const msgId = (await send.json()).message.id;
  const history = async k => (await (await req(`/messages/rooms/${roomId}`, { headers: { cookie: k } })).json()).messages.map(m => m.id);

  // Outsider is refused everywhere.
  for (const [m, p] of [["POST", `/messages/rooms/${roomId}/messages/${msgId}/hide`], ["PUT", `/messages/rooms/${roomId}/archive`], ["PUT", `/messages/rooms/${roomId}/recording`], ["PUT", `/messages/rooms/${roomId}/messages/${msgId}/pin`], ["GET", `/messages/rooms/${roomId}/pins`]])
    assert.equal((await req(p, { method: m, headers: { cookie: c } })).status, 403, `${m} ${p}`);
  assert.equal((await req(`/messages/rooms/${roomId}/archive`, { method: "PUT" })).status, 401);

  // Pin is shared; archive / recording are per account.
  assert.equal((await req(`/messages/rooms/${roomId}/messages/${msgId}/pin`, { method: "PUT", headers: { cookie: b } })).status, 200);
  assert.deepEqual((await (await req(`/messages/rooms/${roomId}/pins`, { headers: { cookie: a } })).json()).pins, [msgId]);
  assert.equal((await req(`/messages/rooms/${roomId}/archive`, { method: "PUT", headers: { cookie: a } })).status, 200);
  assert.equal((await req(`/messages/rooms/${roomId}/recording`, { method: "PUT", headers: { cookie: a } })).status, 200);
  const stateA = await (await req("/messages/room-state", { headers: { cookie: a } })).json();
  const stateB = await (await req("/messages/room-state", { headers: { cookie: b } })).json();
  assert.deepEqual([stateA.archived, stateA.recorded, stateB.archived, stateB.recorded], [[roomId], [roomId], [], []]);
  assert.equal((await req(`/messages/rooms/${roomId}/archive`, { method: "DELETE", headers: { cookie: a } })).status, 200);
  assert.deepEqual((await (await req("/messages/room-state", { headers: { cookie: a } })).json()).archived, []);

  // Delete for me: gone for B only.
  assert.equal((await req(`/messages/rooms/${roomId}/messages/${msgId}/hide`, { method: "POST", headers: { cookie: b } })).status, 200);
  assert.deepEqual(await history(b), []);
  assert.deepEqual(await history(a), [msgId]);
  // 1-1: either member may delete for everyone (incoming included); outsiders may not.
  assert.equal((await req(`/messages/rooms/${roomId}/messages/${msgId}`, { method: "DELETE", headers: { cookie: c } })).status, 403);
  assert.equal((await req(`/messages/rooms/${roomId}/messages/${msgId}`, { method: "DELETE", headers: { cookie: b } })).status, 200);
  assert.deepEqual(await history(a), []);

  // Abuse report must survive wiping the room.
  const rep = await req(`/messages/rooms/${roomId}/report`, { method: "POST", headers: { cookie: a }, body: JSON.stringify({ reason: "abusive messages" }) });
  assert.equal(rep.status, 201, await rep.clone().text());

  // Wipe: outsider refused, member wipes the 1-1 room for both.
  assert.equal((await req(`/messages/rooms/${roomId}/wipe`, { method: "POST", headers: { cookie: c }, body: JSON.stringify({ scope: "all" }) })).status, 403);
  assert.equal((await req(`/messages/rooms/${roomId}/wipe`, { method: "POST", headers: { cookie: b }, body: JSON.stringify({ scope: "all" }) })).status, 200);
  assert.equal((await req(`/messages/rooms/${roomId}`, { headers: { cookie: a } })).status, 403);
  if (process.env.DATABASE_URL) {
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      const kept = await db.query("SELECT reason, participant_ids FROM dm_safety_reports_archive WHERE room_id=$1", [roomId]);
      assert.equal(kept.rows.length, 1, "abuse report must be archived, not cascaded away");
      assert.equal(kept.rows[0].reason, "abusive messages");
      assert.equal(kept.rows[0].participant_ids.length, 2);
    } finally { await db.end(); }
  }

  // Group: only the creator may delete others' messages / wipe for everyone.
  const gres = await req("/messages/rooms", { method: "POST", headers: { cookie: a }, body: JSON.stringify({ type: "group", roomName: `g${s}` }) });
  assert.equal(gres.status, 201, await gres.clone().text());
  const g = (await gres.json()).room;
  const join = await req(`/messages/rooms/${g.id}/join`, { method: "POST", headers: { cookie: b } });
  assert.ok([200, 201, 409].includes(join.status), `join ${join.status} ${await join.clone().text()}`);
  const gm = await req(`/messages/rooms/${g.id}/send`, { method: "POST", headers: { cookie: b }, body: JSON.stringify({ content: "x", type: "text" }) });
  assert.equal(gm.status, 201, await gm.clone().text());
  const gid = (await gm.json()).message.id;
  const hid = (await (await req(`/messages/rooms/${g.id}/send`, { method: "POST", headers: { cookie: a }, body: JSON.stringify({ content: "admin msg", type: "text" }) })).json()).message.id;
  // member cannot delete the admin's message for everyone, nor wipe the group
  assert.equal((await req(`/messages/rooms/${g.id}/messages/${hid}`, { method: "DELETE", headers: { cookie: b } })).status, 403);
  assert.equal((await req(`/messages/rooms/${g.id}/wipe`, { method: "POST", headers: { cookie: b }, body: JSON.stringify({ scope: "all" }) })).status, 403);
  assert.equal((await req(`/messages/rooms/${g.id}/wipe`, { method: "POST", headers: { cookie: c }, body: JSON.stringify({ scope: "all" }) })).status, 403);
  // admin may delete a member's message and wipe the group for everyone
  assert.equal((await req(`/messages/rooms/${g.id}/messages/${gid}`, { method: "DELETE", headers: { cookie: a } })).status, 200);
  assert.equal((await req(`/messages/rooms/${g.id}/wipe`, { method: "POST", headers: { cookie: a }, body: JSON.stringify({ scope: "all" }) })).status, 200);
});

test("call log: delete for me hides only mine, for everyone removes both, journal clear works", async t => {
  const s = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
  const a = await register(`ca${s}`), b = await register(`cb${s}`), c = await register(`cc${s}`);
  t.after(() => Promise.allSettled([a, b, c].map(k => req("/auth/me", { method: "DELETE", headers: { cookie: k } }))));
  const log = async k => (await (await req("/social/v2/call-history", { headers: { cookie: k } })).json()).records.map(r => r.id);
  for (let i = 0; i < 2; i++)
    assert.equal((await req("/social/v2/call-history", { method: "POST", headers: { cookie: a }, body: JSON.stringify({ calleeUsername: `cb${s}`, callType: "audio", status: "answered", durationSec: 5 }) })).status, 201);
  const [id1, id2] = await log(a);
  assert.equal((await req(`/calls/history/${id1}?scope=me`, { method: "DELETE", headers: { cookie: c } })).status, 404);
  assert.equal((await req(`/calls/history/${id1}?scope=me`, { method: "DELETE", headers: { cookie: b } })).status, 200);
  assert.deepEqual((await log(b)).sort(), [id2]);
  assert.deepEqual((await log(a)).sort(), [id1, id2].sort());
  assert.equal((await req(`/calls/history/${id1}?scope=all`, { method: "DELETE", headers: { cookie: a } })).status, 200);
  assert.deepEqual(await log(a), [id2]);
  assert.equal((await req("/calls/history?scope=me", { method: "DELETE", headers: { cookie: a } })).status, 200);
  assert.deepEqual(await log(a), []);
  assert.deepEqual(await log(b), [id2]);
  assert.equal((await req("/calls/history?scope=all", { method: "DELETE", headers: { cookie: b } })).status, 200);
  assert.deepEqual(await log(b), []);
});
