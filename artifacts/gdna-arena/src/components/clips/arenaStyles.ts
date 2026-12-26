// Arena-Clips layout. Everything is scoped under .ac and resets the page-wide
// button/input/section/video rules that clip-entry injects.
export const arenaCss = `
.ac{position:fixed;inset:0;z-index:40;background:#000;color:#fff;direction:ltr;overflow:hidden;font-size:14px;line-height:1.35;-webkit-tap-highlight-color:transparent}
.ac *{box-sizing:border-box}
.ac button{font:inherit;color:inherit;background:none;border:0;border-radius:0;padding:0;margin:0;font-weight:400;cursor:pointer}
.ac button:disabled{opacity:.5}
.ac a{color:inherit;text-decoration:none}
.ac input,.ac textarea{font:inherit;color:#fff;background:#1c1c1f;border:1px solid #333;border-radius:10px;padding:10px 12px;margin:0;min-width:0}
.ac h2,.ac p{margin:0}
.ac svg{width:24px;height:24px;display:block}
.ac-feed{position:absolute;inset:0 0 64px;overflow-y:scroll;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}
.ac-feed::-webkit-scrollbar{display:none}
.ac-slide{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:#000}
.ac-slide img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ac-slide video{position:absolute;inset:0;width:100%;height:100%;max-block-size:none;object-fit:cover;background:transparent;cursor:pointer}
.ac-bigplay{position:absolute;left:50%;top:calc(50% - 32px);transform:translate(-50%,-50%);z-index:4;width:76px;height:76px;border-radius:50%!important;background:rgba(0,0,0,.55)!important;display:grid;place-items:center}
.ac-bigplay svg{width:36px;height:36px;margin-left:4px}
.ac-chrome{position:absolute;inset:0;pointer-events:none;z-index:3;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.ac-chrome button,.ac-chrome a{pointer-events:auto}
.ac-chrome svg{filter:drop-shadow(0 1px 3px rgba(0,0,0,.7))}
.ac-top{position:absolute;left:0;right:0;top:env(safe-area-inset-top);height:44px;display:flex;align-items:center;gap:6px;padding:0 8px}
.ac-title{flex:1;text-align:center;color:#facc15!important;font-size:13px!important;font-weight:800!important;border-bottom:2px solid #facc15!important;height:30px;display:grid;place-items:center}
.ac button.ac-dot,.ac a.ac-dot{width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.45);display:grid;place-items:center;flex:none}
.ac .ac-dot svg{width:18px;height:18px}
.ac-slot{width:32px;height:32px;flex:none}
.ac button.ac-amber{background:#facc15;color:#000;text-shadow:none}
.ac-amber svg{filter:none!important}
.ac-left{position:absolute;left:12px;top:calc(env(safe-area-inset-top) + 60px);display:flex;flex-direction:column;gap:22px}
.ac-left .ac-dot svg{width:20px;height:20px}
.ac button[aria-pressed=true].ac-fav{color:#facc15}
.ac-fav[aria-pressed=true] svg{fill:#facc15}
.ac-gold{color:#facc15!important}
.ac-topright{position:absolute;right:12px;top:calc(env(safe-area-inset-top) + 60px);display:flex;gap:16px}
.ac-sound{position:absolute;right:12px;top:calc(env(safe-area-inset-top) + 108px)}
.ac-sound.ac-blocked{animation:ac-pulse 1.4s ease-in-out infinite}
@keyframes ac-pulse{50%{box-shadow:0 0 0 7px rgba(250,204,21,.35)}}
.ac-rail{position:absolute;right:10px;bottom:178px;display:flex;flex-direction:column;gap:14px;align-items:center}
.ac-act{width:44px;display:flex!important;flex-direction:column;align-items:center;gap:2px;font-size:11px!important;font-weight:700!important}
.ac-act.ac-like[aria-pressed=true]{color:#ef4444}
.ac-like[aria-pressed=true] svg,.ac-save[aria-pressed=true] svg{fill:currentColor}
.ac-act.ac-save[aria-pressed=true]{color:#facc15}
.ac-caption{position:absolute;left:12px;right:64px;bottom:184px;max-height:2.7em;overflow:hidden;text-align:start;unicode-bidi:plaintext;overflow-wrap:anywhere}
.ac-creator{position:absolute;left:12px;right:70px;bottom:132px;display:flex;align-items:center;gap:8px;min-width:0}
.ac-avatar{width:40px;height:40px;border-radius:50%;border:2px solid #fff;background:#3f3f46;display:grid;place-items:center;overflow:hidden;flex:none;font-weight:700}
.ac-avatar img{width:100%;height:100%;object-fit:cover}
.ac-who{min-width:0;display:flex;flex-direction:column}
.ac-name{font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-handle{font-size:12px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac button.ac-follow{flex:none;border:1px solid #fff;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700}
.ac button.ac-follow[aria-pressed=true]{background:#fff;color:#000;text-shadow:none}
.ac-trash{position:absolute;left:12px;bottom:80px}
.ac-mini{position:absolute;left:56px;right:56px;bottom:84px;display:flex;flex-wrap:wrap;justify-content:center;gap:4px}
.ac-mini a{background:#111;border:1px solid #333;border-radius:20px;padding:8px 7px;font-size:11px;font-weight:700;color:#fff!important;white-space:nowrap;text-shadow:none}
@media (max-width:379px){.ac-mini{left:48px;right:46px;gap:2px}}
@media (max-width:339px){.ac-mini a{font-size:9.5px;padding:8px 4px}}
.ac-views{position:absolute;right:12px;bottom:68px;background:rgba(0,0,0,.45);border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
.ac-nav{position:absolute;left:0;right:0;bottom:0;height:64px;background:#000;border-top:1px solid #222;display:grid;grid-template-columns:repeat(5,1fr);direction:rtl;z-index:5}
.ac-nav>*{display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px!important;color:#a1a1aa!important;position:relative;min-width:0}
.ac-nav>[aria-current=page]{color:#facc15!important;font-weight:700!important}
.ac-badge{position:absolute;top:6px;left:50%;margin-left:6px;min-width:16px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:700;padding:0 4px;text-align:center}
.ac-state{position:absolute;inset:0 0 64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;z-index:2}
.ac button.ac-btn,.ac a.ac-btn{background:#facc15;color:#000;border-radius:999px;padding:10px 18px;font-weight:700;text-align:center}
.ac-backdrop{position:absolute;inset:0;z-index:20;background:rgba(0,0,0,.55);display:flex;align-items:flex-end}
.ac-sheet{width:100%;max-height:75%;overflow-y:auto;background:#111113;border-radius:18px 18px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
.ac-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:800}
.ac button.ac-row,.ac a.ac-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:12px;border-radius:12px;background:#1c1c1f;text-align:start;unicode-bidi:plaintext}
.ac button.ac-row[aria-pressed=true]{background:#facc15;color:#000;font-weight:700}
.ac button.ac-row.ac-danger{color:#f87171}
.ac-shares{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ac-shares>a{justify-content:center!important}
.ac-form{display:flex;gap:8px}
.ac-form input{flex:1}
.ac-comment{background:#1c1c1f;border-radius:12px;padding:8px 12px;overflow-wrap:anywhere}
.ac-comment b{display:block;font-size:12px;color:#facc15}
.ac-muted{color:#a1a1aa}
.ac-toast{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 52px);z-index:30;background:#fff;color:#000;border-radius:999px;padding:8px 16px;font-weight:700;max-width:90%;text-align:center}
.ac.ac-light .ac-nav{background:#fff;border-top-color:#e4e4e7}
.ac.ac-light .ac-nav>*{color:#52525b!important}
.ac.ac-light .ac-nav>[aria-current=page]{color:#a16207!important}
.ac.ac-light button.ac-dot:not(.ac-amber),.ac.ac-light a.ac-dot:not(.ac-amber){background:rgba(255,255,255,.92);color:#111;text-shadow:none}
.ac.ac-light .ac-dot svg{filter:none}
.ac.ac-light button.ac-dot.ac-gold{color:#a16207!important}
.ac.ac-light button.ac-fav[aria-pressed=true]{color:#a16207}
.ac.ac-light .ac-mini a{background:#fff;border-color:#d4d4d8;color:#111!important}
.ac.ac-light .ac-sheet{background:#fff;color:#18181b}
.ac.ac-light button.ac-row,.ac.ac-light a.ac-row,.ac.ac-light .ac-comment{background:#f4f4f5;color:#18181b}
.ac.ac-light button.ac-row[aria-pressed=true]{background:#facc15;color:#000}
.ac.ac-light button.ac-row.ac-danger{color:#dc2626}
.ac.ac-light input,.ac.ac-light textarea{background:#fff;color:#18181b;border-color:#d4d4d8}
.ac.ac-light .ac-comment b{color:#a16207}
.ac.ac-light .ac-muted{color:#52525b}
.ac.ac-light .ac-toast{background:#18181b;color:#fff}
body.ac-on .cs-bar{display:none!important}
body.ac-on .cs-bar.ac-show{display:grid!important;padding-inline:48px}
body.ac-on .cs-bar form.cs-row{flex-wrap:wrap}
body.ac-on .cs-bar input[type=search]{flex:1 0 100%}
`;
