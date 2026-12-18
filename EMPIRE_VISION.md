# EMPIRE_VISION — GDNA Arena architecture summary

Snapshot of branch `replit-real-files`. Everything below was read from the code; paths are relative to the repo root.

## Shape of the system

- pnpm monorepo. `artifacts/gdna-arena` (React + Vite web app), `artifacts/api-server` (Express 5, port 8080), `artifacts/gdna-arena-mobile`, `artifacts/gdna-ds` (shared UI kit), `lib/db` (Drizzle schema), `lib/api-spec` + `lib/api-client-react` (OpenAPI codegen).
- Sessions are server-side (`express-session`), no JWT. Coin and XP changes happen on the server only; client-sent amounts are never trusted.
- Routes are mounted under `/api` from `artifacts/api-server/src/routes/index.ts`. Some tables are created additively at boot in `api-server/src/index.ts`.
- Rule from the owner (`replit.md`): preserve existing pages, features and data; add, do not delete.

## Modules

### AI Council
- `POST /api/ai/dispatch` (`routes/ai-dispatch.ts`) is the single entry for every bot: gdna-ai, ameeq-ai, gdn-smart, gdn-fit, gdn-cine, gdn-to, gdn-music, gdn-arena, oracle. Per-bot role plus a shared platform prompt; rate limited to 15 requests per minute.
- `routes/governor.ts`: `POST /governor/consult` and admin-only `GET /governor/council-reports` (table `council_reports`).
- `routes/archon.ts` (assessments, missions, daily directive), `routes/neural.ts` (knowledge ingest, ask, insights, search), `routes/smart.ts` and `routes/fortress.ts` (GDN-SMART analysis, bot challenges), `routes/growth.ts` (trajectory).
- Frontend: `pages/ameeq.tsx`, `pages/fortress.tsx`, `pages/growth.tsx`, `pages/hub.tsx` (Oracle), `components/GdnAiTerminal.tsx`, `components/BotChat.tsx`.

### Services Arena
- Citizen listings (`routes/citizen-profiles.ts`, table `citizen_listings`): market ads and services. Services belong to one of four gates: AI LAB, CREATORS ARENA, CYBER VAULT, GROWTH COMMAND, and carry delivery days and a guarantee.
- Services radar (online providers, same-search counts) and Live Drops (a request broadcast to online experts, first to accept wins; tables `service_live_drops`, `service_live_drop_targets`).
- Ordering opens `/chat?discussionId=1-1_<me>_<provider>&prestataireId=&serviceId=` (`components/citizen/ServiceOrderChat.tsx`), which uses the normal direct message room.
- Templates and Creator Tools: services in the Creators gate with a `template_kind` (stream overlay, video kit, AI prompt, web template). See `components/citizen/TemplatesSection.tsx`.
- Frontend: `pages/citizen-services.tsx`, `citizen-market.tsx`, `components/citizen/ListingsView.tsx`.

### Agora Calls
- `routes/rtc.ts` issues Agora tokens to authenticated users (`AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`), with a preflight check; `server/agora` holds join authorization.
- Call state and push: `routes/call-push.ts`, `lib/call-state-db.ts`, `lib/call-signal-store.ts`, browser and native push.
- Frontend: `hooks/useCall.ts`, `components/CallOverlay.tsx`, `GlobalCallAlerts.tsx`, `pages/missed-calls.tsx`.
- Messaging around calls: `routes/messages.ts`, `communication-groups.ts`, `contacts.ts`, `pages/chat.tsx`, `messages.tsx`.

### Clips
- Feed, like, save, share, comments, engagement (`routes/clips.ts`, `clips-feed.ts`), uploads (`clips-uploads.ts`, `clip-simple-upload.ts`, R2 storage via `routes/r2.ts`), playback, thumbnails, Clips+ (`clips-plus.ts`).
- Frontend: `pages/clips.tsx`, `clips-plus.tsx`, `components/clips/*`. Related: stories (`routes/stories.ts`), pulse, social hub.

### Games
- `routes/games.ts`: `POST /games/:gameId/play` with server-side win and reward logic (Neon Racer, Crypto Clash, Arena Strike, Penalty King), plus the GlobalStar tournament.
- `routes/globalstar.ts`: domains, figures, voting, ranking, news. Legends (`routes/legends.ts`) back the sport, cinema and music pages.
- Frontend: `pages/games.tsx`, `game-*.tsx`.

### XP Economy
- XP and coin balance live on `users`; every change is written as a row in `transactions` (`routes/wallet.ts`).
- Sources: games (some are XP-only), daily reward (`routes/rewards.ts`), daily missions (`routes/missions.ts`). Levels: `routes/levels.ts`. Ranking: `routes/leaderboard.ts`.
- Sinks: shop catalogue and purchases (`routes/shop.ts`), Royal Credit billing (`routes/royal-credit.ts`), finance and withdrawals (`routes/finance.ts`).
- Frontend: `pages/growth.tsx`, `wallet.tsx`, `shop.tsx`, `leaderboard.tsx`, `citizens` ranks.

## How the modules connect

1. A citizen earns XP by playing, finishing missions or claiming the daily reward.
2. XP raises level and rank, which feed GDN-SMART analysis and the Oracle.
3. The same citizen publishes a service or template in the Services Arena; a buyer taps Order, lands in `/chat`, and can escalate to an Agora call.
4. Clips and stories bring traffic to profiles, and profiles sell services.

## Known gaps

- Template and service orders are negotiated in chat; there is no escrow or in-app payment for them yet. Paid template files are delivered by the seller in the order room.
- AI bots answer from model knowledge plus the short `userContext` sent by the client; they do not read live account data.
