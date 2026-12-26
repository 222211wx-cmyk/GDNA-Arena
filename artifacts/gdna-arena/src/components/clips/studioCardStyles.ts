/** The studio: one full-height screen on phones; everything else opens on demand. */
export const studioCardCss = `
.pub-sheet.studio{position:relative;width:100%;max-width:480px;height:100dvh;max-height:100dvh;margin:0 auto;padding:0 12px 12px;display:flex;flex-direction:column;gap:10px;overflow:hidden;background:#09090b;border:0;border-radius:0}
.studio button{background:#18181b;border:1px solid #27272a;color:#fff;border-radius:12px;padding:10px 12px}
.studio button[aria-pressed="true"]{background:#f59e0b;border-color:#f59e0b;color:#09090b}
.studio button:disabled{opacity:.5}
.studio[dir="rtl"]{direction:rtl}
.studio[dir="rtl"] header{direction:rtl}
.studio-head{display:flex;align-items:center;gap:8px;padding-block:10px;padding-inline:36px}
.studio-head h2{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;margin:0;text-align:center;font-size:14px;letter-spacing:.06em;color:#f59e0b;white-space:nowrap}
.studio .studio-head button{inline-size:42px;block-size:42px;flex:none;padding:0;border-radius:99px;font-size:18px}
.studio .studio-head .studio-back{inline-size:auto;block-size:44px;padding-inline:14px;display:flex;align-items:center;gap:6px;color:#38bdf8;font-size:15px;font-weight:700}
.studio-back i{font-style:normal;font-size:18px}
.studio-back i::before{content:"←"}
.studio[dir="rtl"] .studio-back i::before{content:"→"}
.studio .studio-title{display:flex;gap:8px;align-items:center;min-height:40px;text-align:start}
.studio-title span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.studio-stage{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;border-radius:16px;overflow:hidden}
.studio-drop{align-self:stretch;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;border:2px dashed #3f3f46;border-radius:16px;color:#a1a1aa;text-align:center;padding:16px}
.studio-drop.over{border-color:#f59e0b;background:#1c1606}
.studio .studio-import{background:#f59e0b;border-color:#f59e0b;color:#09090b;font-size:18px;padding:16px 36px}
.studio-frame{display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:0;container-type:size}
.studio-frame video{width:100%;height:100%;max-height:100%;object-fit:contain;background:#000}
.studio-frame video[data-aspect="9:16"]{width:min(100cqw,56.25cqh);height:min(100cqh,177.78cqw);object-fit:cover}
.studio-frame video[data-aspect="16:9"]{width:min(100cqw,177.78cqh);height:min(100cqh,56.25cqw);object-fit:cover}
.studio-status{margin:0;text-align:center;font-size:13px;color:#a1a1aa}
.studio-status:empty{display:none}
.studio-status[data-error="true"]{color:#f87171}
.studio .studio-publish{min-height:52px;background:#f59e0b;border-color:#f59e0b;color:#09090b;font-size:17px}
.studio .studio-publish:disabled{opacity:1;background:#27272a;border-color:#27272a;color:#71717a}
.studio-progress{position:relative;min-height:52px;border-radius:12px;background:#27272a;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;font-variant-numeric:tabular-nums}
.studio-progress i{position:absolute;inset-block:0;inset-inline-start:0;background:#b45309;transition:width .3s}
.studio-progress span{position:relative}
.studio-veil{position:absolute;inset:0;z-index:20;background:#000a;display:flex;flex-direction:column;justify-content:flex-end}
.studio-veil.center{justify-content:center;padding:16px}
.studio-panel{background:#111113;border:1px solid #3f3f46;border-radius:18px 18px 0 0;padding:14px;max-height:75%;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px}
.studio-panel>*{flex-shrink:0}
.center>.studio-panel{border-radius:18px;border-color:#f59e0b;max-height:100%}
.studio-panel header{display:flex;justify-content:space-between;align-items:center}
.studio-panel h3{margin:0;font-size:13px;color:#f59e0b}
.studio-panel input:not([type=checkbox]):not([type=range]):not([type=file]),.studio-panel textarea{width:100%;background:#18181b;border:1px solid #27272a;border-radius:12px;padding:12px;font:inherit;font-size:16px;color:#fff;resize:none}
.studio-panel input[type=range]{width:100%;padding:0;accent-color:#f59e0b}
.studio-row{display:flex;flex-wrap:wrap;gap:6px}
.studio-row>button{flex:1 1 auto}
.studio-panel label{display:flex;gap:8px;align-items:center;font-size:14px}
.studio-group{display:flex;flex-direction:column;gap:8px;border-top:1px solid #27272a;padding-top:10px}
.studio-engine{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;border:0;inset-inline-start:0;bottom:0}
`;
