    // --- list rules: what watching an episode does to a MAL entry (ported from mal-stremio-addon)
    // entry: MAL's my_list_status (null when the title isn't on the list); total: the title's episodes (0 when unknown)
    // Returns the fields to send, or null when nothing changes.
    function watchedPatch(entry, episode, total, { addUnlisted = true, date = today() } = {}) {
        if (!(episode >= 1)) return null;
        const last = total > 0 && episode >= total;
        if (!entry) {
            if (!addUnlisted) return null;
            const patch = { status: last ? "completed" : "watching", num_watched_episodes: last ? total : episode };
            if (episode === 1) patch.start_date = date;
            if (last) patch.finish_date = date;
            return patch;
        }
        const watched = entry.num_episodes_watched || 0;
        // a rewatch of a completed title: progress counts up, the last episode ends the rewatch
        if (entry.status === "completed" && entry.is_rewatching) {
            if (episode <= watched && !last) return null;
            const patch = { num_watched_episodes: last ? total : Math.max(watched, episode) };
            if (last) { patch.is_rewatching = false; patch.num_times_rewatched = (entry.num_times_rewatched || 0) + 1; }
            return patch;
        }
        if (!["watching", "plan_to_watch", "on_hold"].includes(entry.status)) return null;
        let patch = null;
        if (last) patch = { status: "completed", num_watched_episodes: total };
        else if (episode > watched) patch = { status: "watching", num_watched_episodes: episode };
        if (!patch) return null;
        // dates only when empty, never while rewatching
        if (!entry.start_date && episode === 1) patch.start_date = date;
        if (!entry.finish_date && last) patch.finish_date = date;
        return patch;
    }
    // what to send to put an entry back as it was before a change (null: it wasn't on the list, so remove it)
    function restorePatch(before) {
        if (!before) return null;
        const p = { status: before.status, num_watched_episodes: before.num_episodes_watched || 0, score: before.score || 0, is_rewatching: !!before.is_rewatching };
        if (before.num_times_rewatched !== undefined) p.num_times_rewatched = before.num_times_rewatched;
        // MAL can't clear a date, only set one: an undone date that was empty stays (it's reported)
        if (before.start_date) p.start_date = before.start_date;
        if (before.finish_date) p.finish_date = before.finish_date;
        return p;
    }
    function describeEntry(entry, total) {
        if (!entry) return "Not on your list";
        const n = entry.num_episodes_watched || 0;
        const eps = total > 0 ? n + " of " + total : n ? n + " episodes" : "";
        return statusLabel(entry.status) + (eps && entry.status !== "plan_to_watch" ? ", " + eps : "") + (entry.is_rewatching ? ", rewatching" : "");
    }
