import path from "node:path";
import express, { type Express } from "express";
import { PRIMARY_DOMAIN } from "./app-origins.js";

// Vite writes content-hashed names directly under assets/; only those may be cached forever.
const HASHED_ASSET = /[\\/]assets[\\/][^\\/]+-[A-Za-z0-9_-]{8}\.[a-z0-9]+$/;
const WORKERS = /^\/(sw|firebase-messaging-sw)\.js$/;
// Removes a service worker installed on an address that now redirects elsewhere.
const RETIRED_WORKER = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) await caches.delete(key);
  await self.registration.unregister();
  for (const client of await self.clients.matchAll({ type: "window" })) client.navigate(client.url);
})()));
`;

function noStore(res: { setHeader: (name: string, value: string) => void }) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("CDN-Cache-Control", "no-store");
}

/** One address for the site: pages on www move to the apex, so only one build can ever be served. */
export function canonicalHost(app: Express): void {
  app.use((req, res, next) => {
    if (req.hostname !== `www.${PRIMARY_DOMAIN}` || (req.method !== "GET" && req.method !== "HEAD") || /^\/api(\/|$)/.test(req.path)) return next();
    noStore(res);
    if (WORKERS.test(req.path)) { res.type("application/javascript").send(RETIRED_WORKER); return; }
    // The browser keeps a #fragment (the password-reset token) across this redirect.
    res.redirect(301, `https://${PRIMARY_DOMAIN}${req.originalUrl}`);
  });
}

/** The built web app: HTML is never cached, hashed assets forever, everything else revalidates. */
export function serveWebApp(app: Express, webRoot: string): void {
  app.use(express.static(webRoot, { index: "index.html", setHeaders: (res, file) => {
    if (file.endsWith(".html")) noStore(res);
    else res.setHeader("Cache-Control", HASHED_ASSET.test(file) ? "public, max-age=31536000, immutable" : "no-cache");
  } }));
  // A file from an older build is gone: answer 404, never the page in its place.
  app.use("/assets", (_req, res) => { noStore(res); res.status(404).type("text").send("Not found"); });
  app.get(/^\/(?!api(\/|$)).*/, (_req, res) => { noStore(res); res.sendFile(path.join(webRoot, "index.html"), { cacheControl: false }); });
}
