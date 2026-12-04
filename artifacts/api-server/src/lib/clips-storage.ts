import type { File } from "@google-cloud/storage";
import { objectStorageClient } from "./chatStorage.js";
import { isR2Reference, r2Config, r2File, r2Reference } from "./r2-storage.js";
export { retryThumbnailName } from "./clips-storage-names.js";
export { providerSibling } from "./r2-storage.js";

export function clipFile(name: string): File {
  if (isR2Reference(name)) return r2File(name) as unknown as File;
  const dir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!dir) {
    // No App Storage configured: fall back to R2 (R2_ENDPOINT, R2_BUCKET[_NAME], R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY).
    if (!r2Config()) throw new Error("No clip storage configured: set PRIVATE_OBJECT_DIR or the R2_* variables");
    const kind = /^(thumb_|derived[/_])/.test(name) ? "derived" : "original";
    return r2File(r2Reference(`clips/${kind}/${name}`)) as unknown as File;
  }
  const full = `${dir.replace(/\/$/, "")}/clips/${name}`;
  const parts = (full.startsWith("/") ? full : `/${full}`).split("/");
  return objectStorageClient.bucket(parts[1]).file(parts.slice(2).join("/"));
}
