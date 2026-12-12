import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PasswordInput } from "./ui-password-input";

afterEach(cleanup);

describe("PasswordInput", () => {
  it("hides the password by default and toggles with the eye", () => {
    render(<PasswordInput id="pw" aria-label="pw" defaultValue="secret" />);
    const input = screen.getByLabelText("pw") as HTMLInputElement;
    expect(input.type).toBe("password");
    fireEvent.click(screen.getByTestId("pw-eye"));
    expect(input.type).toBe("text");
    fireEvent.click(screen.getByTestId("pw-eye"));
    expect(input.type).toBe("password");
  });
});
