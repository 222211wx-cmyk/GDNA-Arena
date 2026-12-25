# TITAN-PROJECT

Single reference for every next step.

## 1. Locked definition

Qaisypro-uploader / Argo / Chunk / TITAN is the publishing engine that strengthens GDNA-Arena and Arena-Clips on top of R2. It is not a replacement for R2.

- Platforms: accounts, users, publishing, search, views
- TITAN: chunked upload and resume
- Argo: unpacking bundled files (user-facing name is Argo, never ZIP)
- Compression: lighter 720p / 1080p versions
- R2 + CDN: storage and fast delivery

## 2. User model

Both platforms already have account registration. No anonymous users.

- User type 1, non-subscriber: account, browses, watches, publishes up to 5 GB total.
- User type 2, subscriber: account plus subscription, publishes beyond 5 GB with packs according to demand, for search visibility, views and influence.

## 3. Rules

- No maximum size for a single file. The 500 MB cap in arene-gdna-clips#63 and GDNA-Arena#152 contradicts this rule and must be removed before shipping.
- Argo is the private name replacing ZIP in everything user-facing.
- Identity comes from the platform account. Secrets never reach the browser.
- CORS: the two platforms publish from inside without friction; a subscriber's own domain is allowed according to their pack. Do not trust every `*.up.railway.app` origin.

## 4. Audit findings

- **Audit 1:** TITAN is a single-page chunked uploader (2 MB chunks, sequential, retry, resume partial), relaying through one Node server to R2, returning public CDN links. No auth, no per-customer keys, no limits, no delete, no webhook, no HLS, thumbnails broken, Copy Link covered by viewer, `TITAN_API_KEYS` and `ALLOWED_ORIGINS` set but never read.
- **Audit 2:** TITAN code is not in arene-gdna-clips, qaisypro-uploader, or GDNA-Arena as reachable here. titan.gdnaarena.app is not deployed from this project. `TITAN_*` variables exist on GDNA-Arena but no code reads them. qaisypro-uploader here has no variables.
- **Open contradiction:** there may be two projects or services with the same name. Record which service actually serves titan.gdnaarena.app once identified: _not yet identified_.
- **TITAN_PUBLIC_URL:** was seen set to the CDN domain `https://cdn.gdnaarena.app`; correct value is `https://titan.gdnaarena.app`. Verify by name and public value only, never print secrets. Status: the agent cannot read values; to be checked in the Variables tab.
- **"TITAN est indisponible":** GDNA studio loads TITAN in a hidden frame and waits for a ready reply that live TITAN never sends. Status: the studio source is not in any reachable repository.

## 5. Roadmap, one step at a time

- **Step 1:** Publishing works from inside both platforms, now.
- **Step 2:** Quota 5 GB per account, subscriber packs, ownership, delete.
- **Step 3:** Argo unpacking, compression, delivery polish.

Only Step 1 is in scope of the current task.
