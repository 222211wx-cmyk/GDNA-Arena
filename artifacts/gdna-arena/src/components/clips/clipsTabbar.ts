// Persistent bottom tab bar: Accueil, Clips, Recherche, Boîte de réception
// (unread badge), Profil (avatar). Shared by the feed and /profil.

import { clipsIcons } from "./clipsIcons";

const BASE = import.meta.env.BASE_URL;

export type TabKey = "home" | "clips" | "search" | "inbox" | "profile";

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
  const inbox = link("inbox", "Boîte de réception", `${BASE}messages`, clipsIcons.navInbox(active === "inbox"));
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
