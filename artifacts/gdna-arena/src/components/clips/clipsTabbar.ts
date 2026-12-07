// Persistent bottom tab bar, icons only: Accueil, Clips, Amis, Boutique,
// Messages et Appels, Notifications (badge), Profil (avatar). Shared by the feed and /profil.

import { getInstallLang } from "../../lib/section-install";
import { hubText } from "../../i18n/comm-hub-copy";
import { clipsIcons } from "./clipsIcons";

const BASE = import.meta.env.BASE_URL;

export type TabKey = "home" | "clips" | "friends" | "market" | "comms" | "notif" | "profile";

function tab(tag: "a" | "button", key: TabKey, label: string, iconHtml: string, active: boolean) {
  const node = document.createElement(tag);
  node.className = "clips-nav-item clips-badge-host";
  node.dataset.nav = key;
  node.dataset.active = String(active);
  node.setAttribute("aria-label", label);
  if (tag === "button") (node as HTMLButtonElement).type = "button";
  node.innerHTML = iconHtml;
  return node;
}

export function buildTabbar(
  active: TabKey | null,
  opts: { onNotif: () => void; avatarUrl?: string | null },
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
  const friends = link("friends", "Amis", `${BASE}friends`, clipsIcons.navFriends(active === "friends"));
  const market = link("market", "Boutique", `${BASE}shop`, clipsIcons.navShop(active === "market"));
  // One icon (chat bubble + phone) for the combined Messages et Appels section, named in the user's language.
  const commsLabel = hubText(getInstallLang(), "title");
  const comms = link("comms", commsLabel, `${BASE}messages-calls`, clipsIcons.navComms(active === "comms"));
  comms.title = commsLabel;
  const notif = tab("button", "notif", "Notifications", clipsIcons.navBell(active === "notif"), active === "notif") as HTMLButtonElement;
  notif.addEventListener("click", opts.onNotif);
  const profile = link("profile", "Profil", `${BASE}profil`, clipsIcons.navUser(active === "profile"));
  if (opts.avatarUrl) {
    const img = document.createElement("img");
    img.className = "clips-nav-avatar";
    img.alt = "";
    img.src = opts.avatarUrl;
    profile.replaceChildren(img);
  }
  nav.append(home, clips, friends, market, comms, notif, profile);
  return { nav, notif, profile };
}
