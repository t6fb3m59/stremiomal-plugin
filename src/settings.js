    // --- settings (Stremio Enhanced's settings page for the plugin)
    const STATUSES = [
        { key: "watching", label: "Watching" },
        { key: "plan_to_watch", label: "Plan to watch" },
        { key: "on_hold", label: "On hold" },
        { key: "completed", label: "Completed" },
        { key: "dropped", label: "Dropped" },
    ];
    const statusLabel = (s) => (STATUSES.find((x) => x.key === s) || { label: s }).label;
    const rowKey = (status) => "row_" + status;
    // MAL's own lists, in MAL's order: its rankings (key: ranking_type) and its suggestions for you
    const MAL_LISTS = [
        { key: "suggested", label: "Suggested for you", user: true, board: true },
        { key: "airing", label: "Top Airing", board: true },
        { key: "upcoming", label: "Top Upcoming" },
        { key: "all", label: "Top Anime" },
        { key: "tv", label: "Top TV Series" },
        { key: "movie", label: "Top Movies" },
        { key: "ova", label: "Top OVAs" },
        { key: "special", label: "Top Specials" },
        { key: "bypopularity", label: "Most Popular" },
        { key: "favorite", label: "Most Favorited" },
    ];
    const malListKey = (key) => "mal_" + key;

    const percentOptions = (values) => values.map((v) => ({ label: v + "%", value: String(v) }));
    const SORTS = [
        { label: "Last updated", value: "updated" }, { label: "Title", value: "title" },
        { label: "Your score", value: "score" }, { label: "First aired", value: "aired" },
    ];
    const PREFS = [
        // replaced by the account box (sign in, mapping data, last update) when the page opens
        { key: "account", type: "input", label: "MyAnimeList account", def: "",
            description: "Type sign in here and save to sign in to MyAnimeList. (Normally this page shows your account and a Sign in button instead of this field.)" },
        { key: "listsInStremio", type: "toggle", label: "Your lists in Stremio", def: true,
            description: "Shows your MAL lists in Stremio as an addon called MyAnimeList: rows on the Board, in Discover and in Search. It only works with this plugin, so it stays on this device: it isn't saved to your Stremio account, and your other devices never see it." },
        ...STATUSES.map((s) => ({ key: rowKey(s.key), type: "toggle", label: "Board row: " + s.label, def: s.key === "watching" || s.key === "plan_to_watch",
            description: "Show your " + s.label + " list as a row on the Board. The MAL tab always has all your lists." })),
        ...MAL_LISTS.map((l) => ({ key: rowKey(malListKey(l.key)), type: "toggle", label: "Board row: MAL " + l.label, def: !!l.board,
            description: l.user ? "MyAnimeList's suggestions for you, from your list, as a row on the Board. Only when you're signed in."
                : "MyAnimeList's " + l.label + " list as a row on the Board, in MAL's order. The MAL tab always has it." })),
        { key: "rowSort", type: "select", label: "Sort lists by", def: "updated",
            options: SORTS,
            description: "The order of your lists' rows on the Board. The MAL tab lets you pick another order." },
        { key: "searchCatalog", type: "toggle", label: "Search MyAnimeList", def: true,
            description: "Adds a MAL Search row to Stremio's search results." },
        { key: "navTab", type: "toggle", label: "MyAnimeList in the side menu", def: true,
            description: "A MAL entry under Library that opens your lists and MAL's own (Top Airing, Most Popular and more)." },
        { key: "markAt", type: "select", label: "Count an episode once you're past", def: "70",
            options: [...percentOptions([70, 80, 90]), { label: "Its end", value: "end" }],
            description: "How far into an episode you need to be before it updates your list. 70% is where Stremio marks an episode watched." },
        { key: "guard", type: "select", label: "Watched guard", def: "60",
            options: [{ label: "Off", value: "0" }, ...percentOptions([50, 60, 70, 80, 90])],
            description: "How much of an episode must actually have played, so skimming through it doesn't mark it watched. Skipping an opening or ending still counts; jumping to the end doesn't. Watching in two sittings counts when it's the same file, within 7 days." },
        { key: "addUnlisted", type: "toggle", label: "Add titles that aren't on your list", def: true,
            description: "When you watch an anime that isn't on your list, add it as Watching (or Completed after its last episode)." },
        { key: "notices", type: "select", label: "Notifications", def: "problems",
            options: [{ label: "All", value: "all" }, { label: "Problems only", value: "problems" }, { label: "Off", value: "off" }],
            description: "Problems only: a pop-up when something goes wrong. All: also one each time an episode you watched updates your list, with Undo. Changes you make in the MyAnimeList menu show there instead. Undo is always on this page." },
        { key: "mappingRefresh", type: "select", label: "Check the ID mapping data", def: "weekly",
            options: [{ label: "Daily", value: "daily" }, { label: "Weekly", value: "weekly" }, { label: "Monthly", value: "monthly" }, { label: "Never", value: "off" }],
            description: "The public data that matches Stremio's titles to MAL entries, from GitHub (Fribb/anime-lists and TheBeastLT/stremio-kitsu-anime). Downloaded once at install; a check downloads nothing when it hasn't changed." },
        { key: "logLevel", type: "select", label: "Console log", def: "warn",
            options: [{ label: "Problems only", value: "warn" }, { label: "What it does", value: "info" }, { label: "Everything (for troubleshooting)", value: "debug" }],
            description: "How much StremioMAL writes to the developer tools console. Never includes tokens or sign-in codes." },
        { key: "clientId", type: "input", label: "Advanced: MAL client ID", def: "",
            description: "Leave empty to use StremioMAL's own. To use your own MAL API app, create one at myanimelist.net/apiconfig (App Type: other, App Redirect URL: https://t6fb3m59.github.io/stremiomal/) and paste its client ID here, then sign in again." },
    ];

    const settings = Object.assign(Object.fromEntries(PREFS.map((p) => [p.key, p.def])), load("settings", {}));
    delete settings.account;
    const applyLogLevel = () => { logLevel = LOG_LEVELS[settings.logLevel] || LOG_LEVELS.warn; };
    applyLogLevel();
    const saveSettings = () => store("settings", settings);
    const settingsListeners = [];
    const onSettings = (fn) => settingsListeners.push(fn);

    const seAPI = typeof StremioEnhancedAPI !== "undefined" && StremioEnhancedAPI && typeof StremioEnhancedAPI.registerSettings === "function" ? StremioEnhancedAPI : null;
    function prefValue(p, v) {
        if (v === undefined || v === null) return undefined;
        if (p.type === "toggle") return v === true || v === "true";
        if (p.type === "input") return String(v).trim();
        return p.options.some((o) => o.value === v) ? v : undefined;
    }
    function applyPrefs(values) {
        const changed = [];
        for (const p of PREFS) {
            if (p.key === "account") { if (values.account) accountTyped(values.account); continue; }
            const v = prefValue(p, values[p.key]);
            if (v !== undefined && settings[p.key] !== v) { settings[p.key] = v; changed.push(p.key); }
        }
        if (!changed.length) return;
        applyLogLevel();
        saveSettings();
        log.info("settings changed:", changed.join(", "));
        for (const fn of settingsListeners) { try { fn(changed); } catch (e) { log.error("applying settings failed:", e); } }
    }
    async function initSettings() {
        if (!seAPI) { log.warn("Stremio Enhanced's settings API is missing: StremioMAL uses its defaults"); return; }
        try {
            await seAPI.registerSettings(PREFS.map((p) => {
                const o = { key: p.key, type: p.type, label: p.label, defaultValue: p.def };
                if (p.description) o.description = p.description;
                if (p.options) o.options = p.options;
                return o;
            }));
        } catch (e) {
            // already registered after a reload
            if (!/already/i.test(String((e && e.message) || e))) log.warn("couldn't register the settings page:", e);
        }
        try {
            const values = {};
            for (const p of PREFS) {
                const v = await seAPI.getSetting(p.key);
                // the settings page only shows stored values, so store the defaults
                if (v === null || v === undefined) await seAPI.saveSetting(p.key, p.key === "account" ? "" : settings[p.key]);
                else values[p.key] = v;
            }
            applyPrefs(values);
            if (typeof seAPI.onSettingsSaved === "function") seAPI.onSettingsSaved((all) => applyPrefs(all || {}));
        } catch (e) { log.warn("couldn't read the plugin settings:", e); }
    }
    // a setting changed by the plugin itself, kept in step with the settings page
    function setSetting(key, value) {
        settings[key] = value;
        saveSettings();
        if (seAPI) seAPI.saveSetting(key, value).catch(() => {});
        for (const fn of settingsListeners) { try { fn([key]); } catch (e) { log.error("applying settings failed:", e); } }
    }
