    // --- a MAL entry in the side menu, under Library: the MAL tab, your lists and MAL's own in Discover
    // your first list with a Board row; signed out, MAL's first public one
    function navCatalog() {
        if (signedIn()) {
            const first = STATUSES.find((s) => settings[rowKey(s.key)]) || STATUSES[0];
            return "mal-" + first.key.replace(/_/g, "-");
        }
        const pub = malListsShown();
        return pub.length ? malListId(pub.find((l) => settings[rowKey(malListKey(l.key))]) || pub[0]) : null;
    }
    // with no client ID and signed out there's nothing to show: the tab opens the plugin's settings to sign in
    const navHref = () => navCatalog() ? "#/discover/" + encodeURIComponent(ADDON_URL) + "/" + CATALOG_TYPE + "/" + navCatalog() : "#/settings";
    const onOurDiscover = () => location.hash.startsWith("#/discover/" + encodeURIComponent(ADDON_URL) + "/");

    // The MAL tab is Discover on our addon, opened from the side entry. A MAL list picked in Discover stays Discover.
    // Each history entry remembers which it is, so Back and Forward land on the right one.
    let malTab = false;
    function markHistory(on) {
        const st = history.state && typeof history.state === "object" ? history.state : {};
        if (st.smalTab !== on) history.replaceState(Object.assign({}, st, { smalTab: on }), "");
    }
    function classifyRoute() {
        if (!onOurDiscover()) { malTab = false; return; }
        const st = history.state;
        // a new entry inherits from the page it came from: a list picked on the MAL tab stays on it
        malTab = st && typeof st.smalTab === "boolean" ? st.smalTab : malTab;
        markHistory(malTab);
    }
    const inMalTab = () => malTab && onOurDiscover();
    function openMalTab(href) {
        malTab = true;
        if (location.hash === href) markHistory(true);
    }

    // on the MAL tab Stremio's type menu and the one-option order menu have nothing to offer
    function markMalTabMenus() {
        const on = inMalTab();
        if (on !== document.documentElement.hasAttribute("data-smal-tab")) document.documentElement.toggleAttribute("data-smal-tab", on);
        if (!on) return;
        // Discover's menus: type, catalog, then the catalog's choices
        const boxes = new Set([...document.querySelectorAll('[class*="select-input-"]')].map((el) => el.parentElement));
        for (const box of boxes) {
            [...box.children].filter((el) => /(^| )select-input-/.test(el.className)).forEach((el, i) => {
                const hide = i === 0 || el.textContent.trim() === MAL_ORDER;
                if (hide !== el.hasAttribute("data-smal-hide")) el.toggleAttribute("data-smal-hide", hide);
            });
        }
    }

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
            const mine = new DOMParser().parseFromString(MARK_ICON.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '), "image/svg+xml").documentElement;
            mine.setAttribute("class", icon.getAttribute("class"));
            icon.replaceWith(document.importNode(mine, true));
            tab.addEventListener("click", (e) => {
                if (!navCatalog()) { e.preventDefault(); openPluginSettings(); return; }
                openMalTab(tab.getAttribute("href"));
                renderNav();
            });
            library.after(tab);
        }
        const href = navHref();
        if (tab.getAttribute("href") !== href) tab.setAttribute("href", href);
        // Discover is selected on our page as far as Stremio knows: show ours instead
        const ours = inMalTab();
        if (tab.classList.contains("selected") !== ours) tab.classList.toggle("selected", ours);
        if (discover && ours && discover.classList.contains("selected")) discover.classList.remove("selected");
    }
    function startNav() {
        let queued = false;
        let tick = () => { queued = false; try { renderNav(); } catch (e) { log.debug("side menu:", e); } };
        // before the next paint, so a new menu never shows without the entry for a frame
        const schedule = () => { if (!queued) { queued = true; queueMicrotask(() => tick()); } };
        new MutationObserver(schedule).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
        // Stremio moves "selected" between the tabs itself
        const navClasses = new MutationObserver(schedule);
        const watched = new WeakSet();
        const watchNav = () => {
            for (const nav of document.querySelectorAll('nav[class*="vertical-nav-bar"]')) {
                if (!watched.has(nav)) { navClasses.observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] }); watched.add(nav); }
            }
        };
        ensureStyle("smal-tab-style", 'html[data-smal-tab] [data-smal-hide]{display:none!important}');
        // a phone's bottom bar has no room for one more tab at full width: they share it
        ensureStyle("smal-nav-style", '@media (max-width:640px){nav[class*="vertical-nav-bar"]:has([data-smal-nav])>a{flex-shrink:1;min-width:0}nav[class*="vertical-nav-bar"]:has([data-smal-nav])>a>[class*="label"]{padding-inline:1px}}');
        const base = tick;
        tick = () => { watchNav(); base(); try { markMalTabMenus(); } catch (e) { log.debug("MAL tab menus:", e); } };
        // before Stremio redraws for the new address
        window.addEventListener("hashchange", () => { classifyRoute(); schedule(); }, true);
        classifyRoute();
        onSettings(schedule);
        tick();
    }
