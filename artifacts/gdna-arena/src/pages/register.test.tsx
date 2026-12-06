import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Register from "./register";

const authV2 = vi.fn(async () => ({ status: "ok" }));
vi.mock("@/contexts/AuthContext", () => ({
  AuthApiError: class extends Error { constructor(readonly code: string) { super(code); } },
  useAuth: () => ({ user: null, authV2 }),
}));
vi.mock("wouter", () => ({
  Redirect: () => null,
  useLocation: () => ["/register", vi.fn()],
  useSearch: () => "",
}));

afterEach(() => { cleanup(); authV2.mockClear(); });

describe("Register", () => {
  it("shows exactly name, email and password: no Google, no phone, no date, no code", () => {
    render(<Register />);
    expect(document.querySelectorAll("input")).toHaveLength(3);
    expect(screen.queryByTestId("google-button")).toBeNull();
    expect(screen.queryByTestId("auth-phone-number")).toBeNull();
    expect(screen.queryByTestId("dob-day")).toBeNull();
  });

  it("creates the account with one request and no code step", async () => {
    render(<Register />);
    fireEvent.change(screen.getByTestId("signup-name"), { target: { value: "Amina Test" } });
    fireEvent.change(screen.getByTestId("signup-email"), { target: { value: "amina@example.com" } });
    fireEvent.change(screen.getByTestId("signup-password"), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByTestId("signup-submit"));
    await waitFor(() => expect(authV2).toHaveBeenCalledWith("register", { name: "Amina Test", email: "amina@example.com", password: "longenough1" }));
  });

  it("rejects a short password without calling the server", () => {
    render(<Register />);
    fireEvent.change(screen.getByTestId("signup-name"), { target: { value: "Amina Test" } });
    fireEvent.change(screen.getByTestId("signup-email"), { target: { value: "amina@example.com" } });
    fireEvent.change(screen.getByTestId("signup-password"), { target: { value: "short" } });
    fireEvent.click(screen.getByTestId("signup-submit"));
    expect(authV2).not.toHaveBeenCalled();
    expect(screen.getByTestId("signup-error")).not.toHaveTextContent("");
  });

  it("eye button shows and hides the password", () => {
    render(<Register />);
    const input = screen.getByTestId("signup-password");
    expect(input).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByTestId("signup-password-eye"));
    expect(input).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByTestId("signup-password-eye"));
    expect(input).toHaveAttribute("type", "password");
  });
});
