Branch auth-loop-fix (from origin/replit-real-files + merged origin/shield-password). Uncommitted edits:
- api-server/src/app.ts: middleware after withRequestHost dedupes duplicate connect.sid (stale host-only) + clears host-only
- routes/auth.ts:112-113 logout also clears host-only
- clips-plus/public/app.js: eyes on pw-c/pw-n/pw-n2 + data-eye handler
Prod evidence: android chrome: login/google 200 then me 401 (cookie sent, rx bytes bigger -> suspect duplicate connect.sid). Desktop fine.
Local api: port 8081 dev mode mock google. /tmp/g5.sh 5-min test log /var/log/g5.log
NEW user msg: Google button now DEAD (no popup) + email login opens/closes loop. Investigate gdna-arena client Google button (GoogleButton? AuthContext/fields) + cookie. Mobile screens eye not done (flag).
Pre-existing failing: messenger-profile-drawer.test (1) - check if on base.
