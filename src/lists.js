    // --- your MAL lists, entries and updates
    const BASE_FIELDS = "id,title,main_picture,alternative_titles,media_type,num_episodes,start_date,start_season,mean,genres,status,synopsis";
    const ANIME_FIELDS = BASE_FIELDS + ",my_list_status{num_times_rewatched}";
    const LIST_TTL = 2 * 60 * 1000;
    const lists = new Map(); // status -> { at, items: [{ node, list_status }] }
    const listListeners = [];

    async function fetchList(status) {
        const items = [];
        for (let offset = 0; offset < 20000; offset += 1000) {
            const page = await mal("GET", "/users/@me/animelist", { needsUser: true,
                query: { status, limit: 1000, offset, nsfw: "true", sort: "list_updated_at", fields: "list_status{num_times_rewatched}," + BASE_FIELDS } });
            const data = (page && page.data) || [];
            items.push(...data);
            if (data.length < 1000) break;
        }
        return items;
    }
    async function getList(status, fresh = false) {
        const c = lists.get(status);
        if (c && !fresh && Date.now() - c.at < LIST_TTL) return c.items;
        if (c && c.loading) return c.loading;
        const loading = fetchList(status).then((items) => { lists.set(status, { at: Date.now(), items }); return items; },
            (e) => { lists.delete(status); throw e; });
        lists.set(status, Object.assign({}, c, { loading }));
        return loading;
    }
    function listsChanged() {
        lists.clear();
        // they carry your status and score too
        malPages.clear();
        for (const fn of listListeners) { try { fn(); } catch (e) { log.error(e); } }
    }

    // MAL's own lists, a page at a time, in MAL's order. Adult titles are left out, as on MAL's site
    const MAL_LIST_TTL = 3 * 60 * 60 * 1000, MAL_PAGE = 100;
    const malPages = new Map(); // "key:offset" -> { at, items } or { loading }
    async function fetchMalList(list, offset) {
        const fields = signedIn() ? BASE_FIELDS + ",my_list_status" : BASE_FIELDS;
        const r = list.user
            ? await mal("GET", "/anime/suggestions", { needsUser: true, query: { limit: MAL_PAGE, offset, fields } })
            : await mal("GET", "/anime/ranking", { query: { ranking_type: list.key, limit: MAL_PAGE, offset, fields } });
        return (r && r.data) || [];
    }
    async function getMalList(list, offset) {
        const k = list.key + ":" + offset;
        const c = malPages.get(k);
        if (c && c.items && Date.now() - c.at < MAL_LIST_TTL) return c.items;
        if (c && c.loading) return c.loading;
        const loading = fetchMalList(list, offset).then((items) => { malPages.set(k, { at: Date.now(), items }); return items; },
            (e) => { malPages.delete(k); throw e; });
        malPages.set(k, { loading });
        return loading;
    }

    // one title, with your list status, fresh from MAL
    async function getAnime(malId) {
        return mal("GET", "/anime/" + malId, { query: { fields: ANIME_FIELDS } });
    }
    const animeCache = new Map();
    async function getAnimeCached(malId) {
        const c = animeCache.get(malId);
        if (c && Date.now() - c.at < LIST_TTL) return c.anime;
        const anime = await getAnime(malId);
        animeCache.set(malId, { at: Date.now(), anime });
        return anime;
    }
    const animeCachedAt = (malId) => (animeCache.get(malId) || { at: 0 }).at;
    async function refreshAnime(malId) {
        const anime = await getAnime(malId);
        animeCache.set(malId, { at: Date.now(), anime });
        return anime;
    }

    // a change to an entry: sent now, kept for Undo
    let lastChange = load("lastChange", null); // { malId, title, before, after, label, at }
    const changeListeners = [];
    async function updateEntry(anime, patch, label) {
        const before = anime.my_list_status || null;
        // MAL answers with the entry as it now is
        const sent = await mal("PATCH", "/anime/" + anime.id + "/my_list_status", { form: patch, needsUser: true });
        const after = sent && sent.status ? sent : await getAnime(anime.id).then((a) => a && a.my_list_status, () => null);
        lastChange = { malId: anime.id, title: anime.title, before, after, label, at: Date.now() };
        store("lastChange", lastChange);
        if (after) animeCache.set(anime.id, { at: Date.now(), anime: { ...anime, my_list_status: after } });
        else animeCache.delete(anime.id);
        listsChanged();
        for (const fn of changeListeners) { try { fn(lastChange); } catch (e) { log.error(e); } }
        return lastChange;
    }
    async function removeEntry(anime, label) {
        const before = anime.my_list_status || null;
        await mal("DELETE", "/anime/" + anime.id + "/my_list_status", { needsUser: true });
        lastChange = { malId: anime.id, title: anime.title, before, after: null, label, at: Date.now() };
        store("lastChange", lastChange);
        animeCache.delete(anime.id);
        listsChanged();
        for (const fn of changeListeners) { try { fn(lastChange); } catch (e) { log.error(e); } }
        return lastChange;
    }
    // puts the entry back as it was before the last change
    async function undoLastChange() {
        const c = lastChange;
        if (!c || c.undone) return;
        const p = restorePatch(c.before);
        if (p) await mal("PATCH", "/anime/" + c.malId + "/my_list_status", { form: p, needsUser: true });
        else await mal("DELETE", "/anime/" + c.malId + "/my_list_status", { needsUser: true });
        c.undone = true;
        store("lastChange", c);
        animeCache.delete(c.malId);
        listsChanged();
        const datesLeft = c.before && c.after && ((!c.before.start_date && c.after.start_date) || (!c.before.finish_date && c.after.finish_date));
        // Undo is asked for, so no notice, except to say what it can't take back
        if (datesLeft) notice("Undone on MyAnimeList", c.title + ": MAL keeps the dates it was given; clear them on MAL if needed.");
        for (const fn of changeListeners) { try { fn(c); } catch (e) { log.error(e); } }
    }

    // watched episodes go through a queue in storage: nothing is lost when MAL is down or Stremio closes
    let queue = load("queue", []); // [{ malId, episode, at, tries, next }]
    let draining = false;
    function enqueueWatched(malId, episode) {
        const same = queue.find((q) => q.malId === malId);
        if (same) { same.episode = Math.max(same.episode, episode); same.next = 0; }
        else queue.push({ malId, episode, at: Date.now(), tries: 0, next: 0 });
        store("queue", queue);
        drainQueue();
    }
    const BACKOFF = [30e3, 120e3, 600e3, 1800e3, 3600e3];
    async function drainQueue() {
        if (draining) return;
        draining = true;
        try {
            for (const item of [...queue]) {
                if (item.next > Date.now()) continue;
                if (!signedIn()) break;
                try {
                    await applyWatched(item);
                    queue = queue.filter((q) => q !== item);
                } catch (e) {
                    // signed out: kept as is until you sign in again
                    if (e.signedOut) break;
                    if (!e.retry) {
                        queue = queue.filter((q) => q !== item);
                        problem("Couldn't update MyAnimeList", e.message || String(e), e);
                    } else {
                        item.tries++;
                        item.next = Date.now() + BACKOFF[Math.min(item.tries - 1, BACKOFF.length - 1)];
                        if (item.tries === 1) problem("MyAnimeList can't be reached", "Your update is saved and will be sent when it can.", e);
                    }
                }
                store("queue", queue);
            }
        } finally { draining = false; }
    }
    setInterval(drainQueue, 30e3);
    window.addEventListener("online", () => { for (const q of queue) q.next = 0; drainQueue(); });

    async function applyWatched(item) {
        const anime = await getAnime(item.malId);
        if (!anime) throw new Error("MAL has no entry " + item.malId);
        const total = anime.num_episodes || 0;
        const patch = watchedPatch(anime.my_list_status || null, item.episode, total, { addUnlisted: settings.addUnlisted });
        if (!patch) { log.info("nothing to change on MAL for", anime.title, "episode", item.episode); return; }
        const label = total === 1 && anime.media_type === "movie" ? "Watched" : "Episode " + item.episode + (total ? " of " + total : "");
        const change = await updateEntry(anime, patch, label);
        log.info("MAL updated:", anime.title, JSON.stringify(patch));
        const guess = Object.assign({}, anime.my_list_status, patch.status ? { status: patch.status } : {}, { num_episodes_watched: patch.num_watched_episodes });
        notice("MyAnimeList updated", anime.title + ": " + describeEntry(change.after || guess, total),
            { label: "Undo", run: () => undoLastChange().catch((e) => problem("Couldn't undo", e.message || String(e), e)) });
    }
