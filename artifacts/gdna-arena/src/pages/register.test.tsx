import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Register from "./register";

const register = vi.fn(async () => {});
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, register }) }));
vi.mock("@/contexts/LangContext", () => ({ useLang: () => ({ lang: "en" }) }));
vi.mock("wouter", () => ({
  Redirect: () => null,
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
  useLocation: () => ["/register", vi.fn()],
  useSearch: () => "",
}));

afterEach(() => { cleanup(); register.mockClear(); });

describe("Register", () => {
  it("asks only for full name, e-mail and password", () => {
    render(<Register />);
    expect(document.querySelectorAll("input")).toHaveLength(3);
    expect(screen.getByTestId("signup-name")).toBeVisible();
    expect(screen.getByTestId("signup-email")).toBeVisible();
    expect(screen.getByTestId("signup-password")).toBeVisible();
  });

  it("rejects a short password without calling the server, then submits valid input", async () => {
    render(<Register />);
    fireEvent.change(screen.getByTestId("signup-name"), { target: { value: "Youssef El Amrani" } });
    fireEvent.change(screen.getByTestId("signup-email"), { target: { value: "y@example.com" } });
    fireEvent.change(screen.getByTestId("signup-password"), { target: { value: "short" } });
    fireEvent.click(screen.getByTestId("signup-submit"));
    expect(screen.getByTestId("signup-error")).not.toBeEmptyDOMElement();
    expect(register).not.toHaveBeenCalled();
    fireEvent.change(screen.getByTestId("signup-password"), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByTestId("signup-submit"));
    await waitFor(() => expect(register).toHaveBeenCalledWith("Youssef El Amrani", "y@example.com", "longenough1"));
  });
});
