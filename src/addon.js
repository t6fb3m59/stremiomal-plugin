    // --- the MyAnimeList addon: a real Stremio addon whose requests the plugin answers, with no server
    // Stremio's core runs in a worker and fetches addons from there. Stremio Web talks to it through a small bridge that
    // calls whatever function a message names, on either side. The plugin uses that bridge once, to have the worker send
    // requests for ADDON_BASE back to the page, where they're answered from MAL. Everything else in Stremio (rows, Discover,
    // Search, title pages, the Addons page) is Stremio's own.
    const ADDON_BASE = "https://stremiomal.invalid/";
    const ADDON_URL = ADDON_BASE + "manifest.json";
    const ADDON_ID = "community.stremiomal";
    // a type of our own: under "anime", Discover would list other addons' catalogs (Kitsu's) next to the MAL lists
    const CATALOG_TYPE = "MyAnimeList";
    const FORMAT_EXTRA = "Format", ORDER_EXTRA = "Order", MAL_ORDER = "MAL's order";
    // MAL's media types, as the Format filter groups them
    const FORMATS = [
        { label: "TV", types: ["tv"] }, { label: "Movie", types: ["movie"] }, { label: "OVA", types: ["ova"] },
        { label: "ONA", types: ["ona"] }, { label: "Special", types: ["special", "tv_special"] }, { label: "Music", types: ["music"] },
    ];
    const KITSU_ADDON_ID = "community.anime.kitsu";
    const KITSU_ADDON_URL = "https://anime-kitsu.strem.fun/manifest.json";
    const GENRES = ["Action", "Adventure", "Avant Garde", "Award Winning", "Boys Love", "Comedy", "Drama", "Ecchi", "Fantasy", "Girls Love",
        "Gourmet", "Horror", "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Suspense",
        "Isekai", "Mecha", "Music", "Psychological", "School", "Historical", "Military", "Space", "Super Power", "Iyashikei"];
    const LOGO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#14112a"/><defs><clipPath id="b"><path d="M19 15a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v38l-13-9.5l-13 9.5z"/></clipPath></defs><path d="M19 15a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v38l-13-9.5l-13 9.5z" fill="#fff" fill-opacity=".16"/><g clip-path="url(#b)" fill="#7b5bf5"><rect x="15" y="36.05" width="34" height="17.95"/><rect x="15" y="27.05" width="34" height="5.65"/><rect x="15" y="18.8" width="34" height="5.65"/></g></svg>');

    // --- the worker side, sent as source through the bridge (it runs inside Stremio's core worker)
    function workerSide(base, descriptor, after) {
        const state = self.__stremiomalAddon || (self.__stremiomalAddon = {});
        state.descriptor = descriptor;
        // where you keep the addon: a hash of the address of the addon before it ("" for first), or null when not known yet.
        // A hash, as addresses can hold account keys
        state.after = after;
        if (state.installed) return "updated";
        state.installed = true;
        const originalFetch = self.fetch.bind(self);
        const waiting = new Map();
        self.addEventListener("message", (e) => {
            const r = e.data && e.data.response;
            if (r && waiting.has(r.id)) { waiting.get(r.id)(r.result || {}); waiting.delete(r.id); }
        });
        // the page answers through the bridge: it calls window.__stremiomalAddon.handle(url)
        const ask = (url) => new Promise((resolve) => {
            const id = "stremiomal-" + Math.random().toString(36).slice(2);
            waiting.set(id, resolve);
            self.postMessage({ request: { id, path: ["__stremiomalAddon", "handle"], args: [url] } });
        });
        const ours = (a) => !!a && typeof a.transportUrl === "string" && a.transportUrl.startsWith(base);
        const hash = (s) => {
            let h1 = 0x811c9dc5, h2 = 0x01000193;
            for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
            return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
        };
        // the page keeps the place, so it survives restarts and updates
        const remember = (list) => {
            const i = list.findIndex(ours);
            if (i < 0) return;
            const after = i === 0 ? "" : hash(String(list[i - 1] && list[i - 1].transportUrl || ""));
            if (after === state.after) return;
            state.after = after;
            self.postMessage({ request: { id: "stremiomal-place-" + Math.random().toString(36).slice(2), path: ["__stremiomalAddon", "place"], args: [after] } });
        };
        // the addon only works with the plugin, so it never goes to the Stremio account, and stays when the account's list comes back
        async function accountCall(input, init, url) {
            let req = input instanceof Request ? input : new Request(input, init);
            try {
                const text = await req.clone().text();
                const body = text ? JSON.parse(text) : null;
                if (body && Array.isArray(body.addons) && body.addons.some(ours)) {
                    // Stremio saving your addons: note where ours is, then leave it out
                    remember(body.addons);
                    body.addons = body.addons.filter((a) => !ours(a));
                    req = new Request(req.url, { method: req.method, headers: req.headers, body: JSON.stringify(body) });
                }
            } catch (e) { /* not JSON: sent as it is */ }
            const res = await originalFetch(req);
            if (!state.descriptor || !/addonCollectionGet/i.test(url)) return res;
            try {
                const body = await res.clone().json();
                const list = body && body.result && body.result.addons;
                if (Array.isArray(list) && list.some(ours)) remember(list);
                else if (Array.isArray(list)) {
                    // back where you keep it, else at the end
                    const at = state.after === "" ? 0 : list.findIndex((a) => a && typeof a.transportUrl === "string" && hash(a.transportUrl) === state.after) + 1;
                    list.splice(at > 0 || state.after === "" ? at : list.length, 0, state.descriptor);
                    return new Response(JSON.stringify(body), { status: res.status, statusText: res.statusText, headers: res.headers });
                }
            } catch (e) { /* not JSON: passed on as it is */ }
            return res;
        }
        self.fetch = async function (input, init) {
            const url = typeof input === "string" ? input : input && input.url;
            if (url && url.startsWith(base)) {
                const r = await ask(url);
                if (r.error !== undefined) return new Response(JSON.stringify({ error: String(r.error && r.error.message || r.error) }), { status: 500 });
                if (r.data === null || r.data === undefined) return new Response("Not found", { status: 404 });
                return new Response(r.data, { status: 200, headers: { "content-type": "application/json" } });
            }
            if (url && url.startsWith("https://api.strem.io/api/")) return accountCall(input, init, url);
            return originalFetch(input, init);
        };
        return "installed";
    }

    // --- the page side
    let coreWorker = null;
    // Stremio Web created its worker before plugins load: it's found on its next message
    function catchWorker() {
        if (coreWorker) return Promise.resolve(coreWorker);
        return new Promise((resolve, reject) => {
            const original = Worker.prototype.postMessage;
            const timer = setTimeout(() => { Worker.prototype.postMessage = original; reject(new Error("Stremio's core didn't answer")); }, 15000);
            Worker.prototype.postMessage = function (...args) {
                const isCore = args[0] && args[0].request && Array.isArray(args[0].request.path);
                if (isCore) { Worker.prototype.postMessage = original; clearTimeout(timer); coreWorker = this; resolve(this); }
                return original.apply(this, args);
            };
            coreState("ctx"); // any call to the core will do
        });
    }
    // runs a function inside the worker with JSON arguments, through the bridge
    async function runInWorker(fn, ...args) {
        const worker = await catchWorker();
        const id = "stremiomal-" + Math.random().toString(36).slice(2);
        const code = "(" + fn.toString() + ")(" + args.map((a) => JSON.stringify(a)).join(",") + ")";
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => { worker.removeEventListener("message", onMessage); reject(new Error("the worker didn't answer")); }, 10000);
            function onMessage(e) {
                const r = e.data && e.data.response;
                if (!r || r.id !== id) return;
                clearTimeout(timer);
                worker.removeEventListener("message", onMessage);
                if (r.result && "error" in r.result) reject(r.result.error); else resolve(r.result && r.result.data);
            }
            worker.addEventListener("message", onMessage);
            worker.postMessage({ request: { id, path: ["eval"], args: [code] } });
        });
    }

    let kitsuInstalled = false;
    async function profileAddons() {
        const ctx = await coreState("ctx");
        const addons = (ctx && ctx.profile && ctx.profile.addons) || [];
        kitsuInstalled = addons.some((a) => a.manifest && a.manifest.id === KITSU_ADDON_ID);
        return addons;
    }

    // a catalog of MAL's own: its rankings, or its suggestions for you
    const malListId = (l) => (l.user ? "mal-" : "mal-top-") + l.key;
    const malListFor = (id) => MAL_LISTS.find((l) => malListId(l) === id);
    // public lists need a client ID, built in or your own
    const malListsShown = () => MAL_LISTS.filter((l) => (l.user ? signedIn() : signedIn() || !!clientId()));

    function manifest() {
        // your lists once signed in, then MAL's own. Lists without a Board row require a choice: Stremio leaves
        // catalogs with a required extra off the Board, and Discover picks the first option, so the default leads.
        // MAL's lists have only their own order: a one-option choice, hidden on the MAL tab.
        const sorts = [...SORTS].sort((a, b) => (b.value === settings.rowSort) - (a.value === settings.rowSort)).map((x) => x.label);
        const catalogs = STATUSES.filter(() => signedIn()).map((s) => {
            const onBoard = settings[rowKey(s.key)];
            return {
                type: CATALOG_TYPE, id: "mal-" + s.key.replace(/_/g, "-"), name: "MAL " + s.label,
                extra: [{ name: "genre", options: GENRES }, { name: FORMAT_EXTRA, options: FORMATS.map((f) => f.label) },
                    { name: "sort", options: sorts, isRequired: !onBoard }, { name: "skip" }],
                extraSupported: ["genre", FORMAT_EXTRA, "sort", "skip"],
                ...(onBoard ? {} : { extraRequired: ["sort"] }),
            };
        });
        for (const l of malListsShown()) {
            const onBoard = settings[rowKey(malListKey(l.key))];
            catalogs.push({
                type: CATALOG_TYPE, id: malListId(l), name: "MAL " + l.label,
                extra: [...(onBoard ? [] : [{ name: ORDER_EXTRA, options: [MAL_ORDER], isRequired: true }]), { name: "skip" }],
                extraSupported: [...(onBoard ? [] : [ORDER_EXTRA]), "skip"],
                ...(onBoard ? {} : { extraRequired: [ORDER_EXTRA] }),
            });
        }
        if (settings.searchCatalog) catalogs.push({ type: CATALOG_TYPE, id: "mal-search", name: "MAL Search", extra: [{ name: "search", isRequired: true }], extraSupported: ["search"], extraRequired: ["search"] });
        const resources = ["catalog"];
        if (!kitsuInstalled) resources.push({ name: "meta", types: ["series", "movie"], idPrefixes: ["mal"] });
        return {
            id: ADDON_ID, name: "MyAnimeList", logo: LOGO,
            description: "Your MyAnimeList lists and MAL's own (Top Airing, Most Popular and more), from the StremioMAL plugin for Stremio Enhanced. The plugin installs and updates it on this device only: change it in the plugin's settings.",
            types: [CATALOG_TYPE, "series", "movie"], resources, catalogs, idPrefixes: kitsuInstalled ? [] : ["mal"],
            behaviorHints: { configurable: false, configurationRequired: false }, version: VERSION,
        };
    }
    const descriptor = () => ({ transportUrl: ADDON_URL, manifest: manifest(), flags: { official: false, protected: false } });

    // --- answers
    const idFor = (node) => {
        if (kitsuInstalled) return "mal:" + node.id;
        const imdb = M.malToImdb.get(node.id);
        if (imdb) return "tt" + String(imdb).padStart(7, "0");
        return "mal:" + node.id;
    };
    function metaPreview(node, listStatus, rank) {
        const year = node.start_date ? node.start_date.slice(0, 4) : node.start_season ? String(node.start_season.year) : "";
        const status = listStatus ? describeEntry(listStatus, node.num_episodes || 0) : "";
        return {
            id: idFor(node), type: node.media_type === "movie" ? "movie" : "series", name: node.title,
            poster: node.main_picture && (node.main_picture.large || node.main_picture.medium), posterShape: "poster",
            genres: (node.genres || []).map((g) => g.name), releaseInfo: year,
            // MAL's score isn't an IMDb rating, so it goes with the text, not under Stremio's IMDb badge
            description: [rank && "#" + rank + " on MAL.", status && status + ".", listStatus && listStatus.score && "Your score: " + listStatus.score + ".",
                node.mean && "Average on MAL: " + node.mean + ".", node.synopsis].filter(Boolean).join(" "),
        };
    }
    const SORTERS = {
        updated: (a, b) => String(b.list_status.updated_at || "").localeCompare(String(a.list_status.updated_at || "")),
        title: (a, b) => a.node.title.localeCompare(b.node.title),
        score: (a, b) => (b.list_status.score || 0) - (a.list_status.score || 0),
        aired: (a, b) => String(b.node.start_date || "").localeCompare(String(a.node.start_date || "")),
    };
    function parseExtra(segment) {
        const extra = {};
        if (!segment) return extra;
        for (const part of segment.split("&")) {
            const i = part.indexOf("=");
            if (i > 0) { try { extra[decodeURIComponent(part.slice(0, i))] = decodeURIComponent(part.slice(i + 1)); } catch (e) { /* bad encoding */ } }
        }
        return extra;
    }
    async function catalog(id, extra) {
        if (id === "mal-search") {
            const q = (extra.search || "").trim();
            if (q.length < 3) return { metas: [] };
            const r = await mal("GET", "/anime", { query: { q: q.slice(0, 64), limit: 50, fields: BASE_FIELDS } });
            return { metas: ((r && r.data) || []).map((d) => metaPreview(d.node, null)) };
        }
        const list = malListFor(id);
        if (list) {
            if (!malListsShown().includes(list)) return { metas: [] };
            const skip = Math.max(0, parseInt(extra.skip, 10) || 0);
            const items = await getMalList(list, skip);
            return { metas: items.map((d) => metaPreview(d.node, d.node.my_list_status || null, d.ranking && d.ranking.rank)) };
        }
        const status = id.replace(/^mal-/, "").replace(/-/g, "_");
        if (!STATUSES.some((s) => s.key === status) || !signedIn()) return { metas: [] };
        let items = await getList(status);
        if (extra.genre) items = items.filter((it) => (it.node.genres || []).some((g) => g.name === extra.genre));
        const format = FORMATS.find((f) => f.label === extra[FORMAT_EXTRA]);
        if (format) items = items.filter((it) => format.types.includes(it.node.media_type));
        const sort = (SORTS.find((s) => s.label === extra.sort) || {}).value || settings.rowSort;
        items = [...items].sort(SORTERS[sort] || SORTERS.updated);
        const skip = Math.max(0, parseInt(extra.skip, 10) || 0);
        return { metas: items.slice(skip, skip + 100).map((it) => metaPreview(it.node, it.list_status)) };
    }
    // only asked for when the Kitsu addon isn't installed
    async function meta(type, id) {
        const m = /^mal:(\d+)$/.exec(id);
        if (!m) return null;
        const a = await getAnimeCached(Number(m[1]));
        if (!a) return null;
        const preview = metaPreview(a, a.my_list_status);
        const full = Object.assign(preview, { id, type, background: a.main_picture && a.main_picture.large });
        if (type === "series") {
            const count = a.num_episodes || Math.max((a.my_list_status && a.my_list_status.num_episodes_watched) || 0, 1);
            full.videos = Array.from({ length: count }, (_, i) => ({ id: id + ":" + (i + 1), title: "Episode " + (i + 1), season: 1, episode: i + 1, released: a.start_date ? new Date(a.start_date).toISOString() : undefined }));
        } else full.behaviorHints = { defaultVideoId: id };
        return { meta: full };
    }
    // what the worker asks: a JSON string, or null for "not found"
    async function handleAddonRequest(url) {
        const path = url.slice(ADDON_BASE.length);
        try {
            // no core calls in here: the core is waiting on this answer
            if (path === "manifest.json") return JSON.stringify(manifest());
            let m = /^catalog\/([^/]+)\/([^/]+?)(?:\/([^/]+))?\.json$/.exec(path);
            if (m) return JSON.stringify(await catalog(decodeURIComponent(m[2]), parseExtra(m[3])));
            m = /^meta\/([^/]+)\/([^/]+)\.json$/.exec(path);
            if (m) { const r = await meta(decodeURIComponent(m[1]), decodeURIComponent(m[2])); return r ? JSON.stringify(r) : null; }
            return null;
        } catch (e) {
            log.warn("the MyAnimeList addon couldn't answer", path + ":", e.message || e);
            if (e.signedOut) return JSON.stringify({ metas: [] });
            throw e;
        }
    }

    // --- the addon in Stremio's profile
    let addonReady = false, ourAction = false;
    async function ensureAddon() {
        const addons = await profileAddons();
        const installed = addons.find((a) => a.transportUrl === ADDON_URL);
        if (!settings.listsInStremio) {
            if (installed) { ourAction = true; coreDispatch({ action: "Ctx", args: { action: "UninstallAddon", args: installed } }); ourAction = false; }
            await runInWorker(workerSide, ADDON_BASE, null, load("addonPlace", null)).catch(() => {});
            return false;
        }
        const d = descriptor();
        await runInWorker(workerSide, ADDON_BASE, d, load("addonPlace", null));
        ourAction = true;
        if (!installed) coreDispatch({ action: "Ctx", args: { action: "InstallAddon", args: d } });
        else if (installed.manifest.version !== d.manifest.version || load("addonPrint", "") !== fingerprint(JSON.stringify(d.manifest))) {
            // a new manifest whenever what the addon offers changes, so Stremio takes it
            coreDispatch({ action: "Ctx", args: { action: "UpgradeAddon", args: d } });
        }
        store("addonPrint", fingerprint(JSON.stringify(d.manifest)));
        ourAction = false;
        log.info(installed ? "MyAnimeList addon up to date" : "MyAnimeList addon installed");
        return true;
    }
    // the Board fetched the addon's rows before the plugin was there to answer, or what it offers changed: ask again.
    // Stremio keeps a row it already has (even a failed one) when asked to load the same one again, so fresh
    // (your lists changed, or a row failed) unloads the Board first.
    // where you are on the Board: its scroll, and each row's (by title)
    function boardScroll() {
        const rows = [...document.querySelectorAll('[class*="board-row"]')].filter((r) => r.offsetParent);
        const page = rows[0] && rows[0].closest('[class*="board-content"]');
        if (!page) return null;
        const left = new Map(), before = new WeakSet();
        for (const r of rows) {
            const items = r.querySelector('[class*="meta-items-container"]');
            const title = r.querySelector('[class*="header"]');
            if (items) before.add(items);
            if (items && title && items.scrollLeft > 0) left.set(title.textContent, items.scrollLeft);
        }
        return { top: page.scrollTop, left, before };
    }
    // put it back while the rows come back in: a few seconds at most, and never against you scrolling
    function restoreBoardScroll(saved) {
        if (!saved) return;
        const until = Date.now() + 4000;
        let stopped = false;
        const stop = () => { stopped = true; };
        const events = ["wheel", "keydown", "pointerdown", "touchstart"];
        for (const ev of events) window.addEventListener(ev, stop, { capture: true, once: true, passive: true });
        // a row Stremio draws again is a new element, at its start
        const done = new WeakSet();
        const step = () => {
            if (stopped || Date.now() > until) { for (const ev of events) window.removeEventListener(ev, stop, { capture: true }); return; }
            const rows = [...document.querySelectorAll('[class*="board-row"]')].filter((r) => r.offsetParent);
            const page = rows[0] && rows[0].closest('[class*="board-content"]');
            if (page && page.scrollTop !== saved.top && page.scrollHeight - page.clientHeight >= saved.top) page.scrollTop = saved.top;
            for (const r of rows) {
                const items = r.querySelector('[class*="meta-items-container"]');
                const title = r.querySelector('[class*="header"]');
                const want = title && saved.left.get(title.textContent);
                if (!want || !items || done.has(items) || saved.before.has(items)) continue;
                if (items.scrollWidth - items.clientWidth >= want) { items.scrollLeft = want; done.add(items); }
            }
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }
    function reloadBoard(fresh = false, tries = 3) {
        if (fresh) { restoreBoardScroll(boardScroll()); coreDispatch({ action: "Unload" }, "board"); }
        coreDispatch({ action: "Load", args: { model: "CatalogsWithExtra", args: { extra: [] } } }, "board");
        // a row asked for just before the plugin answered fails: ask again, a few times at most
        if (tries > 0) setTimeout(() => coreState("board").then((b) => {
            const failed = ((b && b.catalogs) || []).some((r) => r && r.addon && r.addon.manifest && r.addon.manifest.id === ADDON_ID
                && r.content && r.content.type === "Err" && /fetch/i.test(String(r.content.content)));
            if (failed) reloadBoard(true, tries - 1);
        }), 1500);
        // and a MAL list open in Discover (Stremio reloaded on the MAL tab, say)
        if (onOurDiscover()) coreState("discover").then((d) => {
            const request = d && d.selected && d.selected.request;
            if (request && request.base === ADDON_URL) coreDispatch({ action: "Load", args: { model: "CatalogWithFilters", args: { request } } }, "discover");
        });
    }

    // removing the addon on the Addons page turns the setting off, instead of the plugin putting it back
    function watchUninstall() {
        const core = stremioCore();
        if (!core || core.dispatch.__stremiomal) return;
        const original = core.dispatch;
        const wrapped = function (action, ...rest) {
            try {
                const a = action && action.action === "Ctx" && action.args;
                // you moved, hid or renamed a row in Content: remember it as it is
                if (!ourAction && a && /^UpdateContent(Position|Visibility|Title)$/.test(a.action)) setTimeout(syncContentPlaces, 500);
                if (!ourAction && a && a.action === "UninstallAddon" && a.args && a.args.transportUrl === ADDON_URL) {
                    log.info("the MyAnimeList addon was uninstalled on the Addons page: turning off Your lists in Stremio");
                    setTimeout(() => setSetting("listsInStremio", false), 0);
                }
                if (a && (a.action === "InstallAddon" || a.action === "UninstallAddon") && a.args && a.args.manifest && a.args.manifest.id === KITSU_ADDON_ID) setTimeout(() => ensureAddon().then(() => reloadBoard(true)).catch(() => {}), 500);
            } catch (e) { /* never in Stremio's way */ }
            return original.call(this, action, ...rest);
        };
        wrapped.__stremiomal = true;
        core.dispatch = wrapped;
    }
    // --- your places for the MAL rows in Stremio's Content settings (accounts that have them)
    // Stremio saves Content's order by each row's number in the list of all addons' catalogs. When a catalog comes or goes
    // (a Board row turned on or off, an addon updated) the numbers shift and saved places land on the wrong rows.
    // So StremioMAL remembers which row was above each MAL row, and when the set of rows changes it puts the MAL rows back
    // with Content's own move. Only MAL rows are moved. When only the order changed, that was you (or another device):
    // it is remembered, never undone. Rows are remembered by a hash, so no addon address is stored.
    const placeHash = (s) => {
        let h1 = 0x811c9dc5, h2 = 0x01000193;
        for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
        return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
    };
    let placesBusy = false, placesAgain = false;
    const ourEntry = (e) => e && e.addon && e.addon.manifest && e.addon.manifest.id === ADDON_ID;
    // { [profile]: { rows: hash of every row's key, above: { row: row above, "" when first }, hidden: { row: bool }, title: { row: title|null } } }
    const loadPlaces = () => { const p = load("contentPlaces2", null); return p && typeof p === "object" ? p : {}; };
    async function contentNow() {
        const ctx = await coreState("ctx");
        const all = (ctx && Array.isArray(ctx.contentSettings)) ? ctx.contentSettings : null;
        if (!all || !all.length) return null;
        const profiles = Array.isArray(ctx.userProfiles) ? ctx.userProfiles : [];
        const selected = profiles.find((p) => p && p.selected);
        const user = ctx.profile && ctx.profile.auth && ctx.profile.auth.user;
        const profile = (selected && selected._id) || (user && user._id);
        if (!profile) return null;
        const groups = new Map();
        for (const e of all) { if (!groups.has(e.group)) groups.set(e.group, []); groups.get(e.group).push(e); }
        for (const g of groups.values()) g.sort((a, b) => a.position - b.position);
        const ties = [...groups.values()].some((g) => g.some((e, i) => i > 0 && g[i - 1].position === e.position));
        const rows = placeHash(all.map((e) => e.key).sort().join("\n"));
        return { profile, groups, rows, ties };
    }
    const placeMove = (key, position) => { ourAction = true; coreDispatch({ action: "Ctx", args: { action: "UpdateContentPosition", args: { key, position } } }); ourAction = false; };
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    // the order a group should have: other rows as they are, each remembered MAL row right below the row it was below
    function wantedOrder(g, mem) {
        const h = (e) => placeHash(e.key);
        const present = new Set(g.map(h));
        // a row above that is gone: the row that was above that one, and so on
        const aboveOf = (id) => {
            let a = mem.above[id];
            for (let n = 0; n < 50 && a && !present.has(a) && a in mem.above; n++) a = mem.above[a];
            return a === "" || present.has(a) ? a : undefined;
        };
        const placed = g.filter((e) => !ourEntry(e) || aboveOf(h(e)) === undefined);
        const todo = g.filter((e) => !placed.includes(e));
        const wasHere = new Set(mem.seen || []);
        while (todo.length) {
            // a row whose row above is already placed; rows that were already here before the ones coming back
            const ready = todo.filter((e) => { const a = aboveOf(h(e)); return a === "" || !todo.some((t) => h(t) === a); });
            if (!ready.length) { placed.push(...todo); break; }
            const e = ready.find((x) => wasHere.has(h(x))) || ready[0];
            todo.splice(todo.indexOf(e), 1);
            const a = aboveOf(h(e));
            placed.splice(a === "" ? 0 : placed.findIndex((x) => h(x) === a) + 1, 0, e);
        }
        return placed.map((e) => e.key);
    }
    async function restorePlaces(now, mem) {
        if (now.ties) {
            // rows sharing a number: Content's move numbers them from its own order, so let it do that first
            for (const g of now.groups.values()) if (g.some((e, i) => i > 0 && g[i - 1].position === e.position)) placeMove(g[0].key, 0);
            await pause(300);
            now = await contentNow();
            if (!now) return;
        }
        for (const [name, start] of now.groups) {
            const want = wantedOrder(start, mem);
            for (let n = 0; n < want.length + 5; n++) {
                const cur = now.groups.get(name).map((e) => e.key);
                const i = cur.findIndex((k, j) => k !== want[j]);
                if (i < 0) break;
                // the MAL row that belongs here, or the MAL row that belongs further down; never another addon's row
                const byKey = new Map(now.groups.get(name).map((e) => [e.key, e]));
                const key = ourEntry(byKey.get(want[i])) ? want[i] : cur[i];
                if (!ourEntry(byKey.get(key))) break;
                placeMove(key, want.indexOf(key));
                await pause(200);
                now = await contentNow();
                if (!now || !now.groups.has(name)) return;
            }
        }
        // hidden and renamed rows are saved by the same numbers, so they can land on the wrong row too
        for (const g of now.groups.values()) for (const e of g) {
            const id = placeHash(e.key);
            if (!ourEntry(e) || !(id in mem.above)) continue;
            if (id in mem.hidden && !!mem.hidden[id] !== !!e.hidden) { ourAction = true; coreDispatch({ action: "Ctx", args: { action: "UpdateContentVisibility", args: { key: e.key, state: !mem.hidden[id] } } }); ourAction = false; }
            if (id in mem.title && (mem.title[id] || null) !== (e.title || null)) { ourAction = true; coreDispatch({ action: "Ctx", args: { action: "UpdateContentTitle", args: { key: e.key, title: mem.title[id] || null } } }); ourAction = false; }
        }
        await pause(300);
    }
    async function syncContentPlaces() {
        if (placesBusy) { placesAgain = true; return; }
        placesBusy = true;
        try {
            let now = await contentNow();
            if (!now) return;
            const all = loadPlaces();
            const mem = all[now.profile];
            if (mem && mem.rows !== now.rows) {
                await restorePlaces(now, mem);
                // and save it to your account as it is now: an order saved for the old rows would land on the wrong rows
                // the next time Stremio starts
                ourAction = true; coreDispatch({ action: "Ctx", args: { action: "PushContentSettingsToAPI" } }); ourAction = false;
                now = await contentNow();
                if (!now) return;
            }
            // note where every MAL row is now
            const next = mem || { above: {}, hidden: {}, title: {} };
            next.seen = [];
            for (const g of now.groups.values()) g.forEach((e, i) => {
                if (!ourEntry(e)) return;
                const id = placeHash(e.key);
                next.seen.push(id);
                next.above[id] = i === 0 ? "" : placeHash(g[i - 1].key);
                next.hidden[id] = !!e.hidden;
                next.title[id] = e.title || null;
            });
            next.rows = now.rows;
            all[now.profile] = next;
            store("contentPlaces2", all);
        } catch (e) {
            log.debug("Content places:", e);
        } finally {
            placesBusy = false;
            if (placesAgain) { placesAgain = false; setTimeout(syncContentPlaces, 300); }
        }
    }
    // after the addon changes, once Stremio has redone Content
    const syncPlacesSoon = () => { setTimeout(syncContentPlaces, 1000); setTimeout(syncContentPlaces, 4000); };

    async function startAddon() {
        window.__stremiomalAddon = { handle: handleAddonRequest, place: (after) => { if (typeof after === "string") store("addonPlace", after); return null; } };
        try {
            await ensureAddon();
            addonReady = true;
            watchUninstall();
            reloadBoard();
            syncPlacesSoon();
            // your own moves in Content are noted when you leave the page
            window.addEventListener("hashchange", () => setTimeout(syncContentPlaces, 500));
        } catch (e) {
            problem("Your lists can't be shown in Stremio", "This version of Stremio doesn't let StremioMAL in. Tracking still works.", e);
        }
        onSettings((keys) => {
            if (!keys.some((k) => k === "listsInStremio" || k === "searchCatalog" || k.startsWith("row"))) return;
            ensureAddon().then(() => { reloadBoard(); syncPlacesSoon(); }).catch((e) => log.warn("couldn't update the MyAnimeList addon:", e));
        });
        // lists changed (an update, Undo, a menu): the Board shows it now when it's open, else next time it's opened
        let boardStale = false, boardTimer = null;
        const onBoard = () => /^#\/?$/.test(location.hash.split("?")[0]);
        listListeners.push(() => {
            if (!onBoard()) { boardStale = true; return; }
            clearTimeout(boardTimer);
            boardTimer = setTimeout(() => reloadBoard(true), 300);
        });
        window.addEventListener("hashchange", () => {
            if (boardStale && onBoard()) { boardStale = false; reloadBoard(true); }
        });
        // signing in or out changes the rows the addon offers
        let wasSignedIn = signedIn();
        authListeners.push(() => {
            listsChanged();
            if (signedIn() === wasSignedIn) return;
            wasSignedIn = signedIn();
            ensureAddon().then(() => { reloadBoard(); syncPlacesSoon(); }).catch((e) => log.warn("couldn't update the MyAnimeList addon:", e));
        });
    }
