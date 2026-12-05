#!/usr/bin/env node
// Migrates clips_plus.* into the native GDNA-Arena tables. Run from a service INSIDE the Railway project:
//   node scripts/unify-clips-plus.mjs            -> dry run: does the whole migration, prints before/after counts, ROLLS BACK
//   node scripts/unify-clips-plus.mjs --apply    -> same, then COMMITS (only if every count check passed)
// One transaction; idempotent (re-running adds nothing); never deletes or updates a native row; never writes to clips_plus.*
// (it is only read, and copied to clips_plus_backup first); uuid -> int maps are real tables.
import pg from "pg";

const APPLY = process.argv.includes("--apply");
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL missing"); process.exit(2); }
const ssl = /localhost|127\.0\.0\.1|\.railway\.internal/.test(url) ? false : { rejectUnauthorized: false };
const client = new pg.Client({ connectionString: url, ssl });

const PLUS_TABLES = ["users", "clips", "likes", "comments", "follows", "saves", "messages", "sessions", "shares", "support", "media", "favorites", "reports"];
const log = (...a) => console.log(...a);
const q = async (sql, args) => (await client.query(sql, args)).rows;
const num = async (sql) => Number((await q(sql))[0].n);
const count = (t) => num(`SELECT count(*)::bigint AS n FROM ${t}`);
const um = (c) => `(SELECT user_id FROM clips_plus_user_map WHERE plus_id = ${c})`;
const cm = (c) => `(SELECT clip_id FROM clips_plus_clip_map WHERE plus_id = ${c})`;

const DDL = `
ALTER TABLE users ADD COLUMN IF NOT EXISTS legacy_plus_id uuid;
ALTER TABLE users ADD COLUMN IF NOT EXISTS legacy_plus_password_hash text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS legacy_plus_guest_token text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_must_set boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS users_legacy_plus_id_uniq ON users (legacy_plus_id) WHERE legacy_plus_id IS NOT NULL;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS legacy_plus_id text;
CREATE UNIQUE INDEX IF NOT EXISTS clips_legacy_plus_id_uniq ON clips (legacy_plus_id) WHERE legacy_plus_id IS NOT NULL;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS v720_key text;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS v360_key text;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS comment text NOT NULL DEFAULT '';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS music_id text;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS music_name text;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS music_artist text;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS enhancement jsonb NOT NULL DEFAULT '{}';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS privacy text NOT NULL DEFAULT 'public';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS allow_download boolean NOT NULL DEFAULT true;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS trim_start real;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS trim_end real;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS accessories text NOT NULL DEFAULT '';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS overlay_text text NOT NULL DEFAULT '';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS fx_filter text NOT NULL DEFAULT '';
ALTER TABLE clips ADD COLUMN IF NOT EXISTS watermark boolean NOT NULL DEFAULT false;
ALTER TABLE clips ADD COLUMN IF NOT EXISTS tags text NOT NULL DEFAULT '';
ALTER TABLE user_follows ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'accepted';
ALTER TABLE dm_messages ADD COLUMN IF NOT EXISTS legacy_plus_message_id bigint;
CREATE UNIQUE INDEX IF NOT EXISTS dm_messages_legacy_plus_uniq ON dm_messages (legacy_plus_message_id) WHERE legacy_plus_message_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS clips_user_profile (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '', bio text NOT NULL DEFAULT '', city text NOT NULL DEFAULT '', link text NOT NULL DEFAULT '',
  avatar_key text, avatar_url text, cover_key text, prefs jsonb NOT NULL DEFAULT '{}',
  notifications boolean NOT NULL DEFAULT true, private_profile boolean NOT NULL DEFAULT false,
  allow_messages boolean NOT NULL DEFAULT true, language text NOT NULL DEFAULT 'fr', updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS clip_media (
  id bigserial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('photo','video')), key text UNIQUE NOT NULL, privacy text NOT NULL DEFAULT 'public',
  legacy_plus_id bigint UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS clip_favorites (
  clip_id integer NOT NULL REFERENCES clips(id) ON DELETE CASCADE, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (clip_id, user_id));
CREATE TABLE IF NOT EXISTS clip_share_events (
  id bigserial PRIMARY KEY, clip_id integer NOT NULL REFERENCES clips(id) ON DELETE CASCADE, user_id integer REFERENCES users(id) ON DELETE SET NULL,
  channel text NOT NULL DEFAULT 'link', legacy_plus_id bigint UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS clip_reports (
  id bigserial PRIMARY KEY, clip_id integer NOT NULL REFERENCES clips(id) ON DELETE CASCADE, user_id integer REFERENCES users(id) ON DELETE SET NULL,
  reason text NOT NULL, legacy_plus_id bigint UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS clip_support (
  id bigserial PRIMARY KEY, user_id integer REFERENCES users(id) ON DELETE SET NULL, kind text NOT NULL, message text NOT NULL,
  contact text NOT NULL DEFAULT '', legacy_plus_id bigint UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS clips_plus_user_map (plus_id uuid PRIMARY KEY, user_id integer NOT NULL UNIQUE REFERENCES users(id), orig_handle text NOT NULL, final_username text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS clips_plus_clip_map (plus_id text PRIMARY KEY, clip_id integer NOT NULL UNIQUE REFERENCES clips(id));
CREATE TABLE IF NOT EXISTS clips_plus_room_map (a integer NOT NULL, b integer NOT NULL, room_id integer NOT NULL, PRIMARY KEY (a, b));
`;

async function backup() {
  await client.query("CREATE SCHEMA IF NOT EXISTS clips_plus_backup");
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  for (const t of PLUS_TABLES) {
    if ((await q("SELECT to_regclass($1) AS r", [`clips_plus.${t}`]))[0].r)
      await client.query(`CREATE TABLE IF NOT EXISTS clips_plus_backup.${t}_${stamp} AS TABLE clips_plus.${t}`);
  }
  for (const t of ["users", "clips", "user_follows", "clip_likes", "clip_comments", "clip_bookmarks", "clip_shares"])
    await client.query(`CREATE TABLE IF NOT EXISTS clips_plus_backup.native_${t}_${stamp} AS TABLE ${t}`);
  log("backup copies in schema clips_plus_backup, stamp", stamp);
}

async function migrateUsers() {
  const plus = await q(`SELECT * FROM clips_plus.users u WHERE NOT EXISTS (SELECT 1 FROM clips_plus_user_map m WHERE m.plus_id = u.id) ORDER BY created_at, id`);
  const taken = async (x) => (await q("SELECT 1 FROM users WHERE lower(username)=lower($1)", [x])).length > 0;
  let collisions = 0;
  for (const u of plus) {
    let name = u.handle, n = 0;
    if (await taken(name)) { collisions++; name = `${u.handle}_plus`; while (await taken(name)) name = `${u.handle}_plus${++n}`; }
    const emailFree = u.email && !(await q("SELECT 1 FROM users WHERE lower(email)=lower($1)", [u.email])).length;
    const email = emailFree ? u.email : `plus-${u.id}@guests.gdnaarena.invalid`;
    const [row] = await q(
      `INSERT INTO users (username, email, password_hash, password_must_set, legacy_plus_id, legacy_plus_password_hash, legacy_plus_guest_token, created_at)
       VALUES ($1,$2,'!disabled',true,$3,$4,$5,$6) RETURNING id`,
      [name, email, u.id, u.password_hash, u.guest_token, u.created_at]);
    await client.query("INSERT INTO clips_plus_user_map (plus_id,user_id,orig_handle,final_username) VALUES ($1,$2,$3,$4)", [u.id, row.id, u.handle, name]);
    await client.query(
      `INSERT INTO clips_user_profile (user_id, display_name, bio, city, link, avatar_key, avatar_url, cover_key, prefs, notifications, private_profile, allow_messages, language)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [row.id, u.display_name, u.bio, u.city, u.link, u.avatar_key, u.avatar_url, u.cover_key, u.prefs, u.notifications, u.private_profile, u.allow_messages, u.language]);
  }
  log("users inserted:", plus.length, "| handle collisions renamed with _plus:", collisions);
  return plus.length;
}

async function migrateClips() {
  const rows = await q(`SELECT c.*, m.user_id AS uid, m.final_username FROM clips_plus.clips c JOIN clips_plus_user_map m ON m.plus_id = c.user_id
                        WHERE NOT EXISTS (SELECT 1 FROM clips_plus_clip_map x WHERE x.plus_id = c.id) ORDER BY c.created_at, c.id`);
  for (const c of rows) {
    const ext = (c.key.split(".").pop() || "mp4").toLowerCase();
    const type = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", m4v: "video/mp4" }[ext] || "video/mp4";
    const [r] = await q(
      `INSERT INTO clips (user_id, username, title, original_name, object_name, thumbnail_object_name, content_type, size_bytes, duration_sec, views, created_at,
         legacy_plus_id, v720_key, v360_key, description, comment, music_id, music_name, music_artist, enhancement, privacy, allow_download,
         trim_start, trim_end, accessories, overlay_text, fx_filter, watermark, tags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,0,0,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27) RETURNING id`,
      [c.uid, c.final_username, c.title || c.key, c.key, c.key, c.poster_key, type, c.views, c.created_at, c.id, c.v720_key, c.v360_key, c.description, c.comment,
       c.music_id, c.music_name, c.music_artist, c.enhancement, c.privacy, c.allow_download, c.trim_start, c.trim_end, c.accessories, c.overlay_text, c.fx_filter, c.watermark, c.tags]);
    await client.query("INSERT INTO clips_plus_clip_map (plus_id, clip_id) VALUES ($1,$2)", [c.id, r.id]);
  }
  log("clips inserted:", rows.length);
}

async function migrateRelations() {
  const run = async (name, sql) => log(name, (await client.query(sql)).rowCount);
  await run("likes", `INSERT INTO clip_likes (clip_id,user_id,created_at) SELECT ${cm("l.clip_id")}, ${um("l.user_id")}, l.created_at FROM clips_plus.likes l ON CONFLICT DO NOTHING`);
  await run("saves", `INSERT INTO clip_bookmarks (clip_id,user_id,created_at) SELECT ${cm("s.clip_id")}, ${um("s.user_id")}, s.created_at FROM clips_plus.saves s ON CONFLICT DO NOTHING`);
  await run("favorites", `INSERT INTO clip_favorites (clip_id,user_id,created_at) SELECT ${cm("f.clip_id")}, ${um("f.user_id")}, f.created_at FROM clips_plus.favorites f ON CONFLICT DO NOTHING`);
  await run("comments", `INSERT INTO clip_comments (clip_id,user_id,content,created_at)
      SELECT ${cm("c.clip_id")}, ${um("c.user_id")}, c.body, c.created_at FROM clips_plus.comments c
      WHERE NOT EXISTS (SELECT 1 FROM clip_comments n WHERE n.clip_id = ${cm("c.clip_id")} AND n.user_id = ${um("c.user_id")} AND n.content = c.body AND n.created_at = c.created_at)`);
  await run("share events", `INSERT INTO clip_share_events (clip_id,user_id,channel,legacy_plus_id,created_at)
      SELECT ${cm("s.clip_id")}, ${um("s.user_id")}, s.channel, s.id, s.created_at FROM clips_plus.shares s ON CONFLICT (legacy_plus_id) DO NOTHING`);
  await run("clip_shares", `INSERT INTO clip_shares (clip_id,user_id,created_at)
      SELECT ${cm("s.clip_id")}, ${um("s.user_id")}, min(s.created_at) FROM clips_plus.shares s WHERE s.user_id IS NOT NULL GROUP BY 1,2 ON CONFLICT DO NOTHING`);
  await run("follows", `INSERT INTO user_follows (follower_id,following_id,created_at,status)
      SELECT ${um("f.follower_id")}, ${um("f.followee_id")}, f.created_at, f.status FROM clips_plus.follows f ON CONFLICT DO NOTHING`);
  await run("media", `INSERT INTO clip_media (user_id,kind,key,privacy,legacy_plus_id,created_at)
      SELECT ${um("m.user_id")}, m.kind, m.key, m.privacy, m.id, m.created_at FROM clips_plus.media m ON CONFLICT DO NOTHING`);
  await run("reports", `INSERT INTO clip_reports (clip_id,user_id,reason,legacy_plus_id,created_at)
      SELECT ${cm("r.clip_id")}, ${um("r.user_id")}, r.reason, r.id, r.created_at FROM clips_plus.reports r ON CONFLICT (legacy_plus_id) DO NOTHING`);
  await run("support", `INSERT INTO clip_support (user_id,kind,message,contact,legacy_plus_id,created_at)
      SELECT ${um("s.user_id")}, s.kind, s.message, s.contact, s.id, s.created_at FROM clips_plus.support s ON CONFLICT (legacy_plus_id) DO NOTHING`);
}

async function migrateMessages() {
  const msgs = await q(`SELECT m.*, ${um("m.from_id")} AS f, ${um("m.to_id")} AS t FROM clips_plus.messages m
      WHERE NOT EXISTS (SELECT 1 FROM dm_messages d WHERE d.legacy_plus_message_id = m.id) ORDER BY m.created_at, m.id`);
  for (const m of msgs) {
    const [a, b] = m.f < m.t ? [m.f, m.t] : [m.t, m.f];
    let room = (await q("SELECT room_id FROM clips_plus_room_map WHERE a=$1 AND b=$2", [a, b]))[0]?.room_id;
    if (!room) {
      room = (await q("INSERT INTO dm_rooms (type, created_by) VALUES ('direct',$1) RETURNING id", [a]))[0].id;
      for (const uid of new Set([a, b])) await client.query("INSERT INTO dm_room_members (room_id,user_id,username) SELECT $1,id,username FROM users WHERE id=$2", [room, uid]);
      await client.query("INSERT INTO clips_plus_room_map (a,b,room_id) VALUES ($1,$2,$3)", [a, b, room]);
    }
    const uname = (await q("SELECT username FROM users WHERE id=$1", [m.f]))[0].username;
    await client.query(`INSERT INTO dm_messages (room_id,user_id,username,content,type,is_read,created_at,legacy_plus_message_id) VALUES ($1,$2,$3,$4,'text',$5,$6,$7)`,
      [room, m.f, uname, m.clip_id ? `${m.body}\n/c/${m.clip_id}` : m.body, !!m.read_at, m.created_at, m.id]);
  }
  log("messages inserted:", msgs.length);
}

async function snapshot() {
  const s = {};
  for (const t of ["users", "clips", "clip_likes", "clip_comments", "clip_bookmarks", "clip_shares", "user_follows", "dm_messages", "dm_rooms"]) s[`native.${t}`] = await count(t);
  for (const t of PLUS_TABLES) s[`plus.${t}`] = (await q("SELECT to_regclass($1) AS r", [`clips_plus.${t}`]))[0].r ? await count(`clips_plus.${t}`) : 0;
  return s;
}

async function main() {
  await client.connect();
  await client.query("BEGIN");
  try {
    if (!(await q("SELECT to_regclass('clips_plus.users') AS r"))[0].r) { log("no clips_plus schema: nothing to migrate"); await client.query("ROLLBACK"); return; }
    await client.query(DDL);
    const before = await snapshot();
    log("BEFORE", JSON.stringify(before));
    await backup();
    const addedUsers = await migrateUsers(); await migrateClips(); await migrateRelations(); await migrateMessages();
    const after = await snapshot();
    log("AFTER ", JSON.stringify(after));

    const fails = [];
    const must = (name, got, want) => { const ok = got === want; log(ok ? "OK  " : "FAIL", name, "got", got, "want", want); if (!ok) fails.push(name); };
    must("users mapped", await count("clips_plus_user_map"), after["plus.users"]);
    must("native users added", after["native.users"] - before["native.users"], addedUsers);
    must("clips mapped", await count("clips_plus_clip_map"), after["plus.clips"]);
    must("clips migrated", await num("SELECT count(*)::int n FROM clips WHERE legacy_plus_id IS NOT NULL"), after["plus.clips"]);
    must("likes", await num("SELECT count(*)::int n FROM clip_likes l JOIN clips c ON c.id=l.clip_id WHERE c.legacy_plus_id IS NOT NULL"), after["plus.likes"]);
    must("saves", await num("SELECT count(*)::int n FROM clip_bookmarks l JOIN clips c ON c.id=l.clip_id WHERE c.legacy_plus_id IS NOT NULL"), after["plus.saves"]);
    must("favorites", await count("clip_favorites"), after["plus.favorites"]);
    must("comments", await num("SELECT count(*)::int n FROM clip_comments l JOIN clips c ON c.id=l.clip_id WHERE c.legacy_plus_id IS NOT NULL"), after["plus.comments"]);
    must("shares", await count("clip_share_events"), after["plus.shares"]);
    must("follows", await num("SELECT count(*)::int n FROM user_follows f WHERE f.follower_id IN (SELECT user_id FROM clips_plus_user_map) AND f.following_id IN (SELECT user_id FROM clips_plus_user_map)"), after["plus.follows"]);
    must("media", await count("clip_media"), after["plus.media"]);
    must("messages", await num("SELECT count(*)::int n FROM dm_messages WHERE legacy_plus_message_id IS NOT NULL"), after["plus.messages"]);
    must("reports", await count("clip_reports"), after["plus.reports"]);
    must("support", await count("clip_support"), after["plus.support"]);
    must("clips without author", await num("SELECT count(*)::int n FROM clips c WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.id=c.user_id)"), 0);
    for (const t of ["users", "clips", "clip_likes", "clip_comments", "clip_bookmarks", "clip_shares", "user_follows"])
      if (after[`native.${t}`] < before[`native.${t}`]) fails.push(`native.${t} shrank`);
    if (fails.length) throw new Error("verification failed: " + fails.join(", "));

    if (APPLY) { await client.query("COMMIT"); log("COMMITTED. clips_plus.* left intact; copies in clips_plus_backup."); }
    else { await client.query("ROLLBACK"); log("DRY RUN OK: everything verified, then rolled back. Re-run with --apply."); }
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("ROLLED BACK:", e.message);
    process.exitCode = 1;
  } finally { await client.end(); }
}
main();
