// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error jsx module
import { loadContacts, loadPrivacy, contactsKey } from "./ContactSync";

describe("private contacts are per account", () => {
  beforeEach(() => localStorage.clear());
  it("another account on the same browser sees nothing", () => {
    localStorage.setItem(contactsKey(1), JSON.stringify([{ name: "A", tel: ["1"] }]));
    expect(loadContacts(1)).toHaveLength(1);
    expect(loadContacts(2)).toEqual([]);
    expect(loadContacts(null)).toEqual([]);
  });
  it("old shared key is not handed to any account", () => {
    localStorage.setItem("gdna.contacts", JSON.stringify([{ name: "X", tel: ["9"] }]));
    expect(loadContacts(5)).toEqual([]);
    expect(localStorage.getItem("gdna.contacts")).toBeNull();
    expect(localStorage.getItem("gdna.contacts.legacy-unassigned")).not.toBeNull();
  });
  it("privacy is per account", () => {
    localStorage.setItem("gdna.contactPrivacy.1", JSON.stringify({ personal: { phone: true } }));
    expect(loadPrivacy(1).personal.phone).toBe(true);
    expect(loadPrivacy(2).personal.phone).toBe(false);
  });
});
