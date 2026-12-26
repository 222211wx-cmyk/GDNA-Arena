/** Per-device ringtone preference. A user's own song never leaves the device. */
export const RINGTONES = ["classic", "chime", "marimba", "phone", "custom"] as const;
export type RingtoneChoice = (typeof RINGTONES)[number];

const KEY = "ga.ringtone";
export const MAX_RINGTONE_BYTES = 8 * 1024 * 1024;

export function ringtoneChoice(): RingtoneChoice {
  try {
    const value = localStorage.getItem(KEY) as RingtoneChoice;
    return RINGTONES.includes(value) ? value : "classic";
  } catch {
    return "classic";
  }
}

export function setRingtoneChoice(value: RingtoneChoice): void {
  try { localStorage.setItem(KEY, value); } catch { /* private mode */ }
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("ga-ringtone", 1);
    open.onupgradeneeded = () => { open.result.createObjectStore("files"); };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction("files", mode);
      const request = run(transaction.objectStore("files"));
      transaction.oncomplete = () => { open.result.close(); resolve(request.result); };
      transaction.onerror = transaction.onabort = () => { open.result.close(); reject(transaction.error); };
    };
  });
}

export async function saveCustomRingtone(file: Blob): Promise<void> {
  await withStore("readwrite", store => store.put(file, "custom"));
}

export async function loadCustomRingtone(): Promise<Blob | undefined> {
  return withStore<Blob | undefined>("readonly", store => store.get("custom"));
}
