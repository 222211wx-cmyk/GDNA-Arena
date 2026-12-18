# Session state (PR #109, branch messages-phase1, base replit-real-files, repo 222211wx-cmyk/GDNA-Arena)
User speaks Darija/Arabic; reply in same, dense. NEVER merge; NO calls PR (phase 2) until user says. Don't touch register/login/CORS/citizen_profiles/dm_user_e2ee_keys//messages/e2e/*. Algorithm (nearby/proximity) = separate PR.
Last pushed commit 11fde293. Working tree clean at that point.

## Done in #109 (all pushed)
- ContactSync.jsx per-user localStorage keys (contactsKey/privacyKey), legacy key quarantined; test ContactSync.privacy.test.ts
- /api/citizens excludes @guest.invalid (api-server/src/routes/citizens.ts)
- api-server/src/routes/message-tools.ts (new, mounted before messagesRouter in routes/index.ts): room-state, archive, recording, hide(delete-for-me), pins, wipe (POST /messages/rooms/:id/wipe {scope:'all'}; 1-1 any member, group creator only), DELETE /calls/history/:id?scope, DELETE /calls/history?scope
- tables created in api-server/src/index.ts: dm_message_hidden, dm_room_user_state, dm_message_pins, call_history_hidden
- messages.ts delete msg (~1479): author OR direct room OR group creator (dm_rooms.created_by); leave-room cleanup
- Messenger.tsx: message menu (pin/forward/download/delete me/everyone/delete+block), archive/recording in tools menu, pinned bar, forward dialog, wipe dialog (type حذف), call-log row delete menu, clear journal dialog, ContactsPanel.onWipeWith; i18n keys added in i18n/messenger-complete-copy.ts (5 langs)
- tests/messages-tools.integration.test.mjs written, NEVER RUN

## UPDATE (latest, supersedes TODO below): pushed commit 08f4b166
- Items 1,2,3 DONE. Reports: archive trigger dm_rooms_archive_reports + dm_safety_reports_archive + participant_ids col (index.ts); cascade at lib/db/src/schema/message-safety-reports.ts:15 & push script :14; admin GET unions archive. Contact delete = 3 options (contact only [local only; 'للجميع' meaningless for private contact - tell user], contact+chat me, contact+chat all, typed حذف).
- Integration tests 2/2 PASS (pg docker 'pgt' port 5433: needed CREATE EXTENSION vector then drizzle-kit push --force; API on :3999 built from api-server; DATABASE_URL=postgres://postgres:pw@localhost:5433/postgres; ran with API_BASE_URL=http://localhost:3999/api node --test tests/messages-tools.integration.test.mjs).
- REMAINING: browser screenshots (vite dev gdna-arena on 8080 proxying /api->:3999), update PR body via manage-pr (repo 222211wx-cmyk/GDNA-Arena), final answer; then stop docker pgt + API (kill by PID).

## OLD TODO (done)
1. Abuse reports: table dm_safety_reports FK room_id ON DELETE CASCADE (schema: lib/db/src/schema/message-safety-reports.ts line 15; create script lib/db/scripts/push-message-safety-reports-additive.mjs line 14; route messages.ts ~76 insert, ~87 admin select). Room deletions: messages.ts:1598 (last leaver) and message-tools.ts:124 (wipe). Plan: no prod FK migration; before DELETE FROM dm_rooms copy reports into new archive table (e.g. dm_safety_reports_archive: room_id, reporter_id, member_ids int[], reason, created_at, archived_at) created in index.ts; make admin GET (messages.ts:87) include archived. Answer user: where cascade is (file+line) + what I did.
2. Contact delete dialog (ContactSync.jsx removeContact/deleting dialog): two clear options: (a) contact only - me/everyone, conversation stays; (b) contact + 1-1 conversation - me/everyone with typed "حذف". Must NOT wipe conversation implicitly.
3. Run integration test: need local postgres (docker pgvector/pgvector:pg16, container pgt, DATABASE_URL=postgres://postgres:pw@localhost:5432/postgres). Earlier failure: fresh DB lacks schema ("users does not exist"); drizzle-kit push (lib/db, `npx drizzle-kit push --force --config=drizzle.config.ts`) failed with 42P01 - investigate (maybe needs tables order / use lib/db migrate or existing prod-like bootstrap). API: build `node build.mjs` in artifacts/api-server, run `PORT=3999 NODE_ENV=development SESSION_SECRET=... node dist/index.mjs`, test with API_BASE_URL=http://localhost:3999/api node --test tests/messages-tools.integration.test.mjs. DON'T use pkill -f (killed my shell once); no lsof available.
4. Browser screenshots of preview (message, call, discussion wipe, contact, pour moi/pour tous) and report results. Preview url app-4e8d8701a04ec67c.up.railway.app, serve on 8080.
5. Commit w/ Co-authored-by: Railway <68434857+railway-app[bot]@users.noreply.github.com>, git push (branch messages-phase1), update PR body via manage-pr (repo 222211wx-cmyk/GDNA-Arena, base replit-real-files, draft).
Notes: group admin = dm_rooms.created_by (no admin table). Wipe also deletes call_history between 1-1 members.
