    // --- the title page: a MyAnimeList button next to Trailer and Share, showing where the title is on your list
    let detailTitle = null, detailFor = null, detailLabel = "", waited = false;

    function detailId() {
        const p = routeParts();
        return p[0] === "detail" && p[2] ? p[2] : null;
    }
    async function detailLabelFor(targets) {
        if (!signedIn() || targets.length !== 1) return "MyAnimeList";
        const a = await getAnimeCached(targets[0].malId).catch(() => null);
        const s = a && a.my_list_status;
        if (!s) return "Add to MyAnimeList";
        const total = a.num_episodes || 0;
        return statusLabel(s.status) + (s.status === "watching" || s.status === "on_hold" ? " " + (s.num_episodes_watched || 0) + (total ? "/" + total : "") : "");
    }
    // a new label eases the button to its new width and brings the text up gently, so the row beside it glides
    function relabel(btn, label, text) {
        const from = btn.getBoundingClientRect().width;
        label.textContent = text;
        // no animation before the button is first drawn
        if (!btn.smalDrawn || matchMedia("(prefers-reduced-motion: reduce)").matches || !btn.isConnected) return;
        const to = btn.getBoundingClientRect().width;
        const ease = "cubic-bezier(.2, 0, 0, 1)";
        if (Math.abs(to - from) > 1) {
            btn.style.overflow = "hidden";
            btn.animate([{ width: from + "px" }, { width: to + "px" }], { duration: 220, easing: ease })
                .finished.then(() => { btn.style.overflow = ""; }, () => { btn.style.overflow = ""; });
        }
        label.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    }
    function renderDetailButton() {
        const id = detailId();
        // the top page is the last one: earlier ones stay open underneath
        const groups = id ? document.querySelectorAll('[class^="actions-"] > [class^="secondary-"]') : [];
        const group = groups[groups.length - 1];
        for (const b of document.querySelectorAll("[data-smal-detail]")) if (b.parentElement !== group) b.remove();
        const old = group && group.querySelector("[data-smal-detail]");
        if (!group || !M.ready) { if (old) old.remove(); return; }
        const all = titleTargets(id);
        if (!all.length) { if (old) old.remove(); return; }
        // what the label is for: the title, and on a split series the picked season and its episodes (once listed)
        const season = all.length > 1 ? pickedSeason() : null;
        const key = id + " " + season + " " + (season === null ? "" : seasonInfo(season).episodes);
        if (detailFor !== key) {
            const sameTitle = detailTitle === id;
            detailTitle = id; detailFor = key;
            // another season keeps the button and its label until the new one is known
            if (!sameTitle) { detailLabel = ""; waited = false; }
            seasonTargets(id).then(detailLabelFor).then((l) => { if (detailFor === key) { detailLabel = l; renderDetailButton(); } });
            if (!sameTitle) {
                requestAnimationFrame(() => { if (detailFor === key && !detailLabel) waited = true; });
                setTimeout(() => { if (detailFor === key && !detailLabel) { detailLabel = "MyAnimeList"; renderDetailButton(); } }, 2000);
            }
        }
        if (old && old.parentElement === group && old.dataset.for === id) {
            const label = old.querySelector("[data-label]");
            if (label && detailLabel && label.textContent !== detailLabel) relabel(old, label, detailLabel);
            return;
        }
        if (old) old.remove();
        // appears once, with where the title is on your list. Known when the page draws: with the page, like
        // Stremio's own buttons. Otherwise it waits for MAL (2 s at most, then the plain name) and eases in.
        if (!detailLabel) return;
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
            btn.innerHTML = MARK_ICON + `<div class="${esc(label.className)}" data-label></div>`;
            btn.querySelector("svg").setAttribute("class", icon.getAttribute("class"));
        } else {
            btn.style.cssText = "display:flex;align-items:center;gap:.5rem;padding:0 1.2rem;height:3.5rem;border-radius:3.5rem;cursor:pointer;background:var(--surface-background-color,rgba(255,255,255,.1));color:var(--foreground-color-primary,#fff)";
            btn.innerHTML = MARK_ICON.replace("<svg ", '<svg style="width:1.4rem;height:1.4rem" ') + "<div data-label></div>";
        }
        btn.querySelector("[data-label]").textContent = detailLabel;
        const open = () => seasonTargets(id).then((t) => openMalMenu(t, btn, { title: document.title.replace(/ - Stremio$/, "") }));
        btn.addEventListener("click", open);
        btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
        // before Share, which is round and last
        const share = [...group.children].find((c) => [...c.classList].some((k) => /^round-/.test(k)));
        group.insertBefore(btn, share || null);
        requestAnimationFrame(() => { btn.smalDrawn = true; });
        if (waited) { waited = false; enter(btn); }
    }
    // the one entrance, for a button that comes after the page: grows into place while fading in
    function enter(btn) {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const cs = getComputedStyle(btn);
        const to = { width: cs.width, paddingLeft: cs.paddingLeft, paddingRight: cs.paddingRight, marginLeft: cs.marginLeft, marginRight: cs.marginRight };
        btn.style.overflow = "hidden";
        btn.animate([{ width: "0px", paddingLeft: "0px", paddingRight: "0px", marginLeft: "0px", marginRight: "0px", opacity: 0 }, { ...to, opacity: 1 }],
            { duration: 240, easing: "cubic-bezier(.2, 0, 0, 1)" })
            .finished.then(() => { btn.style.overflow = ""; }, () => { btn.style.overflow = ""; });
    }
    function refreshDetailLabel() {
        const id = detailTitle, key = detailFor;
        if (!id) return;
        seasonTargets(id).then(detailLabelFor).then((l) => { if (detailFor === key) { detailLabel = l; renderDetailButton(); } });
    }
    function startDetail() {
        let queued = false;
        const tick = () => { queued = false; try { renderDetailButton(); } catch (e) { log.debug("title page button:", e); } };
        // before the next paint, so Stremio's redraws never show the row without the button
        new MutationObserver(() => { if (!queued && /^#\/detail\//.test(location.hash)) { queued = true; queueMicrotask(tick); } })
            .observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
        window.addEventListener("hashchange", () => { if (detailId() !== detailTitle) { detailTitle = null; detailFor = null; detailLabel = ""; } tick(); });
        changeListeners.push(refreshDetailLabel);
        authListeners.push(refreshDetailLabel);
        mappingListeners.push(tick);
        tick();
    }
