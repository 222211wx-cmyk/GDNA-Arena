import { describe, expect, it } from "vitest";
import { COMM_HUB_COPY, hubText } from "../../i18n/comm-hub-copy";
import { buildTabbar } from "./clipsTabbar";

describe("Messages et Appels tab", () => {
  it("has the same keys in every language", () => {
    const keys = Object.keys(COMM_HUB_COPY.fr).sort();
    for (const lang of ["ar", "en", "es", "de"] as const) expect(Object.keys(COMM_HUB_COPY[lang]).sort()).toEqual(keys);
    expect(hubText("fr", "title")).toBe("Messages et Appels");
  });
  it("replaces the inbox tab and links to the hub", () => {
    const { nav } = buildTabbar(null, { onNotif: () => {} });
    expect(nav.querySelector('[data-nav="inbox"]')).toBeNull();
    for (const key of ["home", "clips", "friends", "market", "notif", "profile"]) expect(nav.querySelector(`[data-nav="${key}"]`)).not.toBeNull();
    expect(nav.querySelector('[data-nav="comms"]')?.getAttribute("href")).toMatch(/messages-calls$/);
  });
});
