// Dark chrome for the GDNA clip feed. Every colour, radius,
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
    display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;justify-content:space-between;
    height:64px;padding:0 16px;padding-top:var(--clips-top-safe);box-sizing:content-box;
    background:linear-gradient(to bottom, var(--clips-scrim-strong), transparent);
    pointer-events:none;direction:ltr;
  }
  .clips-topbar > *{pointer-events:auto}
  .clips-topbar-left{display:flex;align-items:center;gap:12px;min-width:0;flex:none}
  .clips-topbar-right{display:flex;align-items:center;gap:18px;flex:none}
  .clips-title{font-size:50px;font-weight:700;line-height:1;white-space:nowrap;letter-spacing:-.01em;color:var(--clips-on-media);margin:0}
  .clips-icon-btn{
    display:inline-flex;align-items:center;justify-content:center;flex:none;
    width:48px;height:48px;padding:0;margin:0;border:0;border-radius:9999px;
    background:transparent;color:var(--clips-on-media);cursor:pointer;
    filter:drop-shadow(0 1px 3px var(--clips-shadow));
    -webkit-tap-highlight-color:transparent;
  }
  .clips-icon-btn:hover{background:var(--clips-glass)}
  .clips-icon-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px}
  .clips-icon-btn svg{width:45px;height:45px}
  .clips-icon-btn.clips-badge-host{position:relative}
  .clips-viewer-close{position:absolute;left:calc(${space} * 3);top:calc(var(--clips-top-safe) + 68px);z-index:8;background:var(--clips-scrim)}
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
    width:100vw;height:100dvh;max-height:none;
    align-self:flex-start;
    display:flex;align-items:center;justify-content:center;
  }
  .clips-media-error{
    position:absolute;inset:0;z-index:12;display:grid;place-content:center;text-align:center;
    gap:calc(${space} * 3);padding:calc(${space} * 4);
    background:${palette.background};color:${palette.foreground};
  }
  .clips-slide video{
    pointer-events:auto !important;position:relative;z-index:1;
    display:block;width:100vw;height:100dvh;
    max-height:none;object-fit:cover;background:transparent;
  }
  /* Portrait / square clips fill; landscape clips stay contained with the
     blurred background showing above and below (letterbox). */
  .clips-slide[data-orient="portrait"] video{width:100vw;height:100dvh;object-fit:cover}

  .clips-poster{
    position:absolute;inset:0;z-index:0;
    width:100%;height:100%;object-fit:cover;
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
    position:absolute;bottom:calc(120px + var(--clips-bottom-safe));
    gap:calc(${space} * 2);
    padding:calc(${space} * 2) calc(${space} * 4);border-radius:9999px;
    background:var(--clips-glass-strong);
    backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
    font-size:.8125rem;font-weight:700;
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
  .clips-slide .clip-rail{bottom:calc(104px + var(--clips-bottom-safe))}
  .clips-slide .clip-meta{bottom:calc(104px + var(--clips-bottom-safe));pointer-events:none}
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
  .clips-author-name{color:var(--clips-on-media);font-weight:700;font-size:.95rem;text-decoration:none;text-shadow:0 1px 3px var(--clips-shadow)}
  .clips-author-name:hover{text-decoration:underline}
  .clips-follow-btn{
    margin-inline-start:calc(${space} * 1);
    padding:calc(${space} * 1) calc(${space} * 3);
    border:1px solid var(--clips-on-media);border-radius:9999px;
    background:transparent;color:var(--clips-on-media);font-weight:700;font-size:.8125rem;cursor:pointer;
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

  /* ── Bottom navigation (four persistent destinations) ─────────────────── */
  .clips-bottomnav{
    position:absolute;left:0;right:0;bottom:0;z-index:40;
    display:flex;align-items:center;justify-content:space-around;
    height:72px;padding:0 8px;padding-bottom:var(--clips-bottom-safe);box-sizing:content-box;
    background:${palette.background};
    border-top:1px solid ${palette.border};
  }
  .clips-nav-item{
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
    flex:1;min-width:0;height:72px;padding:0;
    background:transparent;border:0;color:${palette.mutedForeground};
    text-decoration:none;font-size:12px;font-weight:600;cursor:pointer;
    -webkit-tap-highlight-color:transparent;
  }
  .clips-nav-item svg{width:32px;height:32px}
  .clips-nav-item[data-active="true"]{color:${palette.foreground}}
  .clips-nav-item:focus-visible{outline:2px solid ${palette.ring};outline-offset:-2px;border-radius:${space}}
  .clips-nav-item.clips-badge-host{position:relative}
  .clips-nav-avatar{
    width:32px;height:32px;border-radius:9999px;overflow:hidden;flex:none;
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

  /* Browser history buttons (Retour / Devant): phone only. */
  .clips-histnav{display:none}

  /* ── Phone only (<768px): Clips reference geometry. Desktop untouched ──
     header 52 | top buttons 28px at top 76 (24px under header) | rail right 12,
     bottom 160, item 62 (icon 30, count 16, gap 18) | bottom nav 64 (icon 28) */
  @media (max-width:767px){
    .clips-shell{--clips-header-h:52px;--clips-btn-top:calc(var(--clips-top-safe) + 76px)}
    .clips-topbar{height:var(--clips-header-h);justify-content:flex-start;align-items:center}
    .clips-title{font-size:clamp(24px,calc((100vw - 128px) / 5.7),40px);line-height:52px;margin:0}
    .clips-topbar-left{display:contents}
    .clips-topbar-left > .clips-icon-btn{position:absolute;left:16px;top:var(--clips-btn-top)}
    .clips-topbar-right{position:absolute;right:16px;top:var(--clips-btn-top);gap:24px}
    .clips-topbar .clips-icon-btn{width:28px;height:28px;position:absolute}
    .clips-topbar-right .clips-icon-btn{position:relative}
    .clips-topbar .clips-icon-btn svg{width:28px;height:28px}
    .clips-topbar .clips-icon-btn::after{content:"";position:absolute;inset:-8px}
    .clips-viewer-close{top:calc(var(--clips-btn-top) + 28px + 8px);z-index:42}
    .clips-fs-pill{bottom:auto;top:calc(var(--clips-btn-top) + 28px + 8px);right:16px;z-index:3;min-height:44px}
    .clips-follow-btn{min-height:44px;padding-inline:calc(${space} * 4)}
    .clips-tools-panel{z-index:50}
    /* Retour / Devant: 40x40, icon 24, gap 8, top 8 / left 8 (above header); title starts 16px after them */
    .clips-histnav{
      display:flex;gap:8px;position:absolute;z-index:45;
      top:calc(var(--clips-top-safe) + 8px);left:8px;
    }
    .clips-hist-btn{
      display:inline-flex;align-items:center;justify-content:center;flex:none;
      width:40px;height:40px;padding:0;margin:0;border:0;border-radius:9999px;
      background:var(--clips-scrim);color:var(--clips-on-media);cursor:pointer;
      -webkit-tap-highlight-color:transparent;
    }
    .clips-hist-btn svg{width:24px;height:24px}
    .clips-hist-btn:focus-visible{outline:2px solid ${palette.ring};outline-offset:2px}
    .clips-title{margin-left:96px}
    .clips-slide .clip-rail{right:12px;bottom:calc(160px + var(--clips-bottom-safe));gap:18px}
    .clips-slide .clip-meta{bottom:calc(80px + var(--clips-bottom-safe));right:84px}
    .clips-slide .clip-rail > .clip-rail-btn,.clips-slide .clip-rail > div > .clip-rail-btn{
      height:62px;width:48px;justify-content:center;gap:2px;position:relative;
    }
    .clips-slide .clip-rail-btn::after{content:"";position:absolute;inset:0 -6px}
    .clips-slide .clip-rail-label{display:none}
    .clips-slide .clip-rail-icon{width:30px;height:30px}
    .clips-slide .clip-rail-icon svg{width:30px;height:30px}
    .clips-slide .clip-rail-count{font-size:16px;line-height:16px}
    .clips-bottomnav{height:64px;box-sizing:border-box}
    .clips-nav-item{height:64px}
    .clips-nav-item svg{width:28px;height:28px}
    .clips-nav-avatar{width:28px;height:28px}
    .clips-grid-view{padding-top:calc(var(--clips-top-safe) + 52px);padding-bottom:calc(var(--clips-bottom-safe) + 64px)}
  }

  /* ── Desktop: constrain the phone-like column, center it ───────────────── */
  @media (min-width:768px){
    .clips-shell{align-items:stretch}
    .clips-track{margin-inline:auto}
    .clips-slide{max-width:100vw}
    .clips-topbar,.clips-bottomnav{max-width:none}
    .clips-grid,.clips-search-results{grid-template-columns:repeat(3,1fr);max-width:720px;margin-inline:auto;width:100%}
  }
  `;
}
