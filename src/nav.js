    // --- a MyAnimeList entry in the side menu, under Library: your lists in Discover
    const NAV_ICON = '<svg viewBox="0 0 512 512" aria-hidden="true"><path d="M144 72h224a24 24 0 0 1 24 24v344l-136-96-136 96V96a24 24 0 0 1 24-24z" fill="none" stroke="currentColor" stroke-width="40" stroke-linejoin="round"/><path d="M120 280h272v160l-136-96-136 96z" fill="currentColor"/></svg>';
    function navCatalog() {
        if (!signedIn()) return null;
        const first = STATUSES.find((s) => settings[rowKey(s.key)]) || STATUSES[0];
        return "mal-" + first.key.replace(/_/g, "-");
    }
    // signed out there are no lists to show: the tab opens the plugin's settings to sign in
    const navHref = () => navCatalog() ? "#/discover/" + encodeURIComponent(ADDON_URL) + "/anime/" + navCatalog() : "#/settings";
    const onOurDiscover = () => location.hash.startsWith("#/discover/" + encodeURIComponent(ADDON_URL) + "/");

    // each open page has its own side menu: every one gets the entry
    function renderNav() {
        const want = settings.navTab && settings.listsInStremio && addonReady;
        for (const nav of document.querySelectorAll('nav[class*="vertical-nav-bar"]')) renderNavIn(nav, want);
    }
    function renderNavIn(nav, want) {
        const old = nav.querySelector("[data-smal-nav]");
        if (!want) { if (old) old.remove(); return; }
        const library = nav.querySelector('a[href="#/library"]');
        const discover = nav.querySelector('a[href="#/discover"]');
        if (!library) return;
        let tab = old;
        if (!tab) {
            tab = library.cloneNode(true);
            tab.dataset.smalNav = "1";
            tab.classList.remove("selected");
            tab.title = "MyAnimeList";
            // Stremio's labels are one short word: the full name is the tooltip
            tab.querySelector('[class*="label-"]').textContent = "MAL";
            const icon = tab.querySelector("svg");
            const mine = new DOMParser().parseFromString(NAV_ICON.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '), "image/svg+xml").documentElement;
            mine.setAttribute("class", icon.getAttribute("class"));
            icon.replaceWith(document.importNode(mine, true));
            tab.addEventListener("click", (e) => { if (!signedIn()) { e.preventDefault(); openPluginSettings(); } });
            library.after(tab);
        }
        const href = navHref();
        if (tab.getAttribute("href") !== href) tab.setAttribute("href", href);
        // Discover is selected on our page as far as Stremio knows: show ours instead
        const ours = onOurDiscover();
        if (tab.classList.contains("selected") !== ours) tab.classList.toggle("selected", ours);
        if (discover && ours && discover.classList.contains("selected")) discover.classList.remove("selected");
    }
    function startNav() {
        let queued = false;
        let tick = () => { queued = false; try { renderNav(); } catch (e) { log.debug("side menu:", e); } };
        const schedule = () => { if (!queued) { queued = true; setTimeout(tick, 30); } };
        new MutationObserver(schedule).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
        // Stremio moves "selected" between the tabs itself
        const navClasses = new MutationObserver(schedule);
        const watched = new WeakSet();
        const watchNav = () => {
            for (const nav of document.querySelectorAll('nav[class*="vertical-nav-bar"]')) {
                if (!watched.has(nav)) { navClasses.observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] }); watched.add(nav); }
            }
        };
        const base = tick;
        tick = () => { watchNav(); base(); };
        window.addEventListener("hashchange", schedule);
        onSettings(schedule);
        tick();
    }
