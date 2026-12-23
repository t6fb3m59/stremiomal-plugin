    // --- the MAL menu: status, episodes, score. Stremio's own context menu look (its classes, or the same rules)
    const FALLBACK_MENU_CSS = `
.smal-menu-layer{position:fixed;inset:0;z-index:1000}
.smal-menu{background-color:var(--modal-background-color,rgba(15,13,32,1));border-radius:var(--border-radius,.75rem);box-shadow:0 0 2.7rem var(--drop-shadow-color,rgba(0,0,0,.5));position:fixed;overflow:hidden;font-family:inherit}
.smal-option{align-items:center;display:flex;gap:1rem;min-width:16rem;padding:1.25rem 1.5rem;cursor:pointer;outline:none}
.smal-option:focus,.smal-option:hover{background-color:var(--surface-background-color,rgba(255,255,255,.05))}
.smal-option .smal-menu-icon{color:var(--color-placeholder,rgba(255,255,255,.4));flex:none;height:1.4rem;width:1.4rem}
.smal-option .smal-label{color:var(--foreground-color-primary,#fff);flex:1;font-size:1rem;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;
    // parts Stremio has no class for
    const MENU_EXTRA_CSS = `
[data-smal-menu] .smal-head{padding:1.1rem 1.5rem .9rem;max-width:22rem;cursor:default}
[data-smal-menu] .smal-head-title{color:var(--foreground-color-primary,#fff);font-size:1.05rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
[data-smal-menu] .smal-head-sub{color:var(--foreground-color-secondary,rgba(255,255,255,.6));font-size:.9rem;margin-top:.25rem}
[data-smal-menu] .smal-sep{height:1px;background:var(--overlay-color,rgba(255,255,255,.08));margin:.25rem 0}
[data-smal-menu] .smal-current .smal-icon-slot{color:var(--primary-accent-color,rgb(123,91,245))}
[data-smal-menu] .smal-current [data-label]{font-weight:600}
[data-smal-menu] .smal-step{display:flex;gap:.5rem;flex:none}
[data-smal-menu] .smal-step button{width:2rem;height:2rem;border-radius:50%;border:0;cursor:pointer;font:inherit;font-size:1.1rem;line-height:2rem;padding:0;
 color:var(--foreground-color-primary,#fff);background-color:var(--surface-background-color,rgba(255,255,255,.05))}
[data-smal-menu] .smal-step button:hover:not(:disabled){background-color:color-mix(in srgb,var(--foreground-color-primary,#fff) 12%,transparent)}
[data-smal-menu] .smal-step button:disabled{opacity:.3;cursor:default}
[data-smal-menu] .smal-busy{opacity:.55;pointer-events:none}
`;
    const MENU_ICONS = {
        dot: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>',
        ring: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"/></svg>',
        list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
        star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
        remove: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
        open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
        episode: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
        signin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/></svg>',
        season: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    };
    function menuClasses() {
        const cls = { layer: stremioClass("context-menu-container"), menu: stremioClass("context-menu"), option: stremioClass("context-menu-option"),
            icon: stremioClass("menu-icon", "context-menu-option"), label: stremioClass("context-menu-option-label") };
        return cls.layer && cls.menu && cls.option && cls.label ? cls : null;
    }
    function ensureStyle(id, css) {
        if (document.getElementById(id)) return;
        const st = document.createElement("style");
        st.id = id; st.textContent = css;
        document.head.appendChild(st);
    }

    let openMenuEl = null;
    function closeMenu() { if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; } }
    window.addEventListener("hashchange", closeMenu);

    // targets: [{ malId, season }] (several for a series split by season); at: { x, y } or an element to open under
    // episode: an episode number to offer "Set progress to episode N"
    function openMalMenu(targets, at, { episode = null, title = "" } = {}) {
        closeMenu();
        ensureStyle("smal-menu-extra-css", MENU_EXTRA_CSS);
        const cls = menuClasses();
        if (!cls) ensureStyle("smal-menu-css", FALLBACK_MENU_CSS);
        const k = (name, fallback) => (cls ? cls[name] : fallback);
        const layer = document.createElement("div");
        layer.className = k("layer", "smal-menu-layer");
        layer.style.zIndex = "1000";
        layer.dataset.smalMenu = "1";
        const box = document.createElement("div");
        box.className = k("menu", "smal-menu");
        box.setAttribute("role", "menu");
        layer.appendChild(box);
        layer.addEventListener("mousedown", (e) => { if (e.target === layer) closeMenu(); });
        layer.addEventListener("contextmenu", (e) => { e.preventDefault(); if (e.target === layer) closeMenu(); });
        layer.addEventListener("keydown", (e) => {
            if (e.key === "Escape") { e.stopPropagation(); closeMenu(); }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                const items = [...box.querySelectorAll('[role="menuitem"]')];
                const i = items.indexOf(document.activeElement);
                const next = items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length];
                if (next) { e.preventDefault(); next.focus(); }
            }
        });
        document.body.appendChild(layer);
        openMenuEl = layer;

        const place = () => {
            const r = at instanceof Element ? at.getBoundingClientRect() : null;
            let x = r ? r.left : at.x, y = r ? r.bottom + 8 : at.y;
            const w = box.offsetWidth, h = box.offsetHeight;
            x = Math.max(8, Math.min(x, innerWidth - w - 8));
            if (y + h > innerHeight - 8) y = r ? Math.max(8, r.top - h - 8) : Math.max(8, innerHeight - h - 8);
            box.style.left = x + "px"; box.style.top = y + "px";
        };
        const option = (icon, label, run, { current = false, extra = "" } = {}) => {
            const el = document.createElement("div");
            el.className = k("option", "smal-option") + (current ? " smal-current" : "");
            el.tabIndex = 0;
            el.setAttribute("role", "menuitem");
            el.innerHTML = `<span class="${k("icon", "smal-menu-icon")} smal-icon-slot" style="display:block;flex:none;width:1.4rem;height:1.4rem">${MENU_ICONS[icon] || ""}</span><div class="${k("label", "smal-label")}" data-label>${esc(label)}</div>${extra}`;
            el.querySelector("svg").style.cssText = "width:100%;height:100%;display:block";
            if (run) {
                el.addEventListener("click", (e) => { if (!e.target.closest("button")) run(); });
                el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(); } });
            }
            box.appendChild(el);
            return el;
        };
        const separator = () => { const s = document.createElement("div"); s.className = "smal-sep"; box.appendChild(s); };
        const head = (t, sub) => {
            const h = document.createElement("div");
            h.className = "smal-head";
            h.innerHTML = `<div class="smal-head-title">${esc(t)}</div>${sub ? `<div class="smal-head-sub">${esc(sub)}</div>` : ""}`;
            box.appendChild(h);
        };
        const busy = (on) => box.classList.toggle("smal-busy", on);

        const render = async (target, fresh) => {
            box.innerHTML = "";
            if (!target) {
                // a series that MAL splits into several entries: which one
                head(title || "MyAnimeList", "Which part of the series?");
                separator();
                for (const t of targets) {
                    const a = await getAnimeCached(t.malId).catch(() => null);
                    if (!openMenuEl) return;
                    option("season", (t.season ? "Season " + t.season + ": " : "") + (a ? a.title : "MAL " + t.malId), () => render(t));
                }
                place();
                return;
            }
            head(title || "MyAnimeList", "Loading...");
            place();
            let anime;
            try { anime = fresh ? await getAnime(target.malId) : await getAnimeCached(target.malId); } catch (e) { anime = null; }
            if (!openMenuEl) return;
            box.innerHTML = "";
            if (!anime) { head("MyAnimeList", "MyAnimeList can't be reached right now."); option("open", "Open on MyAnimeList", () => { window.open("https://myanimelist.net/anime/" + target.malId); closeMenu(); }); place(); return; }
            const entry = anime.my_list_status || null, total = anime.num_episodes || 0;
            head(anime.title, signedIn() ? describeEntry(entry, total) : "Sign in to keep your list here");
            separator();
            if (!signedIn()) {
                option("signin", "Sign in to MyAnimeList", () => { closeMenu(); startSignIn(); });
            } else {
                const change = async (patch, label, keepOpen) => {
                    busy(true);
                    try {
                        const c = await updateEntry(anime, patch, label);
                        notice("MyAnimeList updated", anime.title + ": " + describeEntry(c.after, total), { label: "Undo", run: () => undoLastChange().catch((e) => problem("Couldn't undo", e.message || String(e), e)) });
                        if (keepOpen && openMenuEl) render(target, true); else closeMenu();
                    } catch (e) { busy(false); problem("Couldn't update MyAnimeList", e.message || String(e), e); }
                };
                if (episode) {
                    const last = total > 0 && episode >= total;
                    option("episode", "Set progress to episode " + episode, () => {
                        const p = { num_watched_episodes: episode, status: last ? "completed" : entry && entry.status === "completed" ? "completed" : "watching" };
                        if (!entry || !entry.start_date) p.start_date = today();
                        if (last && !(entry && entry.finish_date)) p.finish_date = today();
                        change(p, "Episode " + episode);
                    });
                    separator();
                }
                for (const s of STATUSES) {
                    const current = !!entry && entry.status === s.key;
                    option(current ? "dot" : "ring", s.label, current ? null : () => {
                        const p = { status: s.key };
                        if (s.key === "completed" && total) p.num_watched_episodes = total;
                        if (s.key === "completed" && !(entry && entry.finish_date)) p.finish_date = today();
                        if ((s.key === "watching" || s.key === "completed") && !(entry && entry.start_date)) p.start_date = today();
                        change(p, s.label);
                    }, { current });
                }
                if (entry) {
                    separator();
                    const n = entry.num_episodes_watched || 0;
                    const eps = option("list", "Episodes: " + n + (total ? " of " + total : ""), null, {
                        extra: `<div class="smal-step"><button type="button" title="One episode less" ${n <= 0 ? "disabled" : ""}>&minus;</button><button type="button" title="One episode more" ${total && n >= total ? "disabled" : ""}>+</button></div>` });
                    const [less, more] = eps.querySelectorAll("button");
                    less.addEventListener("click", () => change({ num_watched_episodes: n - 1 }, "Episode " + (n - 1), true));
                    more.addEventListener("click", () => {
                        const p = { num_watched_episodes: n + 1 };
                        if (total && n + 1 >= total) { p.status = "completed"; if (!entry.finish_date) p.finish_date = today(); }
                        else if (entry.status === "plan_to_watch") p.status = "watching";
                        if (!entry.start_date && n === 0) p.start_date = today();
                        change(p, "Episode " + (n + 1), true);
                    });
                    const sc = entry.score || 0;
                    const score = option("star", sc ? "Score: " + sc : "No score", null, {
                        extra: `<div class="smal-step"><button type="button" title="Lower score" ${sc <= 0 ? "disabled" : ""}>&minus;</button><button type="button" title="Higher score" ${sc >= 10 ? "disabled" : ""}>+</button></div>` });
                    const [down, up] = score.querySelectorAll("button");
                    down.addEventListener("click", () => change({ score: sc - 1 }, sc - 1 ? "Score " + (sc - 1) : "No score", true));
                    up.addEventListener("click", () => change({ score: sc + 1 }, "Score " + (sc + 1), true));
                    separator();
                    option("remove", "Remove from list", async () => {
                        busy(true);
                        try {
                            await removeEntry(anime, "Removed");
                            notice("Removed from MyAnimeList", anime.title, { label: "Undo", run: () => undoLastChange().catch((e) => problem("Couldn't undo", e.message || String(e), e)) });
                            closeMenu();
                        } catch (e) { busy(false); problem("Couldn't update MyAnimeList", e.message || String(e), e); }
                    });
                } else separator();
            }
            option("open", "Open on MyAnimeList", () => { window.open("https://myanimelist.net/anime/" + anime.id); closeMenu(); });
            place();
            const first = box.querySelector('[role="menuitem"]');
            if (first && !(at instanceof Element)) first.focus({ preventScroll: true });
        };
        render(targets.length === 1 ? targets[0] : null).catch((e) => log.warn("the MAL menu failed:", e));
    }
