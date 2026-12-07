// Facebook-Clips-style dark chrome for the GDNA clip feed. Every colour, radius,
// and spacing value derives from the design-system dark palette + base spacing
// step passed in — no invented palette. Icons stay white per spec.

type Palette = Record<string, string>;

export function clipsShellCss(palette: Palette, space: string): string {
  return `
  /* ── Root feed shell: fullscreen vertical, iOS safe areas ─────────────── */
  .clips-shell{
    position:fixed;inset:var(--arena-navigation-height, 0px) 0 0;
    background:${palette.background};
    color:${palette.foreground};
    direction:ltr;
    display:flex;flex-direction:column;
    overflow:hidden;
    --clips-top-safe:env(safe-area-inset-top,0px);
    --clips-bottom-safe:env(safe-area-inset-bottom,0px);
    /* Thumb dock, bottom-up: nav bar, then the 3-button row, then overlays. */
    --clips-nav-h:calc(76px + var(--clips-bottom-safe));
    --clips-quick-bottom:calc(var(--clips-nav-h) + 12px);
    --clips-dock-h:calc(var(--clips-quick-bottom) + 44px);
    /* All media-overlay colours derive from DS tokens (no invented palette).
       Text/icons over media are the near-white DS foreground; scrims and glass
       surfaces are color-mix() derivatives of the DS background/foreground so
       they track the theme instead of hardcoded black/white rgba(). */
    --clips-on-media:${palette.foreground};
    --clips-scrim-strong:color-mix(in srgb, ${palette.background} 78%, transparent);
    --clips-scrim:color-mix(in srgb, ${palette.background} 55%, transparent);
    --clips-scrim-soft:color-mix(in srgb, ${palette.background} 40%, transparent);
    --clips-glass:color-mix(in srgb, ${palette.foreground} 12%, transparent);
    --clips-glass-strong:color-mix(in srgb, ${palette.foreground} 22%, transparent);
    --clips-shadow:color-mix(in srgb, ${palette.background} 70%, transparent);
    --clips-on-media-dim:color-mix(in srgb, ${palette.foreground} 78%, transparent);
  }
  .clips-shell.clips-css-fullscreen,.clips-shell.clip-css-fullscreen{position:fixed;inset:0;z-index:2147483647}
  .clips-shell *{box-sizing:border-box}

  /* ── Top bar ──────────────────────────────────────────────────────────── */
  .clips-topbar{
    position:absolute;left:0;right:0;top:0;z-index:41;
    display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;
    gap:calc(${space} * 2);
    padding:calc(var(--clips-top-safe) + ${space} * 3) calc(${space} * 3) calc(${space} * 3);
    background:linear-gradient(to bottom, var(--clips-scrim-strong), transparent);
    pointer-events:none;
  }
  .clips-topbar-left,.clips-topbar-right{min-width:0}
  .clips-topbar-right{justify-content:flex-end}
  .clips-topbar > .clips-title{position:static;min-width:0;text-align:center;font-size:clamp(.875rem,4vw,1.4rem);white-space:nowrap}
  .clips-topbar > *{pointer-events:auto}
  .clips-topbar-left{display:flex;align-items:center;gap:calc(${space} * 3)}
  .clips-title{font-size:1.4rem;font-weight:900;letter-spacing:-.01em;color:var(--clips-on-media);margin:0}
  .clips-topbar-right{display:flex;align-items:center;gap:${space}}
  .clips-icon-btn{
    display:inline-flex;align-items:center;justify-content:center;
    width:44px;height:44px;padding:0;margin:0;border:0;border-radius:9999px;
    background:transparent;color:var(--clips-on-media);cursor:pointer;
    filter:drop-shadow(0 1px 3px var(--clips-shadow));
    -webkit-tap-highlight-color:transparent;
  }
  .clips-icon-btn:hover{background:var(--clips-glass)}
  .clips-icon-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px}
  .clips-icon-btn svg{width:26px;height:26px}
  /* Text-only buttons ("Hc", "Retour") grow to fit their label instead of clipping it. */
  .clips-icon-btn:not(:has(svg)){width:auto;min-width:44px;padding:0 12px;font-size:.9375rem;font-weight:800;white-space:nowrap;flex-shrink:0}
  .clips-icon-btn.clips-badge-host{position:relative}
  .clips-viewer-close{position:absolute;left:calc(${space} * 3);top:calc(var(--clips-top-safe) + 68px);z-index:8;background:var(--clips-scrim);height:40px;border-radius:9999px}
  .clips-badge{
    position:absolute;top:6px;right:6px;min-width:18px;height:18px;
    padding:0 5px;border-radius:9999px;
    background:${palette.destructive};color:${palette.destructiveForeground};
    font-size:.6875rem;font-weight:800;line-height:18px;text-align:center;
    box-shadow:0 0 0 2px ${palette.background};
  }

  /* ── Vertical scroll-snap feed track ──────────────────────────────────── */
  .clips-track{
    flex:1;min-height:0;
    overflow-y:auto;overflow-x:hidden;
    scroll-snap-type:y mandatory;
    scrollbar-width:none;-ms-overflow-style:none;
    overscroll-behavior:contain;
    touch-action:pan-y;
  }
  .clips-track::-webkit-scrollbar{display:none}

  .clips-slide{
    position:relative;
    height:100%;width:100%;
    scroll-snap-align:start;scroll-snap-stop:always;
    display:flex;align-items:center;justify-content:center;
    overflow:hidden;
    background:${palette.background};
  }

  /* Blurred poster/frame background behind a contained landscape video. The
     background is ALWAYS derived from the clip's own poster or the video frame —
     never unrelated imagery. */
  .clips-bg{
    position:absolute;inset:0;
    background-size:cover;background-position:center;
    filter:blur(28px) brightness(.5);transform:scale(1.15);
    z-index:0;
  }
  .clips-bg-fallback{position:absolute;inset:0;background:${palette.card};z-index:0}

  .clips-media-wrap{
    position:relative;z-index:1;
    width:100%;height:100%;max-height:100%;
    align-self:center;
    display:flex;align-items:center;justify-content:center;
  }
  .clips-media-error{
    position:absolute;inset:0;z-index:12;display:grid;place-content:center;text-align:center;
    gap:calc(${space} * 3);padding:calc(${space} * 4);
    background:${palette.background};color:${palette.foreground};
  }
  .clips-slide video{
    pointer-events:auto !important;position:relative;z-index:1;
    display:block;width:100%;height:auto;
    max-height:100%;object-fit:contain;background:transparent;
  }
  /* Portrait / square clips fill; landscape clips stay contained with the
     blurred background showing above and below (letterbox). */
  .clips-slide[data-orient="portrait"] video{width:100%;height:100%;object-fit:cover}

  .clips-poster{
    position:absolute;inset:0;z-index:0;
    width:100%;height:100%;object-fit:contain;
    background:transparent;pointer-events:none;
  }

  /* Center play + fullscreen affordances. */
  .clips-center{
    position:absolute;inset:0;z-index:2;
    display:flex;align-items:center;justify-content:center;
    pointer-events:none;
  }
  .clips-center-btn{
    pointer-events:auto;border:0;cursor:pointer;
    color:var(--clips-on-media);
    display:flex;align-items:center;justify-content:center;
    filter:drop-shadow(0 2px 8px var(--clips-shadow));
    transition:opacity .18s ease, transform .18s ease;
  }
  .clips-center-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:3px}
  /* Persistent play/pause control: listening always remains citizen-controlled. */
  .clips-play{
    position:absolute;
    width:64px;height:64px;border-radius:9999px;
    background:var(--clips-scrim);
  }
  .clips-play:hover{background:var(--clips-scrim-strong)}
  .clips-play svg{width:34px;height:34px}
  .clips-play-instruction{
    position:absolute;top:calc(100% + ${space} * 3);left:50%;
    transform:translateX(-50%);white-space:nowrap;
    padding:calc(${space} * 2) calc(${space} * 4);
    border-radius:9999px;background:var(--clips-scrim-strong);
    color:var(--clips-on-media);font-size:.875rem;font-weight:700;
    text-shadow:0 1px 3px var(--clips-shadow);
  }
  .clips-center[data-paused="false"] .clips-play{opacity:.72;transform:scale(.78)}
  .clips-center[data-paused="false"] .clips-play:hover,
  .clips-center[data-paused="false"] .clips-play:focus-visible{opacity:1;transform:scale(.9)}
  /* Always-visible "Plein écran" pill (icon + label), stays during playback. */
  .clips-fs-pill{
    position:absolute;bottom:calc(var(--clips-dock-h) + 150px);
    gap:calc(${space} * 2);
    padding:calc(${space} * 2) calc(${space} * 4);border-radius:9999px;
    background:var(--clips-glass-strong);
    backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
    font-size:.9375rem;font-weight:700;white-space:nowrap;
    text-shadow:0 1px 3px var(--clips-shadow);
  }
  .clips-fs-pill:hover{background:var(--clips-glass)}
  .clips-fs-pill-icon{display:inline-flex}
  .clips-fs-pill-icon svg{width:20px;height:20px}
  .clips-fs-pill-label{line-height:1}

  /* Slide-level status/spinner. */
  .clips-slide-status{
    position:absolute;z-index:2;left:50%;bottom:calc(96px + var(--clips-bottom-safe));
    transform:translateX(-50%);
    color:var(--clips-on-media);font-size:.8125rem;background:var(--clips-scrim);
    padding:calc(${space} * 2) calc(${space} * 3);border-radius:9999px;
    text-shadow:0 1px 2px var(--clips-shadow);pointer-events:none;
  }
  .clips-spinner{
    width:34px;height:34px;border-radius:9999px;
    border:3px solid var(--clips-glass-strong);border-top-color:var(--clips-on-media);
    animation:clips-spin .8s linear infinite;
  }
  @keyframes clips-spin{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){.clips-spinner{animation-duration:1.6s}}

  /* The VideoActions overlay (rail + meta) is positioned relative to the slide,
     lifted above the bottom nav. */
  .clips-slide .video-actions-shell{position:static}
  .clips-slide .clip-overlay{position:absolute;inset:0;z-index:13;pointer-events:none}
  .clips-slide .clip-overlay button,.clips-slide .clip-overlay a,
  .clips-slide .clip-overlay input,.clips-slide .clip-overlay textarea{pointer-events:auto}
  .clips-slide .clip-rail{bottom:calc(var(--clips-dock-h) + 16px);right:12px;gap:16px}
  .clips-slide .clip-meta{bottom:calc(var(--clips-dock-h) + 16px);left:12px;right:72px;pointer-events:none}
  .clips-slide .action-status{
    position:absolute;left:16px;right:72px;bottom:calc(84px + var(--clips-bottom-safe));
    z-index:4;color:var(--clips-on-media);font-size:.8125rem;text-shadow:0 1px 3px var(--clips-shadow);margin:0;
  }
  /* Comments panel: bottom sheet inside the slide. */
  .clips-slide .clip-comments{
    position:absolute;left:0;right:0;bottom:0;z-index:6;
    max-height:60%;overflow-y:auto;
    background:${palette.card};color:${palette.cardForeground};
    border-top-left-radius:calc(${space} * 4);border-top-right-radius:calc(${space} * 4);
    border-top:1px solid ${palette.border};
    padding:calc(${space} * 4) calc(${space} * 4) calc(var(--clips-bottom-safe) + ${space} * 4);
    box-shadow:0 -8px 32px var(--clips-shadow);
  }
  .clips-slide .comment-form input{
    background:${palette.secondary};color:${palette.foreground};
    border:1px solid ${palette.input};border-radius:9999px;padding:calc(${space} * 2) calc(${space} * 3);
  }
  .clips-slide .comment-form button,.clips-slide .title-edit button{
    background:${palette.primary};color:${palette.primaryForeground};font-weight:700;
    border:0;border-radius:9999px;padding:calc(${space} * 2) calc(${space} * 4);cursor:pointer;
  }

  /* ── Author avatar + Suivre (follow) block, bottom-left ───────────────── */
  .clips-author{display:flex;align-items:center;gap:calc(${space} * 2);margin-bottom:calc(${space} * 2)}
  .clips-avatar{
    width:40px;height:40px;border-radius:9999px;flex:none;overflow:hidden;
    background:${palette.secondary};border:2px solid var(--clips-on-media);
    display:flex;align-items:center;justify-content:center;
    color:var(--clips-on-media);font-weight:800;font-size:.95rem;text-decoration:none;
  }
  .clips-avatar img{width:100%;height:100%;object-fit:cover;display:block}
  .clips-author-name{color:var(--clips-on-media);font-weight:700;font-size:.9375rem;text-decoration:none;text-shadow:0 1px 3px var(--clips-shadow)}
  .clips-author-name:hover{text-decoration:underline}
  .clips-follow-btn{
    margin-inline-start:calc(${space} * 1);
    padding:calc(${space} * 1) calc(${space} * 3);
    border:1px solid var(--clips-on-media);border-radius:9999px;
    background:transparent;color:var(--clips-on-media);font-weight:700;font-size:.9375rem;white-space:nowrap;cursor:pointer;
    -webkit-tap-highlight-color:transparent;
  }
  .clips-follow-btn[data-following="true"]{border-color:var(--clips-glass-strong);color:var(--clips-on-media-dim)}
  .clips-follow-btn:disabled{opacity:.6;cursor:default}
  .clips-follow-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px}

  /* Arabic caption with expansion — bidi safe. */
  .clips-caption{color:var(--clips-on-media);font-size:.9rem;line-height:1.4;text-shadow:0 1px 3px var(--clips-shadow);margin:0}
  .clips-caption[data-expanded="false"]{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  /* When the owner opens the title editor, the caption hosts the edit form. */
  .clips-caption .title-edit{display:flex;gap:calc(${space} * 2);align-items:center}
  .clips-caption .title-edit input{
    flex:1;min-width:0;background:${palette.secondary};color:${palette.foreground};
    border:1px solid ${palette.input};border-radius:9999px;padding:calc(${space} * 2) calc(${space} * 3);font-size:.9rem;
  }
  .clips-caption .title-edit input:focus-visible{outline:2px solid ${palette.ring};outline-offset:1px}
  .clips-caption-toggle{
    background:none;border:0;color:var(--clips-on-media-dim);font-weight:700;font-size:.8125rem;
    cursor:pointer;padding:0;margin-top:calc(${space} * 1);text-shadow:0 1px 3px var(--clips-shadow);
  }
  .clips-caption-toggle:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px;border-radius:${space}}

  /* Grid/search metadata shows the persisted display title as the primary line. */
  .clips-grid-cell-title,.clips-grid-cell-author{
    display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  }
  .clips-grid-cell-title{color:var(--clips-on-media);font-weight:700}
  .clips-grid-cell-author{color:var(--clips-on-media-dim);font-size:.75rem}

  /* ── On-screen editing tools (horizontal-swipe panel) ─────────────────── */
  .clips-tools-panel{
    position:absolute;top:0;bottom:0;right:0;z-index:35;
    width:min(78%,320px);
    background:${palette.card};color:${palette.cardForeground};
    border-left:1px solid ${palette.border};
    transform:translateX(100%);transition:transform .22s ease;
    display:flex;flex-direction:column;gap:calc(${space} * 3);
    padding:calc(var(--clips-top-safe) + ${space} * 4) calc(${space} * 4) calc(var(--clips-bottom-safe) + ${space} * 4);
    box-shadow:-8px 0 32px var(--clips-shadow);
    overflow-y:auto;
  }
  .clips-shell[data-tools="open"] .clips-tools-panel{transform:translateX(0)}
  .clips-tools-title{font-size:1.05rem;font-weight:800;margin:0}
  .clips-tools-hint{color:${palette.mutedForeground};font-size:.8125rem;margin:0}
  .clips-tool-item{
    display:flex;align-items:center;gap:calc(${space} * 3);width:100%;
    padding:calc(${space} * 3);border:1px solid ${palette.border};border-radius:${space};
    background:${palette.secondary};color:${palette.secondaryForeground};
    font-weight:600;font-size:.9rem;text-align:left;cursor:pointer;
  }
  .clips-tool-item:hover,.clips-tool-item:focus-visible{border-color:${palette.ring};outline:none}
  .clips-tool-item:disabled{opacity:.5;cursor:not-allowed}
  .clips-tools-close{align-self:flex-end}

  /* ── Thumb row: Publier un clip / Rechercher / Grille, centered above the nav ── */
  .clips-quick-row{
    position:absolute;left:0;right:0;bottom:var(--clips-quick-bottom);z-index:40;
    display:flex;align-items:center;justify-content:center;gap:12px;
    padding:0 12px;pointer-events:none;
  }
  .clips-quick-btn{
    pointer-events:auto;flex:0 1 auto;min-width:0;height:44px;padding:0 16px;
    border:1px solid var(--clips-glass-strong);border-radius:9999px;
    background:var(--clips-scrim-strong);color:var(--clips-on-media);
    font-size:.9375rem;font-weight:700;line-height:1;white-space:nowrap;cursor:pointer;
    -webkit-tap-highlight-color:transparent;
  }
  .clips-quick-btn:hover{background:var(--clips-glass-strong)}
  .clips-quick-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px}

  /* ── Bottom navigation (five persistent destinations) ─────────────────── */
  .clips-bottomnav{
    position:absolute;left:0;right:0;bottom:0;z-index:40;
    height:var(--clips-nav-h);
    display:flex;align-items:center;justify-content:space-around;
    padding:8px 4px var(--clips-bottom-safe);
    background:${palette.background};
    border-top:1px solid ${palette.border};
  }
  .clips-nav-item{
    display:flex;flex-direction:column;align-items:center;gap:calc(${space} * 0.5);
    flex:1;min-width:0;padding:4px 2px;
    background:transparent;border:0;color:${palette.mutedForeground};
    text-decoration:none;font-size:.875rem;line-height:1.2;text-align:center;font-weight:600;cursor:pointer;
    -webkit-tap-highlight-color:transparent;
  }
  .clips-nav-item svg{width:24px;height:24px}
  .clips-nav-menu{position:absolute;bottom:calc(100% + 8px);right:12px;display:flex;gap:10px;padding:8px 10px;border-radius:999px;background:${palette.background};border:1px solid ${palette.border};box-shadow:0 4px 16px rgba(0,0,0,.6);z-index:50}
  .clips-nav-menu[hidden]{display:none}
  .clips-nav-menu-item{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.08);color:${palette.foreground};text-decoration:none}
  .clips-nav-menu-item svg{width:24px;height:24px}
  .clips-nav-item[data-active="true"]{color:${palette.foreground}}
  .clips-nav-item:focus-visible{outline:2px solid ${palette.ring};outline-offset:-2px;border-radius:${space}}
  .clips-nav-item.clips-badge-host{position:relative}
  .clips-nav-avatar{
    width:24px;height:24px;border-radius:9999px;overflow:hidden;flex:none;
    background:${palette.secondary};border:1px solid ${palette.border};
    display:flex;align-items:center;justify-content:center;font-size:.6875rem;font-weight:800;color:${palette.foreground};
  }
  .clips-nav-avatar img{width:100%;height:100%;object-fit:cover;display:block}
  .clips-nav-item[data-active="true"] .clips-nav-avatar{border-color:${palette.foreground}}

  /* ── Grid view (three-column) ─────────────────────────────────────────── */
  .clips-grid-view{
    position:absolute;inset:0;z-index:12;
    background:${palette.background};
    display:flex;flex-direction:column;
    padding-top:calc(var(--clips-top-safe) + 64px);
    padding-bottom:calc(var(--clips-bottom-safe) + 68px);
    overflow-y:auto;
  }
  .clips-grid-pagination{
    display:flex;align-items:center;justify-content:center;gap:calc(${space} * 3);
  }
  .clips-grid{
    display:grid;grid-template-columns:repeat(3,1fr);gap:2px;padding:2px;
  }
  .clips-grid-item{position:relative;aspect-ratio:9/16;overflow:hidden;background:${palette.card}}
  .clips-grid-cell{
    position:absolute;inset:0;overflow:hidden;
    background:${palette.card};border:0;padding:0;cursor:pointer;
  }
  .clips-grid-cell img{width:100%;height:100%;object-fit:cover;display:block}
  .clips-grid-cell-fallback{
    position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
    color:${palette.mutedForeground};font-size:.75rem;padding:calc(${space} * 2);text-align:center;
  }
  .clips-grid-cell-meta{
    position:absolute;left:0;right:0;bottom:0;
    padding:calc(${space} * 3) calc(${space} * 2) calc(${space} * 2);
    background:linear-gradient(to top, var(--clips-scrim-strong), transparent);
    color:var(--clips-on-media);font-size:.6875rem;display:grid;gap:calc(${space} * 1);text-align:start;
  }
  .clips-grid-cell:focus-visible{outline:2px solid ${palette.ring};outline-offset:-2px}
  .clips-grid-delete{
    position:absolute;z-index:2;top:calc(${space} * 2);right:calc(${space} * 2);
    width:36px;height:36px;border-radius:9999px;border:1px solid ${palette.border};
    background:${palette.destructive};color:${palette.destructiveForeground};
    font-size:1.25rem;font-weight:800;cursor:pointer;
  }
  .clips-grid-delete:disabled{opacity:.55;cursor:default}

  /* ── Search overlay ───────────────────────────────────────────────────── */
  .clips-search{
    position:absolute;inset:0;z-index:22;background:${palette.background};
    display:flex;flex-direction:column;
    padding:calc(var(--clips-top-safe) + 76px) calc(${space} * 3) calc(var(--clips-bottom-safe) + 76px);
    gap:calc(${space} * 3);
  }
  .clips-search-bar{display:flex;align-items:center;gap:calc(${space} * 2)}
  .clips-search-input{
    flex:1;min-width:0;background:${palette.secondary};color:${palette.foreground};
    border:1px solid ${palette.input};border-radius:9999px;padding:calc(${space} * 3) calc(${space} * 4);font-size:.95rem;
  }
  .clips-search-input:focus-visible{outline:2px solid ${palette.ring};outline-offset:1px}
  .clips-search-results{flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:2px}

  /* ── Notifications overlay ────────────────────────────────────────────── */
  .clips-notif{
    position:absolute;inset:0;z-index:22;background:${palette.background};color:${palette.foreground};
    display:flex;flex-direction:column;
    padding-bottom:calc(var(--clips-bottom-safe) + 76px);
  }
  .clips-notif-head{
    display:flex;align-items:center;justify-content:space-between;gap:calc(${space} * 2);
    padding:calc(var(--clips-top-safe) + 76px) calc(${space} * 3) calc(${space} * 3);
    border-bottom:1px solid ${palette.border};
  }
  .clips-notif-head h2{margin:0;font-size:1.1rem;font-weight:800}
  .clips-notif-readall{
    background:transparent;border:0;color:${palette.primary};font-weight:700;font-size:.8125rem;cursor:pointer;
  }
  .clips-notif-list{flex:1;overflow-y:auto;display:flex;flex-direction:column}
  .clips-notif-item{
    display:flex;gap:calc(${space} * 3);align-items:flex-start;
    width:100%;text-align:left;background:transparent;border:0;
    padding:calc(${space} * 3) calc(${space} * 4);
    border-bottom:1px solid ${palette.border};cursor:pointer;color:${palette.foreground};
  }
  .clips-notif-item[data-unread="true"]{background:${palette.secondary}}
  .clips-notif-dot{width:8px;height:8px;border-radius:9999px;background:${palette.primary};margin-top:6px;flex:none}
  .clips-notif-item[data-unread="false"] .clips-notif-dot{visibility:hidden}
  .clips-notif-body{min-width:0}
  .clips-notif-title{margin:0;font-weight:700;font-size:.9rem}
  .clips-notif-text{margin:2px 0 0;font-size:.8125rem;color:${palette.mutedForeground}}

  /* ── Shared empty / error / loading centered states ───────────────────── */
  .clips-fullstate{
    position:absolute;inset:0;z-index:10;
    display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:calc(${space} * 4);text-align:center;padding:calc(${space} * 6);
    color:${palette.foreground};
  }
  .clips-fullstate p{margin:0;max-width:22rem}
  .clips-fullstate .clips-muted{color:${palette.mutedForeground}}
  .clips-btn{
    padding:calc(${space} * 3) calc(${space} * 5);border-radius:9999px;border:0;
    background:${palette.primary};color:${palette.primaryForeground};font-weight:800;cursor:pointer;font-size:.95rem;
  }
  .clips-btn.clips-btn-secondary{background:${palette.secondary};color:${palette.secondaryForeground};border:1px solid ${palette.border}}
  .clips-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px}
  .clips-btn-row{display:flex;gap:calc(${space} * 3);flex-wrap:wrap;justify-content:center}

  .clips-degraded-banner{
    position:absolute;left:50%;top:calc(var(--clips-top-safe) + 64px);transform:translateX(-50%);
    z-index:18;background:${palette.destructive};color:${palette.destructiveForeground};
    padding:calc(${space} * 2) calc(${space} * 4);border-radius:9999px;font-size:.8125rem;font-weight:700;
  }

  /* ── Upload composer sheet (camera) hosts the existing #upload form ────── */
  .clips-composer{
    position:absolute;inset:0;z-index:24;background:${palette.background};color:${palette.foreground};
    display:flex;flex-direction:column;overflow-y:auto;
    padding-top:calc(var(--clips-top-safe) + 64px);
    padding-bottom:calc(var(--clips-bottom-safe) + 76px);
  }
  .clips-composer-head{
    position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:calc(${space} * 3);
    padding:calc(${space} * 3);
    background:${palette.background};border-bottom:1px solid ${palette.border};
  }
  .clips-composer-head h2{margin:0;font-size:1.1rem;font-weight:800}
  .clips-composer-body{padding:calc(${space} * 4);max-width:40rem;width:100%;margin:0 auto}

  /* ── Desktop: constrain the phone-like column, center it ───────────────── */
  @media (min-width:768px){
    .clips-shell{align-items:stretch}
    .clips-track{width:100%;margin-inline:auto}
    .clips-slide{max-width:min(520px,calc((100dvh - 120px) * 9 / 16));margin-inline:auto}
    .clips-topbar,.clips-bottomnav{max-width:520px;margin-inline:auto}
    .clips-grid,.clips-search-results{grid-template-columns:repeat(3,1fr);max-width:720px;margin-inline:auto;width:100%}
  }

  /* ══ Facebook-Clips spec (390x844): black / yellow / white ═══════════════ */
  .clips-shell{background:#000;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;
    --clips-nav-h:calc(62px + var(--clips-bottom-safe))}
  .clips-slide,.clips-bg-fallback{background:#000}
  .clips-slide{position:relative}
  /* Video fills the screen. */
  .clips-slide video,.clips-slide[data-orient="portrait"] video{width:100%;height:100%;object-fit:cover}
  .clips-bg{display:none}
  .clips-poster{object-fit:cover}
  /* No pills or cards over the video. */
  .clips-fs-pill,.clips-quick-row,.cs-bar,.cs-spacer{display:none !important}
  .clips-viewer-close{display:none}
  .clips-shell[data-from-grid="true"] .clips-viewer-close{display:inline-flex}
  .clips-slide .clip-rail-label{display:none}
  .clips-slide .clip-citizen-mini{display:none}

  .clips-topbar{height:48px;padding:var(--clips-top-safe) 12px 0;box-sizing:content-box;
    background:linear-gradient(to bottom,rgba(0,0,0,.65),transparent);gap:0}
  .clips-topbar-left,.clips-topbar-right{gap:0}
  .clips-topbar-left{gap:12px}
  .clips-topbar-right{gap:16px}
  .clips-topbar .clips-title{font-size:28px;font-weight:800;color:#fff;line-height:1}
  .clips-icon-btn svg{width:26px;height:26px}

  /* Right rail: profile, like, comment, share, save. */
  .clips-slide .clip-rail{position:absolute;right:12px;bottom:120px;gap:16px;align-items:center;flex-direction:column}
  .clips-slide .clip-rail .clip-rail-btn{min-width:56px;min-height:56px;justify-content:center;background:transparent;gap:2px}
  .clips-slide .clip-rail-icon,.clips-slide .clip-rail-icon svg{width:28px;height:28px}
  .clips-slide .clip-rail-count,.clips-slide .clip-rail-label{font-size:13px;font-weight:600;color:#fff}
  .clips-slide .clip-menu-wrap{display:none}
  /* Bottom-left info block. */
  .clips-slide .clip-meta{position:absolute;left:12px;bottom:80px;right:auto;width:280px;max-width:280px;gap:8px;color:#fff;
    text-shadow:0 1px 3px #000}
  .clips-author{margin:0;gap:8px}
  .clips-avatar{width:36px;height:36px;border:1.5px solid #fff}
  .clips-author-name{font-size:14px;font-weight:700;color:#fff}
  .clips-music{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .clips-music-name{font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
  .clips-globe{font-size:14px;line-height:1}
  .clips-desc{display:flex;gap:8px;align-items:flex-end;font-size:14px;line-height:1.45}
  .clips-desc .clips-caption{flex:1;min-width:0;margin:0}
  .clips-more-btn{flex:none;background:none;border:0;color:#fff;font-size:22px;font-weight:700;line-height:1;cursor:pointer;padding:0 4px;text-shadow:0 1px 3px #000}
  .clips-sheet{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}
  .clips-sheet-card{width:100%;max-width:390px;background:#1a1a1a;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:8px}
  .clips-sheet-btn{width:100%;padding:14px;border:0;border-radius:12px;background:#2a2a2a;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
  .clips-sheet-btn.danger{background:#e41e3f}
  .clips-sheet-ask{text-align:center;font-size:15px;padding:4px 0}
  .clips-sheet-note{margin:0;min-height:1.2em;text-align:center;font-size:13px;color:#ddd}
  .clips-caption{font-size:14px;color:#fff;text-shadow:0 1px 3px #000}
  .clips-caption-toggle{color:#fff}

  /* Bottom tab bar. */
  .clips-bottomnav{height:var(--clips-nav-h);background:#0a0a0a;border-top:1px solid rgba(255,255,255,.12);padding:0 4px var(--clips-bottom-safe);
    justify-content:space-around;align-items:center}
  .clips-nav-item{flex:none;width:44px;height:44px;min-width:44px;min-height:44px;padding:0;background:none;border:0;
    display:flex;align-items:center;justify-content:center;color:#9a9a9a;cursor:pointer;position:relative}
  .clips-nav-item svg{width:28px;height:28px}
  .clips-nav-item[data-active="true"]{color:#fff}
  .clips-nav-item .clips-badge{top:2px;right:2px;min-width:20px;height:20px;line-height:16px;background:#e41e3f;border:2px solid #0a0a0a;box-shadow:none;font-size:11px;font-weight:700}
  .clips-nav-item[data-nav="clips"][data-active="true"] svg path{stroke:#000}
  .clips-nav-avatar{width:30px;height:30px;border-radius:50%;object-fit:cover;border:1.5px solid #666}
  .clips-nav-item[data-active="true"] .clips-nav-avatar{border-color:#fff}

  /* /profil and /boite pages share the shell. */
  .clips-page{position:absolute;inset:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;gap:16px;
    padding:calc(var(--clips-top-safe) + 48px + 24px) 16px calc(var(--clips-nav-h) + 16px);color:#fff;text-align:center}
  .clips-page .clips-rail-avatar{width:72px;height:72px;font-size:24px}
  .clips-page-name{font-size:18px;font-weight:700;margin:0}
  .clips-page-muted{color:#aaa;font-size:14px;margin:0}
  .clips-page-btn{padding:8px 20px;border-radius:9999px;border:1px solid #fff;background:transparent;color:#fff;font-size:13px;
    font-weight:700;text-decoration:none;cursor:pointer}

  /* ── Publish modal: bottom sheet, portrait only ─────────────────────── */
  .pub-backdrop{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}
  .pub-backdrop[hidden]{display:none}
  .pub-sheet{direction:ltr;text-align:left;width:100%;max-width:390px;background:#000;color:#fff;border:1px solid #222;border-bottom:0;
    border-radius:20px 20px 0 0;padding:20px 16px calc(20px + env(safe-area-inset-bottom,0px));
    display:flex;flex-direction:column;gap:16px;font-family:Inter,system-ui,sans-serif}
  .pub-sheet h2{margin:0;font-size:18px;font-weight:700}
  .pub-modes{display:flex;gap:8px}
  .pub-mode{flex:1 1 50%;min-width:0;padding:12px 8px;border-radius:12px;border:2px solid #333;background:#000;color:#fff;
    font-size:13px;font-weight:700;line-height:1.35;cursor:pointer}
  .pub-mode[aria-pressed="true"]{border-color:#FFD400;background:#FFD400;color:#000}
  .pub-mode[data-mode="normal"][aria-pressed="true"]{background:#222;color:#fff;border-color:#fff}
  .pub-filename{margin:0;font-size:13px;color:#ccc;text-align:center;word-break:break-all}
  .pub-filename:empty{display:none}
  .pub-input{width:100%;padding:12px;border-radius:12px;border:1px solid #333;background:#111;color:#fff;font:inherit;font-size:14px}
  .pub-toggle{display:flex;align-items:center;justify-content:space-between;font-size:14px;color:#fff}
  .pub-toggle input{width:20px;height:20px;accent-color:#ff2d55}
  .pub-publish{width:100%;padding:14px;border:0;border-radius:12px;background:#ff2d55;color:#fff;font-size:16px;font-weight:700;cursor:pointer}
  .pub-publish:disabled{opacity:.5;cursor:not-allowed}
  .pub-close{width:100%;padding:12px;border:0;border-radius:12px;background:#222;color:#fff;font-size:14px;cursor:pointer}
  .pub-mode:disabled{opacity:.5;cursor:not-allowed}
  .pub-choose{width:100%;height:52px;border:0;border-radius:12px;background:#FFD400;color:#000;font-size:16px;font-weight:700;cursor:pointer}
  .pub-choose:disabled{opacity:.55;cursor:not-allowed}
  .pub-progress{width:100%;height:8px;accent-color:#FFD400;border:0;border-radius:4px;background:#222}
  .pub-progress::-webkit-progress-bar{background:#222;border-radius:4px}
  .pub-progress::-webkit-progress-value{background:#FFD400;border-radius:4px}
  .pub-progress::-moz-progress-bar{background:#FFD400;border-radius:4px}
  .pub-status{margin:0;font-size:13px;color:#fff;min-height:1.2em;text-align:center}
  .pub-status[data-error="true"]{color:#ff6b6b}

  @media (min-width:768px){
    .clips-slide{max-width:390px}
    .clips-topbar,.clips-bottomnav{max-width:390px}
    .clips-page{max-width:390px;margin-inline:auto;inset-inline:0}
  }
  `;
}
