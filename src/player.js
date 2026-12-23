    // --- the player, read only: where it is, how long the video is, and whether it plays
    // (from StremioSync: the built-in player is a <video>; the built-in mpv reports over Stremio Enhanced's shell channel)
    const isPlayer = () => /^#\/player\//.test(location.hash);

    // built-in mpv, as Stremio Enhanced's shell channel reports it
    class MpvState {
        constructor(ipc) {
            this.pos = 0; this.at = 0; this.paused = true; this.speed = 1; this.duration = 0; this.active = false;
            ipc.addEventListener("message", (evt) => this.onMessage(evt && evt.data));
        }
        onMessage(raw) {
            let msg = raw;
            if (typeof raw === "string") { try { msg = JSON.parse(raw); } catch (e) { return; } }
            if (!msg || !Array.isArray(msg.args) || msg.args[0] !== "mpv-prop-change" || !msg.args[1]) return;
            const { name, data } = msg.args[1];
            const now = performance.now();
            if (name === "time-pos") { const t = Number(data); if (Number.isFinite(t)) { this.pos = t; this.at = now; this.active = true; } }
            else if (name === "pause") { this.pos = this.currentTime; this.at = now; this.paused = !!data; }
            else if (name === "speed") { const s = Number(data); if (s > 0) { this.pos = this.currentTime; this.at = now; this.speed = s; } }
            else if (name === "duration") { const d = Number(data); if (Number.isFinite(d)) this.duration = d; }
            else if (name === "path") { this.pos = 0; this.at = now; this.duration = 0; this.active = !!data; }
        }
        get currentTime() {
            if (this.paused || !this.at) return this.pos;
            return this.pos + Math.min(2, (performance.now() - this.at) / 1000) * this.speed;
        }
    }
    let mpvState = null;
    function mpv() {
        if (!mpvState && window.ipc && typeof window.ipc.addEventListener === "function") mpvState = new MpvState(window.ipc);
        return mpvState;
    }
    if (window.ipc) mpv();

    // { time, duration, playing, rate } in seconds, or null when nothing plays here
    function playerNow() {
        if (!isPlayer()) return null;
        for (const v of document.querySelectorAll("video")) {
            if (v.id === "stremio-shell-bridge-video") continue;
            if (!(v.duration > 0)) return null;
            return { time: v.currentTime, duration: v.duration, playing: !v.paused && !v.seeking && v.readyState >= 3, rate: v.playbackRate || 1 };
        }
        const bridge = document.getElementById("stremio-shell-bridge-video");
        if (bridge && bridge.duration > 0) return { time: bridge.currentTime, duration: bridge.duration, playing: !bridge.paused && !bridge.seeking, rate: bridge.playbackRate || 1 };
        const m = mpv();
        if (m && m.active && m.duration > 0) return { time: m.currentTime, duration: m.duration, playing: !m.paused, rate: m.speed };
        return null;
    }

    // what Stremio plays: the video's ID, the series' videos, and a key for the file (a hash: stream links can hold debrid keys)
    async function playingNow() {
        if (!isPlayer()) return null;
        const p = await coreState("player");
        const sel = p && p.selected;
        const videoId = sel && sel.streamRequest && sel.streamRequest.path && sel.streamRequest.path.id;
        if (!videoId) return null;
        const s = sel.stream || {};
        const file = s.infoHash ? "bt:" + s.infoHash + ":" + (s.fileIdx === undefined || s.fileIdx === null ? "" : s.fileIdx)
            : s.url ? "url:" + fingerprint(s.url) : s.ytId ? "yt:" + s.ytId : "";
        const metaItem = p.metaItem && p.metaItem.content;
        return { videoId, file, videos: metaItem && Array.isArray(metaItem.videos) ? metaItem.videos : null, title: p.title || "" };
    }
