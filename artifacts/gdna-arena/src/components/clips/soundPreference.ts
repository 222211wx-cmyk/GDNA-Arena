// One saved sound choice: on the account when signed in, on the device otherwise.
// Only an explicit press of the sound control changes it — a browser forcing a
// muted start never does.
const BASE = import.meta.env.BASE_URL;
const KEY = "gdna_clips_sound";

function stored(): boolean | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "on" ? true : value === "off" ? false : null;
  } catch { return null; }
}
function store(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
}
function saveToAccount(on: boolean) {
  void fetch(`${BASE}api/clips/preferences`, {
    method: "PUT", credentials: "include", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sound: on }),
  }).catch(() => {});
}

export function createSoundPreference(onChange: () => void) {
  let wanted = stored() ?? true;
  let signedIn = false;
  let chosenHere = false;
  return {
    get wanted() { return wanted; },
    set(on: boolean) {
      wanted = on;
      chosenHere = true;
      store(on);
      if (signedIn) saveToAccount(on);
      onChange();
    },
    /** Signed in: the account's saved choice wins; an account without one takes the device's. */
    async syncAccount() {
      signedIn = true;
      if (chosenHere) return saveToAccount(wanted);
      try {
        const response = await fetch(`${BASE}api/clips/preferences`, { credentials: "include", cache: "no-store" });
        if (!response.ok || chosenHere) return;
        const { sound } = (await response.json()) as { sound?: boolean | null };
        if (typeof sound === "boolean") {
          wanted = sound;
          store(sound);
          onChange();
        } else {
          const device = stored();
          if (device !== null) saveToAccount(device);
        }
      } catch { /* offline: the device choice stands */ }
    },
  };
}
