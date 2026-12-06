// Entry point to Clips Plus (/clips/plus) on the light Clips page. Appends one floating link; nothing existing is touched.
const ID = "clips-plus-open";
function mount(): void {
  if (document.getElementById(ID)) return;
  const a = document.createElement("a");
  a.id = ID;
  a.href = "/clips/plus";
  a.dataset.testid = "clips-plus-open";
  a.textContent = "Clips Plus";
  a.style.cssText = "position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 64px);z-index:2147483000;padding:6px 12px;border-radius:999px;background:rgba(0,0,0,.65);color:#facc15;border:1px solid rgba(250,204,21,.5);font:700 12px system-ui,sans-serif;text-decoration:none";
  document.body.appendChild(a);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
else mount();
