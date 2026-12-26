// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://gdnaarena.app/login#reset-token=abc123" }
import { render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

afterEach(() => vi.unstubAllGlobals());

it("does not reload for shared sign-in after the reset form drops the token from the URL", async () => {
  const { pendingResetToken } = await import("@/lib/reset-link");
  expect(pendingResetToken()).toBe("abc123");
  window.history.replaceState(null, "", "/login"); // what AuthFlow does on mount
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
  let loading = true;
  const Probe = () => { loading = useAuth().loading; return null; };
  render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(loading).toBe(false));
  expect(sessionStorage.getItem("gdna_sso_pulled")).toBeNull();
});
