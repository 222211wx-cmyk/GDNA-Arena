import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { CertificationsButton } from "./certifications-button";

const state = vi.hoisted(() => ({ user: null as null | { isAdmin?: boolean } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock("@/contexts/LangContext", () => ({
  useLang: () => ({ lang: "en", t: (k: string) => k }),
}));
afterEach(cleanup);

describe("admin-only certifications icon", () => {
  it.each([[null], [{ isAdmin: false }]])("is hidden for %j", user => {
    state.user = user;
    render(<CertificationsButton />);
    expect(screen.queryByTestId("nav-certifications")).toBeNull();
  });
  it("shows for admins and opens the certifications", () => {
    state.user = { isAdmin: true };
    render(<CertificationsButton />);
    fireEvent.click(screen.getByTestId("nav-certifications"));
    expect(screen.getAllByText("✓ ISO 27001", { exact: false }).length).toBeGreaterThan(0);
  });
});
