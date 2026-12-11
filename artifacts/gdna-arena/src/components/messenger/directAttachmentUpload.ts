export type AttachmentUploadStage = "start" | "put" | "complete";

/** Only fixed stage/reason codes and HTTP status may leave this transport. */
export class AttachmentUploadError extends Error {
  constructor(
    readonly stage: AttachmentUploadStage,
    readonly reason: "network" | "timeout" | "response" | "http",
    readonly status = 0,
    /** Fixed-vocabulary diagnostic word for the PUT stage; never raw response text. */
    readonly code = "",
  ) {
    super(`${stage}/${reason}${status ? `/${status}` : ""}`);
    this.name = "AttachmentUploadError";
  }
}

const STORAGE_CODES = ["SignatureDoesNotMatch", "AccessDenied", "RequestTimeTooSkewed", "EntityTooLarge", "PreconditionFailed", "NoSuchBucket", "InvalidArgument", "ExpiredRequest"] as const;

/** Short label for the UI: only stage plus one fixed word. */
export function uploadErrorLabel(error: AttachmentUploadError): string {
  return `${error.stage}/${error.code || (error.status ? `http-${error.status}` : error.reason)}`;
}

/** After a status-0 PUT failure: if the host is reachable without CORS, the browser blocked it (CORS). */
async function probeCors(uploadUrl: string): Promise<"cors" | "network"> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    await fetch(uploadUrl, { method: "GET", mode: "no-cors", cache: "no-store", credentials: "omit", signal: controller.signal });
    return "cors";
  } catch { return "network"; } finally { clearTimeout(timer); }
}

export async function directAttachmentUpload(
  endpoint: string, blob: Blob, signal: AbortSignal, progress: (value: number) => void,
): Promise<{ url: string }> {
  async function metadata(stage: "start" | "complete", body: unknown): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    const abort = () => controller.abort();
    let timedOut = false;
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) controller.abort();
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 30_000);
    try {
      const response = await fetch(endpoint, { method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
      if (!response.ok) throw new AttachmentUploadError(stage, "http", response.status);
      const data: unknown = await response.json().catch(() => null);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new AttachmentUploadError(stage, "response");
      return data as Record<string, unknown>;
    } catch (error) {
      if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
      if (timedOut) throw new AttachmentUploadError(stage, "timeout");
      if (error instanceof AttachmentUploadError) throw error;
      throw new AttachmentUploadError(stage, "network");
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
  }
  const upload = await metadata("start", { action: "start", size: blob.size });
  if (typeof upload.url !== "string" || !upload.url.startsWith("https://") ||
      typeof upload.ticket !== "string" || !upload.ticket) throw new AttachmentUploadError("start", "response");
  const uploadUrl = upload.url;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const finish = (error?: Error) => {
      signal.removeEventListener("abort", abort);
      error ? reject(error) : resolve();
    };
    try {
      xhr.open("PUT", uploadUrl);
      // No fixed total timeout (a 7 MB video at 40 KB/s needs ~3 min): fail only when
      // no bytes move for STALL_MS, or after an absolute cap.
      const STALL_MS = 45_000, TOTAL_MS = 20 * 60_000;
      let stall: ReturnType<typeof setTimeout> | undefined;
      const rearm = () => { clearTimeout(stall); stall = setTimeout(() => { xhr.abort(); finish(new AttachmentUploadError("put", "timeout")); }, STALL_MS); };
      const stop = () => clearTimeout(stall);
      xhr.timeout = TOTAL_MS;
      rearm();
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.setRequestHeader("If-None-Match", "*");
      xhr.upload.onprogress = event => { rearm(); if (event.lengthComputable) progress(Math.floor(event.loaded / event.total * 100)); };
      xhr.onload = () => {
        stop();
        if (xhr.status >= 200 && xhr.status < 300) { finish(); return; }
        // R2 answers with XML <Code>…</Code>; keep only a known word, drop the rest.
        const found = STORAGE_CODES.find(code => (xhr.responseText || "").includes(`<Code>${code}</Code>`));
        finish(new AttachmentUploadError("put", "http", xhr.status, found ?? ""));
      };
      xhr.onerror = () => {
        stop();
        void probeCors(uploadUrl).then(code => finish(new AttachmentUploadError("put", "network", 0, code)));
      };
      xhr.ontimeout = () => { stop(); xhr.abort(); finish(new AttachmentUploadError("put", "timeout")); };
      xhr.onabort = () => { stop(); finish(new DOMException("Cancelled", "AbortError")); };
      if (signal.aborted) { finish(new DOMException("Cancelled", "AbortError")); return; }
      signal.addEventListener("abort", abort, { once: true });
      xhr.send(blob);
    } catch {
      finish(new AttachmentUploadError("put", "network"));
    }
  });
  const completed = await metadata("complete", { action: "complete", ticket: upload.ticket });
  if (typeof completed.url !== "string" || !/^\/api\/messages\/files\/[A-Za-z0-9._-]+$/.test(completed.url)) {
    throw new AttachmentUploadError("complete", "response");
  }
  return { url: completed.url };
}