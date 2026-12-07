// Persistent bottom tab bar: Accueil, Clips, Recherche, Messages et Appels
// (unread badge), Profil (avatar). Shared by the feed and /profil.

import { getInstallLang } from "../../lib/section-install";
import { hubText } from "../../i18n/comm-hub-copy";
import { clipsIcons } from "./clipsIcons";

const BASE = import.meta.env.BASE_URL;

export type TabKey = "home" | "clips" | "search" | "comms" | "profile";

function tab(tag: "a" | "button", key: TabKey, label: string, iconHtml: string, active: boolean) {
  const node = document.createElement(tag);
  node.className = "clips-nav-item clips-badge-host";
  node.dataset.nav = key;
  node.dataset.active = String(active);
  node.setAttribute("aria-label", label);
  if (tag === "button") (node as HTMLButtonElement).type = "button";
  node.innerHTML = iconHtml;
  const text = document.createElement("span");
  text.className = "clips-nav-label";
  text.textContent = label;
  node.append(text);
  return node;
}

export function buildTabbar(
  active: TabKey | null,
  opts: { onSearch: () => void; avatarUrl?: string | null },
) {
  const nav = document.createElement("nav");
  nav.className = "clips-bottomnav";
  nav.setAttribute("aria-label", "Navigation principale");
  const link = (key: TabKey, label: string, href: string, icon: string) => {
    const a = tab("a", key, label, icon, active === key) as HTMLAnchorElement;
    a.href = href;
    return a;
  };
  const home = link("home", "Accueil", `${BASE}`, clipsIcons.navHome(active === "home"));
  const clips = link("clips", "Clips", `${BASE}cli`, clipsIcons.navClips(active === "clips"));
  const search = tab("button", "search", "Recherche", clipsIcons.navSearch(active === "search"), active === "search") as HTMLButtonElement;
  search.addEventListener("click", opts.onSearch);
  // One section for conversations, calls and contacts (replaces the single inbox entry); named in the user's language.
  const inbox = link("comms", hubText(getInstallLang(), "title"), `${BASE}messages-calls`, clipsIcons.navComms(active === "comms"));
  const profile = link("profile", "Profil", `${BASE}profil`, clipsIcons.navUser(active === "profile"));
  if (opts.avatarUrl) {
    const img = document.createElement("img");
    img.className = "clips-nav-avatar";
    img.alt = "";
    img.src = opts.avatarUrl;
    profile.querySelector("svg")?.replaceWith(img);
  }
  nav.append(home, clips, search, inbox, profile);
  return { nav, inbox, profile };
}
