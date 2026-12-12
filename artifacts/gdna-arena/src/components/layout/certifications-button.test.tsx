import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CertificationsButton } from "./certifications-button";

const state = vi.hoisted(() => ({ user: null as null | { isAdmin?: boolean } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock("@/contexts/LangContext", () => ({ useLang: () => ({ lang: "en", t: (k: string) => k }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function open() {
  state.user = { isAdmin: true };
  render(<CertificationsButton />);
  fireEvent.click(screen.getByTestId("nav-certifications"));
}

describe("admin-only certifications shield", () => {
  it.each([[null], [{ isAdmin: false }]])("is hidden for %j", user => {
    state.user = user;
    render(<CertificationsButton />);
    expect(screen.queryByTestId("nav-certifications")).toBeNull();
  });

  it("shows nothing until the password is entered, then lists them", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ certifications: ["GDPR", "ISO 27001"] }), { status: 200 })));
    open();
    expect(screen.queryByTestId("certifications-list")).toBeNull();
    fireEvent.change(screen.getByTestId("certifications-password"), { target: { value: "right" } });
    fireEvent.click(screen.getByTestId("certifications-submit"));
    await waitFor(() => expect(screen.getByTestId("certifications-list")).toBeTruthy());
    expect(screen.getByText("✓ ISO 27001")).toBeTruthy();
  });

  it("shows 'Wrong password' and no list on a 401", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "x" }), { status: 401 })));
    open();
    fireEvent.change(screen.getByTestId("certifications-password"), { target: { value: "bad" } });
    fireEvent.click(screen.getByTestId("certifications-submit"));
    await waitFor(() => expect(screen.getByTestId("certifications-error").textContent).toBe("Wrong password"));
    expect(screen.queryByTestId("certifications-list")).toBeNull();
  });
});
