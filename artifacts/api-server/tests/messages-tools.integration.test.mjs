import assert from "node:assert/strict";
import test from "node:test";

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
  assert.equal(send.status, 200, await send.clone().text());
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

  // Wipe: outsider refused, member wipes the 1-1 room for both.
  assert.equal((await req(`/messages/rooms/${roomId}/wipe`, { method: "POST", headers: { cookie: c }, body: JSON.stringify({ scope: "all" }) })).status, 403);
  assert.equal((await req(`/messages/rooms/${roomId}/wipe`, { method: "POST", headers: { cookie: b }, body: JSON.stringify({ scope: "all" }) })).status, 200);
  assert.equal((await req(`/messages/rooms/${roomId}`, { headers: { cookie: a } })).status, 403);

  // Group: only the creator may delete others' messages / wipe for everyone.
  const g = (await (await req("/messages/rooms", { method: "POST", headers: { cookie: a }, body: JSON.stringify({ type: "group", name: `g${s}`, memberUsernames: [bName] }) })).json()).room;
  if (g?.id) {
    const gm = await req(`/messages/rooms/${g.id}/send`, { method: "POST", headers: { cookie: b }, body: JSON.stringify({ content: "x", type: "text" }) });
    if (gm.status === 200) {
      const gid = (await gm.json()).message.id;
      assert.equal((await req(`/messages/rooms/${g.id}/wipe`, { method: "POST", headers: { cookie: b }, body: JSON.stringify({ scope: "all" }) })).status, 403);
      assert.equal((await req(`/messages/rooms/${g.id}/messages/${gid}`, { method: "DELETE", headers: { cookie: a } })).status, 200);
      assert.equal((await req(`/messages/rooms/${g.id}/wipe`, { method: "POST", headers: { cookie: a }, body: JSON.stringify({ scope: "all" }) })).status, 200);
    }
  }
});
