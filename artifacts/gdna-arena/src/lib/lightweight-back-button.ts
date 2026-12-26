import { tokens } from "@workspace/gdna-ds/tokens";
import { mountNavArrows } from "./nav-arrows";

/** The non-React shells reserve a top row so the arrows never sit on their content. */
export function mountLightweightBackButton() {
  mountNavArrows();
  if (document.getElementById("global-navigation")) return;
  const height = "calc(44px + env(safe-area-inset-top, 0px))";
  document.documentElement.style.setProperty("--arena-navigation-height", height);
  const bar = document.createElement("div");
  bar.id = "global-navigation";
  bar.setAttribute("aria-hidden", "true");
  Object.assign(bar.style, {
    position: "fixed", top: "0", left: "0", right: "0", zIndex: "50", height,
    background: tokens.color.dark.background,
  });
  // Fixed media shells reserve this row explicitly; normal content flows below it.
  const spacer = document.createElement("div");
  spacer.style.height = height;
  spacer.setAttribute("aria-hidden", "true");
  document.body.prepend(spacer, bar);
}
