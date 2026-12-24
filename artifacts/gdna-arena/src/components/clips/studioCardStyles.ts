/** Unified publish card: fields, embedded TITAN, one publish button; a single scrollbar. */
export const studioCardCss = `
.pub-sheet.studio{max-width:480px;max-height:100dvh;overflow-y:auto;overscroll-behavior:contain;background:#09090b;border-color:#f59e0b;border-radius:18px 18px 0 0;padding:16px;display:flex;flex-direction:column;gap:10px}
.studio>*{flex-shrink:0}
.studio-head{display:flex;align-items:center;gap:8px}
.studio-head h2{color:#f59e0b;flex:1}
.studio-head button{background:#18181b;border:1px solid #27272a;color:#fff;border-radius:99px;inline-size:40px;block-size:40px;padding:0;font-size:18px}
.studio-head button[aria-expanded="true"],.studio-head button[aria-pressed="true"]{border-color:#f59e0b;color:#f59e0b}
.studio .pub-input{background:#18181b;border-color:#27272a;resize:none}
.studio .pub-input:focus{outline:0;border-color:#f59e0b}
.studio .pub-mode{background:#18181b;border-color:#27272a;color:#fff;font-weight:700;padding:10px}
.studio .pub-mode[aria-pressed="true"]{background:#f59e0b;border-color:#f59e0b;color:#09090b}
.studio-settings{display:flex;flex-direction:column;gap:10px;padding:12px;background:#111113;border:1px solid #27272a;border-radius:12px}
.studio-settings .pub-toggle{display:flex;justify-content:flex-start;gap:8px}
.studio-settings input[type=checkbox]{accent-color:#f59e0b}
.studio iframe{inline-size:100%;block-size:420px;border:0;border-radius:12px;background:#09090b}
.studio .pub-publish{position:sticky;bottom:0;background:#f59e0b;color:#09090b}
.studio .pub-publish:disabled{opacity:1;background:#27272a;color:#71717a}
`;
