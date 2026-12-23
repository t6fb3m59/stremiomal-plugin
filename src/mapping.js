    // --- ID mapping: Stremio's IDs (kitsu:, tt, tvdb:, tmdb:) to MAL entries and episodes
    // Public data downloaded at runtime (never built into the plugin): once at install, then on the user's schedule
    const MAPPING_SOURCES = {
        fribb: "https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-mini.json",
        beast: "https://raw.githubusercontent.com/TheBeastLT/stremio-kitsu-anime/master/static/data/imdb_mapping.json",
    };
    const REFRESH_DAYS = { daily: 1, weekly: 7, monthly: 30 };
    const DAY = 24 * 3600 * 1000;

    // IndexedDB: the data is too big for localStorage
    let dbPromise = null;
    function db() {
        if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
            const req = indexedDB.open("stremiomal", 1);
            req.onupgradeneeded = () => req.result.createObjectStore("kv");
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        return dbPromise;
    }
    async function dbGet(key) {
        const d = await db();
        return new Promise((resolve, reject) => {
            const r = d.transaction("kv").objectStore("kv").get(key);
            r.onsuccess = () => resolve(r.result);
            r.onerror = () => reject(r.error);
        });
    }
    async function dbPut(key, value) {
        const d = await db();
        return new Promise((resolve, reject) => {
            const t = d.transaction("kv", "readwrite");
            t.objectStore("kv").put(value, key);
            t.oncomplete = () => resolve();
            t.onerror = () => reject(t.error);
        });
    }

    const toInt = (v) => { const n = parseInt(v, 10); return Number.isSafeInteger(n) && n > 0 ? n : null; };
    const imdbNum = (v) => { if (Array.isArray(v)) v = v[0]; return typeof v === "string" && /^tt\d+$/.test(v) ? toInt(v.slice(2)) : null; };

    // only the fields the plugin uses: rows of [mal, kitsu, imdb, season, tvdb, tmdb]
    function trimFribb(list) {
        if (!Array.isArray(list)) throw new Error("not a list");
        const rows = [];
        for (const e of list) {
            const mal = toInt(e && e.mal_id);
            if (!mal) continue;
            const season = e.season && (Number.isInteger(e.season.tvdb) ? e.season.tvdb : Number.isInteger(e.season.tmdb) ? e.season.tmdb : null);
            const tm = e.themoviedb_id || {};
            const tmdb = toInt(Array.isArray(tm.tv) ? tm.tv[0] : tm.tv) || toInt(Array.isArray(tm.movie) ? tm.movie[0] : tm.movie);
            rows.push([mal, toInt(e.kitsu_id), imdbNum(e.imdb_id), season || 1, toInt(e.tvdb_id), tmdb]);
        }
        if (rows.length < 1000) throw new Error("only " + rows.length + " entries");
        return rows;
    }
    // rows of [kitsu, imdb, fromSeason, fromEpisode, nonImdbEpisodes, tvdb, tmdb]
    function trimBeast(list) {
        if (!Array.isArray(list)) throw new Error("not a list");
        const rows = [];
        for (const e of list) {
            const kitsu = toInt(e && e.kitsu_id);
            if (!kitsu) continue;
            const non = Array.isArray(e.nonImdbEpisodes) ? e.nonImdbEpisodes.filter(Number.isInteger) : [];
            rows.push([kitsu, imdbNum(e.imdb_id), Number.isInteger(e.fromSeason) ? e.fromSeason : 1, Number.isInteger(e.fromEpisode) ? e.fromEpisode : 1,
                non, toInt(e.tvdb_id || e.tvdbId), toInt(e.tmdb_id || e.tmdbId)]);
        }
        if (rows.length < 100) throw new Error("only " + rows.length + " entries");
        return rows;
    }
    const TRIM = { fribb: trimFribb, beast: trimBeast };

    // lookups built from the stored rows
    const M = { ready: false, kitsuToMal: new Map(), malToKitsu: new Map(), malToImdb: new Map(), malInfo: new Map(), byExternal: { imdb: new Map(), tvdb: new Map(), tmdb: new Map() } };
    function buildIndex(fribb, beast) {
        const idx = { kitsuToMal: new Map(), malToKitsu: new Map(), malToImdb: new Map(), malInfo: new Map(), byExternal: { imdb: new Map(), tvdb: new Map(), tmdb: new Map() } };
        const add = (type, id, entry) => {
            if (!id) return;
            const k = String(id);
            if (!idx.byExternal[type].has(k)) idx.byExternal[type].set(k, []);
            idx.byExternal[type].get(k).push(entry);
        };
        // TheBeastLT's rows know where a Kitsu entry starts within an IMDb series: they come first
        const fromKitsu = new Map();
        for (const [mal, kitsu, imdb, season, tvdb, tmdb] of fribb || []) {
            if (kitsu) { idx.kitsuToMal.set(kitsu, mal); idx.malToKitsu.set(mal, kitsu); }
            if (imdb) idx.malToImdb.set(mal, imdb);
            idx.malInfo.set(mal, { season, imdb, tvdb, tmdb });
        }
        for (const [kitsu, imdb, fromSeason, fromEpisode, non, tvdb, tmdb] of beast || []) {
            const mal = idx.kitsuToMal.get(kitsu) || null;
            const entry = { mal, kitsu, fromSeason, fromEpisode, non: new Set(non), source: "kitsu" };
            fromKitsu.set(kitsu, true);
            add("imdb", imdb && "tt" + String(imdb).padStart(7, "0"), entry);
            add("tvdb", tvdb, entry);
            add("tmdb", tmdb, entry);
        }
        for (const [mal, kitsu, imdb, season, tvdb, tmdb] of fribb || []) {
            if (kitsu && fromKitsu.has(kitsu)) continue;
            const entry = { mal, kitsu, fromSeason: season, fromEpisode: 1, non: new Set(), source: "mal" };
            add("imdb", imdb && "tt" + String(imdb).padStart(7, "0"), entry);
            add("tvdb", tvdb, entry);
            add("tmdb", tmdb, entry);
        }
        return idx;
    }

    const mappingState = () => ({ ready: M.ready, sources: Object.fromEntries(Object.keys(MAPPING_SOURCES).map((k) => [k, M.meta && M.meta[k] ? { checkedAt: M.meta[k].checkedAt, changedAt: M.meta[k].changedAt, rows: M.meta[k].rows } : null])) });
    const mappingListeners = [];

    async function loadMapping() {
        const stored = {};
        for (const k of Object.keys(MAPPING_SOURCES)) stored[k] = await dbGet("map:" + k).catch(() => null);
        apply(stored);
        return stored;
    }
    function apply(stored) {
        if (!stored.fribb || !stored.fribb.rows) return;
        Object.assign(M, buildIndex(stored.fribb.rows, stored.beast && stored.beast.rows), { ready: true });
        M.meta = Object.fromEntries(Object.entries(stored).map(([k, v]) => [k, v && { checkedAt: v.checkedAt, changedAt: v.changedAt, rows: v.rows ? v.rows.length : 0 }]));
        log.info("mapping data ready:", M.kitsuToMal.size, "Kitsu and", M.malToImdb.size, "IMDb links");
        for (const fn of mappingListeners) { try { fn(); } catch (e) { log.error(e); } }
    }

    async function sha256(text) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    // one source: nothing is downloaded when it hasn't changed (ETag), and nothing is reprocessed when its bytes are the same (SHA-256)
    async function checkSource(key, old) {
        const headers = {};
        if (old && old.etag && old.rows) headers["If-None-Match"] = old.etag;
        const res = await fetch(MAPPING_SOURCES[key], { headers, cache: "no-store" });
        const now = Date.now();
        if (res.status === 304) return Object.assign({}, old, { checkedAt: now });
        if (!res.ok) throw new Error(key + ": HTTP " + res.status);
        const text = await res.text();
        const hash = await sha256(text);
        const etag = res.headers.get("etag") || null;
        if (old && old.rows && old.sha256 === hash) return Object.assign({}, old, { etag, checkedAt: now });
        const rows = TRIM[key](JSON.parse(text));
        return { rows, etag, sha256: hash, checkedAt: now, changedAt: now };
    }
    let checking = null;
    // force: Check now, and the first download at install
    function refreshMapping(force = false) {
        if (checking) return checking;
        checking = (async () => {
            const stored = {};
            for (const k of Object.keys(MAPPING_SOURCES)) stored[k] = await dbGet("map:" + k).catch(() => null);
            const days = REFRESH_DAYS[settings.mappingRefresh];
            let changed = false, failed = null;
            for (const k of Object.keys(MAPPING_SOURCES)) {
                const old = stored[k];
                const due = !old || !old.rows || force || (days && Date.now() - (old.checkedAt || 0) >= days * DAY);
                if (!due) continue;
                try {
                    const next = await checkSource(k, old);
                    if (next.changedAt !== (old && old.changedAt)) changed = true;
                    stored[k] = next;
                    await dbPut("map:" + k, next);
                    log.info("mapping data", k, next.changedAt === (old && old.changedAt) ? "unchanged" : "updated");
                } catch (e) {
                    failed = e;
                    log.warn("couldn't update the mapping data (" + k + "), keeping what's stored:", e.message || e);
                }
            }
            if (changed || !M.ready) apply(stored);
            else M.meta = Object.fromEntries(Object.entries(stored).map(([k, v]) => [k, v && { checkedAt: v.checkedAt, changedAt: v.changedAt, rows: v.rows ? v.rows.length : 0 }]));
            for (const fn of mappingListeners) { try { fn(); } catch (e) { log.error(e); } }
            if (failed && !M.ready) throw failed;
            return { changed, failed: failed ? String(failed.message || failed) : null };
        })().finally(() => { checking = null; });
        return checking;
    }
    // checked at startup and hourly while Stremio stays open: never more than the schedule allows
    function scheduleMapping() {
        refreshMapping(false).catch((e) => problem("Couldn't download the ID mapping data", "StremioMAL can't match titles to MAL until it can. It tries again later.", e));
        setInterval(() => { if (REFRESH_DAYS[settings.mappingRefresh]) refreshMapping(false).catch(() => {}); }, 3600 * 1000);
    }

    // --- resolving what Stremio plays to a MAL entry and episode
    function parseVideoId(id) {
        const p = String(id || "").split(":");
        const num = (x) => (x !== undefined && /^\d+$/.test(x) ? Number(x) : null);
        if (p[0] === "mal" || p[0] === "kitsu") return { kind: p[0], id: num(p[1]), season: null, episode: p.length >= 4 ? num(p[3]) : num(p[2]) };
        if (/^tt\d+$/.test(p[0])) return { kind: "imdb", id: p[0], season: num(p[1]), episode: num(p[2]) };
        if ((p[0] === "tvdb" || p[0] === "tmdb") && p[1]) return { kind: p[0], id: p[1], season: num(p[2]), episode: num(p[3]) };
        return null;
    }
    // among entries sharing one series ID (split by season or cour), the one starting last at or before the episode
    function selectEntry(entries, season, episode) {
        let best = null;
        for (const e of entries) {
            const before = e.fromSeason < season || (e.fromSeason === season && e.fromEpisode <= episode);
            if (!before) continue;
            if (!best || e.fromSeason > best.fromSeason || (e.fromSeason === best.fromSeason && e.fromEpisode > best.fromEpisode)) best = e;
        }
        return best;
    }
    function nextSeasonBoundary(siblings, current) {
        let next = null;
        for (const e of siblings) if (e.fromSeason > current.fromSeason && (next === null || e.fromSeason < next)) next = e.fromSeason;
        return next;
    }
    // episodes per season within one entry's range, from the series' videos (Stremio already has them)
    function perSeasonCounts(videos, fromSeason, fromEpisode, nextFromSeason) {
        const counts = [];
        for (const v of videos || []) {
            const season = v.season, episode = Number.isInteger(v.episode) ? v.episode : v.number;
            if (!Number.isInteger(season) || !Number.isInteger(episode)) continue;
            if (season < fromSeason || (season === fromSeason && episode < fromEpisode)) continue;
            if (nextFromSeason !== null && season >= nextFromSeason) continue;
            const i = season - fromSeason;
            while (counts.length <= i) counts.push(0);
            counts[i]++;
        }
        return counts;
    }
    function invertSkip(adjusted, non) {
        let abs = adjusted;
        for (let guard = 0; guard < 1000; guard++) {
            let skipped = 0;
            for (const ep of non) if (ep <= abs) skipped++;
            const next = adjusted + skipped;
            if (next === abs) return next;
            abs = next;
        }
        return abs;
    }
    function unplaceEpisode(entry, counts, season, episode) {
        if (!counts.length) return null;
        const i = season - entry.fromSeason;
        if (i < 0 || i >= counts.length) return null;
        let before = 0;
        for (let s = 0; s < i; s++) before += counts[s];
        const adjusted = episode - entry.fromEpisode + 1 + before;
        return adjusted < 1 ? null : invertSkip(adjusted, entry.non);
    }
    // { malId, episode } for a video ID, or null when it isn't a known anime. videos: the series' videos, when known
    function resolveVideo(videoId, videos) {
        const v = parseVideoId(videoId);
        if (!v || !v.id) return null;
        if (v.kind === "mal") return { malId: v.id, episode: v.episode || 1 };
        if (v.kind === "kitsu") {
            const mal = M.kitsuToMal.get(v.id);
            return mal ? { malId: mal, episode: v.episode || 1 } : null;
        }
        const siblings = M.byExternal[v.kind] && M.byExternal[v.kind].get(String(v.id));
        if (!siblings || !siblings.length) return null;
        // movies have no season or episode
        const season = v.season === null ? 1 : v.season, episode = v.episode === null ? 1 : v.episode;
        const entry = selectEntry(siblings, season, episode);
        if (!entry) return null;
        const mal = entry.mal || (entry.kitsu && M.kitsuToMal.get(entry.kitsu));
        if (!mal) return null;
        // without the series' videos: within the entry's first season it's counted from where the entry starts;
        // later seasons can't be placed without their lengths, so their own numbering is the best guess
        let abs = season === entry.fromSeason ? episode - entry.fromEpisode + 1 : episode;
        if (entry.non && entry.non.size) abs = invertSkip(abs, entry.non);
        if (v.kind === "imdb" && videos) {
            const counts = perSeasonCounts(videos, entry.fromSeason, entry.fromEpisode, nextSeasonBoundary(siblings, entry));
            const refined = unplaceEpisode(entry, counts, season, episode);
            if (refined !== null) abs = refined;
        }
        return { malId: mal, episode: abs };
    }
    // the MAL entries a whole title (no episode) may be: one for most, one per season or cour for split series
    function resolveTitle(id) {
        const v = parseVideoId(id);
        if (!v || !v.id) return [];
        if (v.kind === "mal") return [{ malId: v.id, season: null }];
        if (v.kind === "kitsu") { const m = M.kitsuToMal.get(v.id); return m ? [{ malId: m, season: null }] : []; }
        const siblings = (M.byExternal[v.kind] && M.byExternal[v.kind].get(String(v.id))) || [];
        const seen = new Set(), out = [];
        for (const e of [...siblings].sort((a, b) => a.fromSeason - b.fromSeason || a.fromEpisode - b.fromEpisode)) {
            const mal = e.mal || (e.kitsu && M.kitsuToMal.get(e.kitsu));
            if (mal && !seen.has(mal)) { seen.add(mal); out.push({ malId: mal, season: e.fromSeason, fromEpisode: e.fromEpisode }); }
        }
        return out;
    }
