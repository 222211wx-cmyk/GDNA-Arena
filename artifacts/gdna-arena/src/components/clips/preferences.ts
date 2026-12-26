// Saved choices of the Clips screen (sound, theme, video quality): on the account
// when signed in, on the device otherwise. Only an explicit choice changes one —
// a browser forcing a muted start never does.
const BASE = import.meta.env.BASE_URL;

export type Theme = "dark" | "light";
export type Quality = "original" | "360";
type Choices = { sound: boolean; theme: Theme; quality: Quality };
type Name = keyof Choices;

const FALLBACK: Choices = { sound: true, theme: "dark", quality: "original" };
const NAMES: Name[] = ["sound", "theme", "quality"];
const VALID: { [K in Name]: (value: unknown) => value is Choices[K] } = {
  sound: (v): v is boolean => typeof v === "boolean",
  theme: (v): v is Theme => v === "dark" || v === "light",
  quality: (v): v is Quality => v === "original" || v === "360",
};
const KEY = (name: Name) => `gdna_clips_${name}`;

function stored<K extends Name>(name: K): Choices[K] | null {
  try {
    const raw = localStorage.getItem(KEY(name));
    const value = name === "sound" ? (raw === "on" ? true : raw === "off" ? false : null) : raw;
    return VALID[name](value) ? value : null;
  } catch { return null; }
}
function store<K extends Name>(name: K, value: Choices[K]) {
  try { localStorage.setItem(KEY(name), typeof value === "boolean" ? (value ? "on" : "off") : String(value)); }
  catch { /* private mode */ }
}
function saveToAccount(choices: Partial<Choices>) {
  void fetch(`${BASE}api/clips/preferences`, {
    method: "PUT", credentials: "include", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(choices),
  }).catch(() => {});
}

export function createPreferences(onChange: (name: Name) => void) {
  const values = Object.fromEntries(NAMES.map(name => [name, stored(name) ?? FALLBACK[name]])) as Choices;
  const chosenHere = new Set<Name>();
  let signedIn = false;
  function apply<K extends Name>(name: K, value: Choices[K]) {
    const changed = values[name] !== value;
    values[name] = value;
    store(name, value);
    if (changed) onChange(name);
  }
  return {
    get sound() { return values.sound; },
    get theme() { return values.theme; },
    get quality() { return values.quality; },
    set<K extends Name>(name: K, value: Choices[K]) {
      chosenHere.add(name);
      apply(name, value);
      if (signedIn) saveToAccount({ [name]: value });
    },
    /** Signed in: the account's saved choice wins; an account without one takes the device's. */
    async syncAccount() {
      signedIn = true;
      let account: Record<string, unknown> = {};
      try {
        const response = await fetch(`${BASE}api/clips/preferences`, { credentials: "include", cache: "no-store" });
        if (!response.ok) return;
        account = await response.json();
      } catch { return; /* offline: the device choices stand */ }
      const upload: Partial<Choices> = {};
      for (const name of NAMES) {
        const saved = account[name];
        if (!chosenHere.has(name) && VALID[name](saved)) apply(name, saved);
        else {
          const device = stored(name);
          if (device !== null) Object.assign(upload, { [name]: device });
        }
      }
      if (Object.keys(upload).length) saveToAccount(upload);
    },
  };
}
