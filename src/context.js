    // --- right-click: posters and episode rows
    // React props of a DOM node, walking up a few fibers until test() finds what we need
    function reactProp(el, test, depth = 8) {
        const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
        for (let f = key && el[key], i = 0; f && i < depth; f = f.return, i++) {
            const v = f.memoizedProps && test(f.memoizedProps);
            if (v) return v;
        }
        return null;
    }
    // a poster: its title ID and name, from the link Stremio gives it
    function posterInfo(item) {
        const link = item.querySelector('a[href^="#/detail/"]');
        if (!link) return null;
        const parts = link.getAttribute("href").replace(/^#\//, "").split("/").map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
        return { id: parts[2], title: link.getAttribute("title") || "" };
    }
    // a MAL entry for a title, or null when it isn't a known anime
    function titleTargets(id) {
        return resolveTitle(id).map((t) => ({ malId: t.malId, season: t.season }));
    }

    // adds our option at the end of a Stremio menu that just opened, styled like its own options
    function addMenuOption(menu, optionSel, label, run) {
        const model = menu.querySelector(optionSel);
        if (!model || menu.querySelector("[data-smal-option]")) return;
        const opt = model.cloneNode(true);
        opt.dataset.smalOption = "1";
        opt.removeAttribute("href");
        if (opt.title !== undefined) opt.title = label;
        const text = opt.querySelector('[class*="label"]') || opt;
        text.textContent = label;
        // ours first: Stremio's handlers belong to the node we cloned, not this one
        opt.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); run(); }, true);
        opt.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); run(); } }, true);
        model.parentElement.appendChild(opt);
    }
    // Stremio closes its menus on Escape
    function closeStremioMenu() {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }));
    }
    // waits (briefly) for a node to show up, without polling
    function nextNode(test, root = document.body, patience = 1000) {
        const now = test();
        if (now) return Promise.resolve(now);
        return new Promise((resolve) => {
            const mo = new MutationObserver(() => { const n = test(); if (n) { mo.disconnect(); clearTimeout(t); resolve(n); } });
            const t = setTimeout(() => { mo.disconnect(); resolve(null); }, patience);
            mo.observe(root, { childList: true, subtree: true });
        });
    }

    function onContextMenu(e) {
        if (e.ctrlKey || e.shiftKey || !M.ready) return;
        const at = { x: e.clientX, y: e.clientY };
        // an episode row: Stremio opens its own menu there, ours is added to it
        const row = e.target.closest('[class*=" video-"][title], [class^="video-"][title]');
        if (row) {
            const video = reactProp(row, (p) => p.video && p.video.id && p.video);
            if (!video) return;
            const meta = reactProp(row, (p) => p.metaItem, 20);
            const videos = meta && meta.videos;
            const r = resolveVideo(video.id, videos);
            if (!r) return;
            nextNode(() => row.querySelector('[class*="menu-container-"]'), row).then((menu) => {
                const label = "MyAnimeList: episode " + r.episode;
                if (menu) addMenuOption(menu, '[class*="option-"][title]', label, () => { closeStremioMenu(); openMalMenu([{ malId: r.malId }], at, { episode: r.episode }); });
                else openMalMenu([{ malId: r.malId }], at, { episode: r.episode });
            });
            return;
        }
        const item = e.target.closest('[class*="meta-item-container"]');
        if (!item) return;
        const info = posterInfo(item);
        const targets = info && titleTargets(info.id);
        if (!targets || !targets.length) return;
        // posters with options (Continue watching, Library) open Stremio's menu: ours goes in it; the rest get ours
        if (item.querySelector('[class*="menu-label-container"]')) {
            nextNode(() => document.querySelector('[class*="menu-container-"] > [class*="option-container-"]')).then((opt) => {
                if (opt) addMenuOption(opt.parentElement, '[class*="option-container-"]', "MyAnimeList", () => { closeStremioMenu(); openMalMenu(targets, at, { title: info.title }); });
                else openMalMenu(targets, at, { title: info.title });
            });
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        openMalMenu(targets, at, { title: info.title });
    }
    function startContextMenus() {
        document.addEventListener("contextmenu", onContextMenu, true);
    }
