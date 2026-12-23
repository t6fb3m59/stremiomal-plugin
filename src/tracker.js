    // --- tracking: an episode counts once you're far enough in AND enough of it actually played (the watched guard)
    // Played parts are kept as merged ranges (seconds), so rewatching a part doesn't count twice and a jump to the end
    // doesn't count at all. Kept across sittings for the same file (same length within 1 s), for 7 days.
    const COVERAGE_DAYS = 7;
    const COVERAGE_MAX = 300;

    function addRange(ranges, a, b) {
        if (!(b > a)) return ranges;
        const out = [];
        let s = a, e = b, placed = false;
        for (const [x, y] of ranges) {
            if (y < s - 0.5) out.push([x, y]);
            else if (x > e + 0.5) { if (!placed) { out.push([s, e]); placed = true; } out.push([x, y]); }
            else { s = Math.min(s, x); e = Math.max(e, y); }
        }
        if (!placed) out.push([s, e]);
        return out;
    }
    const covered = (ranges) => ranges.reduce((n, [a, b]) => n + (b - a), 0);
    // the part of the video that must have played, and how far in you must be (fractions)
    const guardShare = () => (Number(settings.guard) || 0) / 100;
    const markShare = () => (settings.markAt === "end" ? 0.97 : (Number(settings.markAt) || 80) / 100);
    function shouldCount(ranges, time, duration) {
        if (!(duration > 0)) return false;
        return time >= duration * markShare() && covered(ranges) >= duration * guardShare();
    }

    // coverage kept between sittings: { videoId: { file, duration, ranges, at } }
    function savedCoverage() {
        const all = load("coverage", {});
        const cutoff = Date.now() - COVERAGE_DAYS * DAY;
        const kept = Object.entries(all).filter(([, v]) => v && v.at > cutoff).sort((a, b) => b[1].at - a[1].at).slice(0, COVERAGE_MAX);
        return Object.fromEntries(kept);
    }
    function saveCoverage(w) {
        const all = savedCoverage();
        if (w.counted || !w.ranges.length || !(w.duration > 0)) delete all[w.videoId];
        else all[w.videoId] = { file: w.file, duration: w.duration, ranges: w.ranges, at: Date.now() };
        store("coverage", all);
    }
    function priorCoverage(videoId, file, duration) {
        const p = savedCoverage()[videoId];
        if (!p || !file || p.file !== file || Math.abs(p.duration - duration) > 1) return [];
        return p.ranges;
    }

    let watch = null; // { videoId, file, videos, title, duration, ranges, last, counted, merged, savedAt }
    const warnedUnmatched = new Set();
    let warnedSignedOut = false;

    function endWatch() {
        if (watch) saveCoverage(watch);
        watch = null;
    }
    // a position report: { time, duration, playing, rate }. A step forward while playing is watched, a jump is a seek.
    // Fast playback counts. Reports come from the player's own events when it has them, so a slow timer
    // (a hidden window) can't make a jump look like playback.
    function feed(now, source) {
        if (!watch || !now) return;
        if (!(watch.duration > 0) && now.duration > 0) watch.duration = now.duration;
        if (!watch.merged && watch.duration > 0) {
            watch.merged = true;
            for (const [a, b] of priorCoverage(watch.videoId, watch.file, watch.duration)) watch.ranges = addRange(watch.ranges, a, b);
            if (watch.ranges.length) log.info("carrying on from an earlier sitting:", Math.round(covered(watch.ranges)), "s already played");
        }
        const at = performance.now();
        if (watch.last && now.playing && watch.last.playing) {
            const elapsed = (at - watch.last.at) / 1000, step = now.time - watch.last.time;
            const ok = step > 0 && step <= elapsed * Math.max(1, now.rate || 1) + 1.5;
            if (ok) watch.ranges = addRange(watch.ranges, watch.last.time, now.time);
            // the last few decisions, for StremioMALDebug()
            if (Math.abs(step) > 2 || !ok) watch.trace = [...(watch.trace || []).slice(-9), { source, from: +watch.last.time.toFixed(1), to: +now.time.toFixed(1), elapsed: +elapsed.toFixed(1), rate: now.rate, kept: ok }];
        }
        watch.last = { time: now.time, at, playing: now.playing };
        if (Date.now() - watch.savedAt > 10000) { watch.savedAt = Date.now(); saveCoverage(watch); }
        if (!watch.counted && shouldCount(watch.ranges, now.time, watch.duration)) countWatched(watch);
    }
    const seeked = () => { if (watch) watch.last = null; };

    // the built-in mpv's events, through Stremio Enhanced's player API
    let playerEvents = false, mpvPaused = false, lastEventAt = -Infinity;
    function listenToPlayer() {
        const api = typeof StremioEnhancedAPI !== "undefined" && StremioEnhancedAPI && StremioEnhancedAPI.player;
        if (!api || typeof api.on !== "function") return;
        try {
            api.on("timeupdate", (e) => {
                if (!isPlayer() || !e) return;
                lastEventAt = performance.now();
                const m = mpv();
                feed({ time: Number(e.time), duration: Number(e.duration), playing: !mpvPaused, rate: m ? m.speed : 1 }, "mpv");
            });
            api.on("seeked", seeked);
            api.on("pause", () => { mpvPaused = true; if (watch && watch.last) watch.last.playing = false; });
            api.on("play", () => { mpvPaused = false; });
            playerEvents = true;
        } catch (e) { log.debug("no player events:", e); }
    }
    // the HTML player (no mpv): its own events
    const videosSeen = new WeakSet();
    function listenToVideo(v) {
        if (videosSeen.has(v)) return;
        videosSeen.add(v);
        const report = () => feed({ time: v.currentTime, duration: v.duration, playing: !v.paused && !v.seeking, rate: v.playbackRate || 1 }, "video");
        v.addEventListener("timeupdate", report);
        v.addEventListener("seeking", seeked);
    }

    // once a second: what plays (the video's ID needs the core), and positions when there are no events to go by
    async function trackTick() {
        const now = playerNow();
        if (!now) { if (watch && !isPlayer()) endWatch(); return; }
        const playing = await playingNow();
        if (!playing) return;
        if (!watch || watch.videoId !== playing.videoId || watch.file !== playing.file) {
            endWatch();
            watch = { videoId: playing.videoId, file: playing.file, videos: playing.videos, title: playing.title, duration: 0, ranges: [], last: null, counted: false, merged: false, savedAt: Date.now() };
            log.debug("watching", playing.videoId);
        }
        const video = [...document.querySelectorAll("video")].find((v) => v.id !== "stremio-shell-bridge-video" && v.duration > 0);
        if (video) { listenToVideo(video); return; }
        // mpv's events keep coming while it plays: the timer only fills in when they don't
        if (playerEvents && performance.now() - lastEventAt < 3000) return;
        feed(now, "timer");
    }

    function countWatched(w) {
        w.counted = true;
        saveCoverage(w);
        if (!M.ready) { problem("Couldn't track this episode", "The ID mapping data isn't downloaded yet."); return; }
        const r = resolveVideo(w.videoId, w.videos);
        if (!r) {
            const kind = (parseVideoId(w.videoId) || {}).kind;
            // a Kitsu or MAL ID is anime for sure; Cinemeta IDs are mostly not anime, so those stay quiet
            if ((kind === "kitsu" || kind === "mal") && !warnedUnmatched.has(w.videoId)) {
                warnedUnmatched.add(w.videoId);
                problem("Couldn't match this episode to MyAnimeList", (w.title || w.videoId) + " isn't in the ID mapping data yet.");
            }
            log.info("not an anime StremioMAL knows:", w.videoId);
            return;
        }
        log.info("watched:", w.videoId, "is MAL", r.malId, "episode", r.episode, "(" + Math.round(covered(w.ranges) / w.duration * 100) + "% played)");
        if (!signedIn() && !warnedSignedOut) {
            warnedSignedOut = true;
            problem("Sign in to MyAnimeList", "StremioMAL keeps what you watch and sends it once you're signed in.", null, { label: "Sign in", run: () => startSignIn() });
        }
        enqueueWatched(r.malId, r.episode);
    }
    function startTracker() {
        listenToPlayer();
        setInterval(() => { trackTick().catch((e) => log.debug("tracking:", e)); }, 1000);
        window.addEventListener("beforeunload", () => endWatch());
        authListeners.push(() => { if (signedIn()) drainQueue(); });
    }
