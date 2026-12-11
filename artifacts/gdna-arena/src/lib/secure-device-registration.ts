import { ensureDeviceIdentity } from "@/lib/amis-e2ee";
import { apiPath } from "@/lib/network";

export const SECURE_DEVICE_CAPACITY_CODE = "SECURE_DEVICE_CAPACITY";
export const SECURE_DEVICE_CAPACITY_MESSAGE =
  "بلغت الحد الأقصى للأجهزة الآمنة. ألغِ جهازاً قديماً ثم أعد المحاولة. · Limite d’appareils sécurisés atteinte. Révoquez un ancien appareil puis réessayez.";
export const SECURE_DEVICE_IDENTITY_CONFLICT_CODE = "SECURE_DEVICE_IDENTITY_CONFLICT";
export const SECURE_DEVICE_IDENTITY_CONFLICT_MESSAGE =
  "معرّف هذا الجهاز مرتبط بمفتاح آخر. استعد الهوية الأصلية بمفتاحها الخاص أو سجّل هوية جديدة بمعرّف جهاز جديد صراحةً. لا تحذف المفتاح الحالي أو تُلغِ الأجهزة تلقائياً. · Cet identifiant appartient à une autre clé. Restaurez l’identité privée d’origine ou inscrivez explicitement un nouvel appareil avec un nouvel identifiant. Ne supprimez aucune clé et ne révoquez aucun appareil automatiquement.";

export class SecureDeviceRegistrationError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly terminal: boolean,
  ) {
    super(message);
    this.name = "SecureDeviceRegistrationError";
  }
}

export interface RegisteredSecureDevice {
  deviceId: string;
  publicKey: JsonWebKey;
  fingerprint: string;
}

type PendingRegistration = {
  controller: AbortController;
  promise: Promise<RegisteredSecureDevice>;
};

// Registration is intentionally cached only while a request is in flight.
// This collapses Messenger/direct-call/group-call races without suppressing a
// later PUT heartbeat. Account IDs are part of the key and are never shared.
const pendingByAccount = new Map<number, PendingRegistration>();

async function registrationError(response: Response): Promise<SecureDeviceRegistrationError> {
  let body: { error?: unknown; message?: unknown; code?: unknown } = {};
  try {
    body = await response.json() as typeof body;
  } catch { /* An empty/non-JSON failure still gets a typed error. */ }
  const capacity = response.status === 409 &&
    (body.code === SECURE_DEVICE_CAPACITY_CODE ||
      (typeof body.error === "string" && /device limit|capacity/i.test(body.error)));
  const identityConflict = response.status === 409 && body.code === SECURE_DEVICE_IDENTITY_CONFLICT_CODE;
  const detail = typeof body.error === "string"
    ? body.error
    : typeof body.message === "string" ? body.message : "";
  return new SecureDeviceRegistrationError(
    identityConflict ? SECURE_DEVICE_IDENTITY_CONFLICT_MESSAGE :
      capacity ? SECURE_DEVICE_CAPACITY_MESSAGE : (detail || "جاري المحاولة..."),
    response.status,
    typeof body.code === "string" ? body.code : capacity ? SECURE_DEVICE_CAPACITY_CODE : "SECURE_DEVICE_REGISTRATION_FAILED",
    capacity || identityConflict,
  );
}

export function registerSecureDevice(userId: number): Promise<RegisteredSecureDevice> {
  const existing = pendingByAccount.get(userId);
  if (existing) return existing.promise;

  const controller = new AbortController();
  const promise = (async () => {
    const identity = await ensureDeviceIdentity(userId);
    // Server/network hiccups (HTTP 5xx, dropped connection) are retried quietly
    // in the background; the detail goes to the console, never to the citizen.
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 1500 * attempt));
      if (controller.signal.aborted) break;
      try {
        const response = await fetch(apiPath("/api/messages/e2e/key"), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceId: identity.deviceId, publicKey: identity.publicKey }),
          credentials: "include",
          signal: controller.signal,
        });
        if (response.ok) return identity;
        const failure = await registrationError(response);
        if (failure.terminal || response.status < 500) throw failure;
        console.warn("[e2ee] registration retry:", response.status);
        lastError = failure;
      } catch (error) {
        if (error instanceof SecureDeviceRegistrationError && (error.terminal || error.status < 500)) throw error;
        if (controller.signal.aborted) throw error;
        console.warn("[e2ee] registration retry:", error);
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("registration failed");
  })().finally(() => {
    if (pendingByAccount.get(userId)?.promise === promise) pendingByAccount.delete(userId);
  });
  pendingByAccount.set(userId, { controller, promise });
  return promise;
}

/** Abort only this authenticated account's in-flight request on logout/switch. */
export function clearSecureDeviceRegistration(userId: number): void {
  const pending = pendingByAccount.get(userId);
  if (!pending) return;
  pendingByAccount.delete(userId);
  pending.controller.abort();
}

export function isTerminalSecureDeviceError(error: unknown): error is SecureDeviceRegistrationError {
  return error instanceof SecureDeviceRegistrationError && error.terminal;
}

// ── Automatic, self-healing registration ─────────────────────────────────────
// The citizen never sees or triggers this. A failed attempt is logged (console +
// server) and retried with backoff, and again on focus / back-online / tab-visible.
const RETRY_DELAYS_MS = [0, 2_000, 5_000, 15_000, 45_000, 120_000, 300_000];

function reportRegistrationFailure(error: unknown, attempt: number): void {
  const status = error instanceof SecureDeviceRegistrationError ? error.status : 0;
  const name = error instanceof Error ? error.name : "unknown";
  const message = error instanceof Error ? error.message.slice(0, 120) : "";
  console.warn("[e2ee] auto-registration failed", { attempt, status, name, message });
  try {
    void fetch(apiPath("/api/messages/e2e/registration-report"), {
      method: "POST", credentials: "include", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attempt, status, name, message }),
    }).catch(() => {});
  } catch { /* reporting must never break the app */ }
}

export function startSecureDeviceKeeper(userId: number): () => void {
  let stopped = false;
  let running = false;
  let lastOk = 0;
  const run = async () => {
    if (stopped || running || Date.now() - lastOk < 30_000) return;
    running = true;
    try {
      for (let attempt = 0; attempt < RETRY_DELAYS_MS.length && !stopped; attempt++) {
        if (RETRY_DELAYS_MS[attempt]) await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
        if (stopped) return;
        try { await registerSecureDevice(userId); lastOk = Date.now(); return; }
        catch (error) {
          reportRegistrationFailure(error, attempt);
          if (isTerminalSecureDeviceError(error)) return;
        }
      }
    } finally { running = false; }
  };
  const onWake = () => { if (document.visibilityState !== "hidden") void run(); };
  void run();
  window.addEventListener("online", onWake);
  window.addEventListener("focus", onWake);
  document.addEventListener("visibilitychange", onWake);
  return () => {
    stopped = true;
    window.removeEventListener("online", onWake);
    window.removeEventListener("focus", onWake);
    document.removeEventListener("visibilitychange", onWake);
  };
}
