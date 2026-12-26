import { mountNavArrows } from "./lib/nav-arrows";

// Always start at the top on load: never restore a previous scroll position.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";


const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const rawRoute = window.location.pathname.slice(base.length) || "/";
const route = rawRoute.length > 1 ? rawRoute.replace(/\/+$/, "") : rawRoute;
const clipCode = route.match(/^\/clip\/(HELX-\d{6})$/)?.[1] ?? route.match(/^\/clips\/([1-9]\d*)$/)?.[1];
const isLibraryRoute = /^\/clips\/[A-Da-d](?:\/GDNA-CLIPS-[A-Da-d]-\d{4,})?$/i.test(route);
const isClipRoute = ["/cli", "/clip", "/clips", "/profil", "/boite", "/publier", "/publish"].includes(route);

function showClipStartupError() {
  showStartupError("تعذر تشغيل صفحة الكليبز. تحقق من الاتصال وحاول مجدداً.", "clip");
}

function showStartupError(messageText: string, surface: string) {
  const root = document.getElementById("root");
  if (!root) return;
  root.innerHTML = "";
  const main = document.createElement("main");
  main.dir = "rtl";
  main.setAttribute("data-testid", `${surface}-startup-error`);
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent = messageText;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.setAttribute("data-testid", `${surface}-startup-retry`);
  retry.textContent = "إعادة المحاولة";
  retry.addEventListener("click", () => window.location.reload());
  main.append(message, retry);
  root.append(main);
}

mountNavArrows(); // ‹ › on every screen

// GDNA Lite was removed: old /lite links go straight to the full app.
if (route === "/lite" || route.startsWith("/lite/")) {
  window.location.replace(`${base}/`);
} else if (clipCode) {
  void import("./clip-player-entry").then(module => module.renderClipPlayer(clipCode)).catch(showClipStartupError);
} else if (isLibraryRoute) {
  void import("./clip-library-entry").catch(showClipStartupError);
} else if (isClipRoute) {
  void import("./clip-entry").catch(showClipStartupError);
} else {
  void import("./app-entry").catch(error => {
    console.error("Application startup failed", error);
    showStartupError("تعذر تحميل الصفحة. تحقق من الاتصال واضغط إعادة المحاولة. لن تُحذف رسائلك أو مفاتيح التشفير.", "app");
  });
}
