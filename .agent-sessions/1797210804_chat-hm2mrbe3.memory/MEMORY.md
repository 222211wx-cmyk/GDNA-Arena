# Session state (GDNA-Arena, repo 222211wx-cmyk/GDNA-Arena, base branch replit-real-files ONLY)
- manage-pr needs repo:"222211wx-cmyk/GDNA-Arena"; base replit-real-files; commits end with Co-authored-by: Railway <68434857+railway-app[bot]@users.noreply.github.com>
- Railway project 69c2ba6d-ca3d-4654-a86c-c1a18bef0e64, service 8d6778cb-33f7-4885-8372-f0b30158d27e; railql-query works for logs/http (http{path:/api/messages http_status>=500}).
- Merged/deployed: #117 (discussions home+calls tab redesign), #118 (open-DM fix).
- OPEN PR #119 (branch prod-ensure-messenger-tables): adds missing prod tables (dm_message_hidden etc.) to ensureCitizenTablesAdditive in api-server/src/index.ts. ROOT CAUSE of "messages disappear": prod GET /api/messages/rooms + /rooms/:id 500 `relation dm_message_hidden does not exist`. NOT yet merged by user as of last check. After merge: verify with railql http 500s gone. Unrelated: payout_requests table missing (not touching).

## CURRENT TASK (user, latest msg)
"Give me a strong similar design, with ability to change background colour + translation for all available languages without mixing Arabic/French/etc." Ambiguous "similar" -> my assumption: apply the redesigned Calls-tab look to Discussions (chats) tab + background colour picker + i18n (ar/en/fr/es/de) for new strings (Discussions rows, calls tab hardcoded Arabic like واردة/صادرة/فائتة/اليوم/أمس/إجمالي مدة المكالمات/يوميات الهاتف, menu items).
- Branch created locally: messenger-design-theme-i18n (from origin/replit-real-files). Nothing edited yet.
- File: artifacts/gdna-arena/src/components/messenger/Messenger.tsx. BG="#0a0a0a", BG_BAR, BG_CHAT ~line 83-86; root container style ~line 3915 uses background: BG; overlays use BG at ~349/350/639/4186. st = {...SOCIAL_T[lang], ...getMessengerCopy(lang)} ~1481 (and 1298); copy in src/i18n/messenger-complete-copy.ts; lang from useLang() ("ar"|"en"|"fr"|"es"|"de").
- AppelsTab (~801-1200): callFilter, KIND_META, dayLabel, callLine, fmtStamp, extraRows hardcoded Arabic/en ternaries -> move to i18n dict.
- Plan: (1) new src/i18n/messenger-home-copy.ts dict for 5 langs; (2) bg theme state in localStorage + swatch picker in the three-dots menu, applied to root container; (3) restyle Discussions rows as cards like calls tab; (4) tsc (cd artifacts/gdna-arena; npx tsc --noEmit -p .), vitest src/components/messenger, commit, push, manage-pr.
