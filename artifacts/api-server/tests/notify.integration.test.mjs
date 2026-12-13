/**
 * notifyUser: language, self/blocked skip, dm_user_settings.notifications, admin fan-out.
 * The three transports are replaced by recorders (no FCM/VAPID/Expo credentials exist here); the DB is real.
 * Requires DATABASE_URL with users(id, username, is_admin), plus tables created below.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { rmSync } from "node:fs";

const requireFromApi = createRequire(import.meta.url);
const out = new URL("./.notify.tmp.cjs", import.meta.url).pathname;
const stubs = {
  "browser-push": "exports.sendBrowserEventPush = async (u,k,d) => { (globalThis.__sent ||= []).push({ t:'web', u, k, d }); return 1; };",
  "firebase-call-push": "exports.sendFcmEventPush = async (u,k,d) => { (globalThis.__sent ||= []).push({ t:'fcm', u, k, d }); return 1; };",
  "expo-push": "exports.sendExpoPush = async (u,k,n) => { (globalThis.__sent ||= []).push({ t:'expo', u, k, n }); };",
  "logger": "exports.logger = { warn(){}, info(){} };",
  "notifications": "exports.pushNotification = async (p) => { (globalThis.__inapp ||= []).push(p); };",
};
const plugin = { name: "stubs", setup(b) {
  b.onResolve({ filter: /(browser-push|firebase-call-push|expo-push|logger|routes\/notifications)$/ }, a => ({ path: a.path.split("/").pop(), namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, a => ({ loader: "js", contents: stubs[a.path] }));
  b.onResolve({ filter: /^@workspace\/db$/ }, () => ({ path: "db", namespace: "dbns" }));
  b.onLoad({ filter: /.*/, namespace: "dbns" }, () => ({ loader: "js", resolveDir: new URL("../../../lib/db/", import.meta.url).pathname,
    contents: "const { Pool } = require('pg'); exports.pool = new Pool({ connectionString: process.env.DATABASE_URL });" }));
} };
await build({ entryPoints: [new URL("../src/lib/notify.ts", import.meta.url).pathname], bundle: true, platform: "node", format: "cjs",
  outfile: out, external: ["pg"], plugins: [plugin], logLevel: "silent", nodePaths: [new URL("../../../lib/db/node_modules", import.meta.url).pathname] });
const { notifyUser, notifyAdmins } = requireFromApi(out);
rmSync(out, { force: true });
const requireFromDb = createRequire(new URL("../../../lib/db/package.json", import.meta.url));
const pool = new (requireFromDb("pg").Pool)({ connectionString: process.env.DATABASE_URL });
const ids = {};
const reset = () => { globalThis.__sent = []; globalThis.__inapp = []; };

test("setup", async () => {
  for (const n of ["alice", "bob", "carol", "dave"]) ids[n] = (await pool.query("SELECT id FROM users WHERE username=$1", [n])).rows[0].id;
  await pool.query(`CREATE TABLE IF NOT EXISTS user_lang_pref (user_id integer PRIMARY KEY, lang text NOT NULL, updated_at timestamptz DEFAULT now());
    CREATE TABLE IF NOT EXISTS citizen_blocks (blocker_id integer, blocked_id integer, PRIMARY KEY (blocker_id, blocked_id));
    CREATE TABLE IF NOT EXISTS dm_user_settings (user_id integer PRIMARY KEY, notifications boolean DEFAULT true);`);
  await pool.query("DELETE FROM user_lang_pref; DELETE FROM citizen_blocks; DELETE FROM dm_user_settings");
});

const base = () => ({ userId: ids.bob, fromId: ids.alice, fromName: "alice", kind: "request_message", url: "/messages?requests=1", eventKey: "t:" + Math.random() });

test("sends in-app and to every transport, in the recipient's language", async () => {
  reset();
  await pool.query("INSERT INTO user_lang_pref (user_id, lang) VALUES ($1,'fr')", [ids.bob]);
  const r = await notifyUser(base());
  assert.equal(r.inApp, true);
  assert.deepEqual(globalThis.__sent.map(s => s.t).sort(), ["expo", "fcm", "web"]);
  assert.equal(globalThis.__inapp[0].title, "Demande de message");
  const web = globalThis.__sent.find(s => s.t === "web").d;
  assert.equal(web.type, "GDNA_EVENT"); assert.equal(web.url, "/messages?requests=1"); assert.match(web.body, /alice/);
  await pool.query("UPDATE user_lang_pref SET lang='ary' WHERE user_id=$1", [ids.bob]); reset();
  await notifyUser(base());
  assert.equal(globalThis.__inapp[0].title, "طلب مراسلة");
  await pool.query("DELETE FROM user_lang_pref"); reset();
  await notifyUser(base());
  assert.equal(globalThis.__inapp[0].title, "طلب مراسلة", "unknown language falls back to Arabic");
});

test("skips self, blocked pairs and users who turned notifications off", async () => {
  reset();
  assert.equal((await notifyUser({ ...base(), userId: ids.alice })).skipped, "self");
  await pool.query("INSERT INTO citizen_blocks (blocker_id, blocked_id) VALUES ($1,$2)", [ids.bob, ids.alice]);
  assert.equal((await notifyUser(base())).skipped, "blocked");
  await pool.query("DELETE FROM citizen_blocks");
  await pool.query("INSERT INTO dm_user_settings (user_id, notifications) VALUES ($1,false)", [ids.bob]);
  assert.equal((await notifyUser(base())).skipped, "notifications-off");
  assert.equal(globalThis.__sent.length, 0);
  assert.equal((await notifyUser({ ...base(), bypassPrefs: true })).inApp, true, "admin reports bypass");
});

test("notifyAdmins reaches every admin and only admins", async () => {
  reset();
  await pool.query("DELETE FROM dm_user_settings");
  await pool.query("UPDATE users SET is_admin = (username IN ('carol','dave'))");
  await notifyAdmins({ fromId: ids.alice, fromName: "alice", kind: "spam_report", url: "/messages?spamReports=1", eventKey: "adm:1" });
  assert.deepEqual([...new Set(globalThis.__sent.map(s => s.u))].sort(), [ids.carol, ids.dave].sort());
});

test("teardown", async () => { await pool.end(); });
