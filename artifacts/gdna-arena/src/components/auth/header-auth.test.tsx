import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route, Router, Switch } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LangProvider } from "@/contexts/LangContext";
import { AuthHeaderControls } from "@/components/layout/auth-header-controls";
import Gate from "@/pages/gate";
import Login from "@/pages/login";

vi.mock("@/contexts/AuthContext", () => ({
  AuthApiError: class extends Error {},
  useAuth: () => ({ user: null, loading: false, logout: vi.fn(), authV2: vi.fn() }),
}));

vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
window.scrollTo = vi.fn();
afterEach(cleanup);

function mount(path: string) {
  const [pathname, query = ""] = path.split("?");
  const { hook, searchHook } = memoryLocation({ path: pathname, searchPath: query });
  return render(
    <Router hook={hook} searchHook={searchHook}>
      <LangProvider>
        <AuthHeaderControls />
        <Switch>
          <Route path="/" component={Gate} />
          <Route path="/login"><Login /></Route>
        </Switch>
      </LangProvider>
    </Router>,
  );
}
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
function expectForm(mode: "login" | "signup") {
  const panel = screen.getByTestId("auth-panel");
  const field = mode === "signup" ? screen.getByTestId("signup-name") : document.getElementById("auth-identifier")!;
  expect(panel).toContainElement(field);
  expect(screen.getByTestId("header-login")).toHaveAttribute("aria-expanded", String(mode === "login"));
  expect(screen.getByTestId("header-signup")).toHaveAttribute("aria-expanded", String(mode === "signup"));
  expect(field).toHaveFocus();
  // First thing on the page: above the hero text and the section cards, and not in a dialog.
  for (const below of [screen.getByRole("heading", { level: 1 }), screen.getByTestId("door-amis")]) {
    expect(panel.compareDocumentPosition(below) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getAllByTestId("auth-panel")).toHaveLength(1);
}

describe.each(["/", "/login"])("header auth buttons from %s", path => {
  it("opens the requested form at the top and switches in place", () => {
    mount(path);
    expect(screen.queryByTestId("auth-panel")).toBeNull();
    click("header-signup");
    expectForm("signup");
    click("header-login");
    expectForm("login");
    expect(screen.queryByTestId("signup-form")).toBeNull();
    click("header-signup");
    expectForm("signup");
    click("auth-panel-close");
    expect(screen.queryByTestId("auth-panel")).toBeNull();
    for (const id of ["header-login", "header-signup"]) expect(screen.getByTestId(id)).toHaveAttribute("aria-expanded", "false");
  });
});

describe.each(["login", "signup"] as const)("loading /login?mode=%s directly, as after a reload", mode => {
  it("opens that form and focuses the first field without scrolling to it", () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    mount(`/login?mode=${mode}`);
    expectForm(mode);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
  });
});

describe("header auth buttons with the panel already open", () => {
  it("keeps what was typed and refocuses when the same button is clicked again", () => {
    mount("/login");
    click("header-signup");
    fireEvent.change(screen.getByTestId("signup-name"), { target: { value: "Amina" } });
    screen.getByTestId("signup-name").blur();
    click("header-signup");
    expect(screen.getByTestId("signup-name")).toHaveValue("Amina");
    expect(screen.getByTestId("signup-name")).toHaveFocus();
  });

  it("brings the requested form back after the citizen moved to another step", () => {
    mount("/login?mode=signup");
    fireEvent.click(screen.getByText(/لديك حساب|Already|Déjà/));
    expect(screen.queryByTestId("signup-form")).toBeNull();
    click("header-signup");
    expectForm("signup");
  });

  it("switches mode on a sign-in-only visit without losing the return path", () => {
    mount("/login?next=%2Frecovery-phone");
    click("header-signup");
    expect(screen.getByTestId("signup-form")).toBeInTheDocument();
    click("header-login");
    expect(screen.getByTestId("auth-login-email")).toBeInTheDocument();
    expect(screen.queryByTestId("door-amis")).toBeNull();
  });
});

describe("home page login link", () => {
  it("arrives with the login form open", () => {
    mount("/");
    click("gate-login");
    expectForm("login");
  });
});
