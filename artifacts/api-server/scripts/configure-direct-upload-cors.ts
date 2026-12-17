/** Runs on every deploy (Dockerfile CMD), before the server starts; never blocks startup. Preserves existing rules. */
import { GetBucketCorsCommand, PutBucketCorsCommand } from "@aws-sdk/client-s3";
import { trustedOrigins } from "../src/lib/app-origins";
import { r2Client, r2Config } from "../src/lib/r2-storage";

async function main() {
  const config = r2Config();
  if (!config) throw new Error("Storage configuration unavailable");
  // Defaults are the production app origins; pass explicit URLs to override.
  const defaults = [...new Set([...trustedOrigins(),
    "https://gdna-arena-production.up.railway.app", "https://gdna-arena-production-e4b79046.up.railway.app"])]
    .filter(origin => origin.startsWith("https://"));
  const args = process.argv.slice(2);
  const origins = (args.length ? args : defaults).map(value => new URL(value).origin);
  const current = await r2Client().send(new GetBucketCorsCommand({ Bucket: config.bucket }))
    .catch(error => {
      if (error.name === "NoSuchCORSConfiguration") return { CORSRules: [] };
      throw error;
    });
  const rules = (current.CORSRules ?? []).filter(rule => rule.ID !== "helixly-direct-upload");
  rules.push({
    ID: "helixly-direct-upload", AllowedOrigins: [...new Set(origins)],
    AllowedMethods: ["PUT", "GET", "HEAD"], AllowedHeaders: ["Content-Type", "Cache-Control", "If-None-Match"],
    ExposeHeaders: ["ETag"], MaxAgeSeconds: 3600,
  });
  await r2Client().send(new PutBucketCorsCommand({ Bucket: config.bucket, CORSConfiguration: { CORSRules: rules } }));
  console.log("Direct upload CORS rule saved; other rules preserved.");
}
main().catch(error => {
  const status = error.$metadata?.httpStatusCode;
  if (error.name === "AccessDenied" || error.name === "Forbidden" || status === 403) {
    console.warn("CORS configuration skipped: storage credentials lack CORS admin permission (AccessDenied 403). Configure bucket CORS manually.");
    process.exitCode = 0;
    return;
  }
  console.error("CORS configuration failed:", error.name, status ?? "");
  process.exitCode = 1;
});
