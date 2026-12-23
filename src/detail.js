    // --- the title page: a MyAnimeList button next to Trailer and Share, showing where the title is on your list
    const DETAIL_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4.4L6 21z" opacity=".35"/><path d="M6 12h12v9l-6-4.4L6 21z"/></svg>';
    let detailFor = null, detailLabel = "";

    function detailId() {
        const p = routeParts();
        return p[0] === "detail" && p[2] ? p[2] : null;
    }
    async function detailLabelFor(targets) {
        if (!signedIn()) return "MyAnimeList";
        if (targets.length !== 1) return "MyAnimeList";
        const a = await getAnimeCached(targets[0].malId).catch(() => null);
        const s = a && a.my_list_status;
        if (!s) return "Add to MyAnimeList";
        const total = a.num_episodes || 0;
        return statusLabel(s.status) + (s.status === "watching" || s.status === "on_hold" ? " " + (s.num_episodes_watched || 0) + (total ? "/" + total : "") : "");
    }
    function renderDetailButton() {
        const id = detailId();
        // the top page is the last one: earlier ones stay open underneath
        const groups = id ? document.querySelectorAll('[class^="actions-"] > [class^="secondary-"]') : [];
        const group = groups[groups.length - 1];
        for (const b of document.querySelectorAll("[data-smal-detail]")) if (b.parentElement !== group) b.remove();
        const old = group && group.querySelector("[data-smal-detail]");
        if (!group || !M.ready) { if (old) old.remove(); return; }
        const targets = titleTargets(id);
        if (!targets.length) { if (old) old.remove(); return; }
        if (old && old.parentElement === group && old.dataset.for === id) {
            const label = old.querySelector("[data-label]");
            if (label && label.textContent !== detailLabel && detailFor === id) label.textContent = detailLabel;
            return;
        }
        if (old) old.remove();
        // Stremio's own labelled button (Trailer or Share) is the model
        const model = [...group.children].find((c) => c.querySelector("svg") && c.querySelector('[class*="label-"]'));
        const btn = document.createElement("div");
        btn.dataset.smalDetail = "1";
        btn.dataset.for = id;
        btn.tabIndex = 0;
        btn.setAttribute("role", "button");
        btn.title = "MyAnimeList";
        if (model) {
            btn.className = [...model.classList].filter((c) => !/^round-/.test(c)).join(" ");
            const icon = model.querySelector("svg"), label = model.querySelector('[class*="label-"]');
            btn.innerHTML = DETAIL_ICON + `<div class="${esc(label.className)}" data-label></div>`;
            btn.querySelector("svg").setAttribute("class", icon.getAttribute("class"));
        } else {
            btn.style.cssText = "display:flex;align-items:center;gap:.5rem;padding:0 1.2rem;height:3.5rem;border-radius:3.5rem;cursor:pointer;background:var(--overlay-color,rgba(255,255,255,.1));color:var(--foreground-color-primary,#fff)";
            btn.innerHTML = DETAIL_ICON.replace("<svg ", '<svg style="width:1.4rem;height:1.4rem" ') + "<div data-label></div>";
        }
        btn.querySelector("[data-label]").textContent = detailFor === id && detailLabel ? detailLabel : "MyAnimeList";
        const open = () => openMalMenu(targets, btn, { title: document.title.replace(/ - Stremio$/, "") });
        btn.addEventListener("click", open);
        btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
        // before Share, which is round and last
        const share = [...group.children].find((c) => [...c.classList].some((k) => /^round-/.test(k)));
        group.insertBefore(btn, share || null);
        if (detailFor !== id) {
            detailFor = id; detailLabel = "";
            detailLabelFor(targets).then((l) => { if (detailFor === id) { detailLabel = l; renderDetailButton(); } });
        }
    }
    function refreshDetailLabel() {
        const id = detailFor;
        if (!id) return;
        const targets = titleTargets(id);
        detailLabelFor(targets).then((l) => { if (detailFor === id) { detailLabel = l; renderDetailButton(); } });
    }
    function startDetail() {
        let queued = false;
        const tick = () => { queued = false; try { renderDetailButton(); } catch (e) { log.debug("title page button:", e); } };
        new MutationObserver(() => { if (!queued && /^#\/detail\//.test(location.hash)) { queued = true; setTimeout(tick, 50); } })
            .observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
        window.addEventListener("hashchange", () => { if (detailId() !== detailFor) { detailFor = null; detailLabel = ""; } tick(); });
        changeListeners.push(refreshDetailLabel);
        authListeners.push(refreshDetailLabel);
        mappingListeners.push(tick);
        tick();
    }
