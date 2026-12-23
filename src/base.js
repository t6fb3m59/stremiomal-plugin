    // --- base
    // Stremio Enhanced also loads plugins on other pages its window may visit: only run in Stremio
    if (location.origin !== "https://web.stremio.com") return;

    if (window.__stremiomal) return; // loaded twice
    window.__stremiomal = true;

    // StremioMAL's mark, in the text colour. No clipPath: its id would clash when Stremio keeps several copies.
    const MARK_ICON = '<svg viewBox="8 8 48 48" aria-hidden="true"><path d="M19 15a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v38l-13-9.5l-13 9.5z" fill="currentColor" fill-opacity=".3"/><path d="M19 20.55h26v5.65H19zM19 28.8h26v5.65H19zM19 37.05h26V53l-13-9.5L19 53z" fill="currentColor"/></svg>';

    const PLUGIN = "StremioMAL";
    const VERSION = "0.0.0"; // the build puts the release's version here

    // console output: errors always, the rest by the Console log setting
    const LOG_LEVELS = { warn: 1, info: 2, debug: 3 };
    let logLevel = LOG_LEVELS.warn;
    const log = {
        error: (...a) => console.error("[" + PLUGIN + "]", ...a),
        warn: (...a) => { if (logLevel >= 1) console.warn("[" + PLUGIN + "]", ...a); },
        info: (...a) => { if (logLevel >= 2) console.info("[" + PLUGIN + "]", ...a); },
        debug: (...a) => { if (logLevel >= 3) console.debug("[" + PLUGIN + "]", ...a); },
    };

    // the plugin's own storage, in Stremio Enhanced's profile (never Enhanced's settings file, which is plain text)
    const STORE_PREFIX = "stremiomal:";
    function load(key, fallback) {
        try {
            const v = localStorage.getItem(STORE_PREFIX + key);
            return v === null ? fallback : JSON.parse(v);
        } catch (e) { return fallback; }
    }
    function store(key, value) {
        try { localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value)); } catch (e) { log.warn("couldn't save " + key + ":", e); }
    }
    function forget(key) { localStorage.removeItem(STORE_PREFIX + key); }

    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const today = () => {
        const d = new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    };
    // FNV-1a: a short key that can't be turned back into what it was made from (stream links can hold debrid keys)
    function fingerprint(str) {
        let h = 0x811c9dc5;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        return h.toString(36);
    }
    function ago(ms) {
        const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
        if (s < 60) return "just now";
        const m = Math.round(s / 60);
        if (m < 60) return m + (m === 1 ? " minute ago" : " minutes ago");
        const h = Math.round(m / 60);
        if (h < 24) return h + (h === 1 ? " hour ago" : " hours ago");
        const d = Math.round(h / 24);
        return d + (d === 1 ? " day ago" : " days ago");
    }

    // Stremio's core, as window.core (window.services.core.transport in some builds)
    function stremioCore() {
        const c = window.core && typeof window.core.getState === "function" ? window.core
            : window.services && window.services.core && window.services.core.transport;
        return c && typeof c.getState === "function" ? c : null;
    }
    async function coreState(name) {
        try { const c = stremioCore(); return c ? await c.getState(name) : null; } catch (e) { return null; }
    }
    function coreDispatch(action, field) {
        const c = stremioCore();
        if (!c) return false;
        try { c.dispatch(action, field); return true; } catch (e) { log.warn("a Stremio action failed:", e); return false; }
    }

    // Stremio's styles have hashed class names (toast-item-container-nG0uk): found by their readable start
    const classCache = new Map();
    // within: another readable name the rule must also mention (the same name is used by several components)
    function stremioClass(name, within) {
        const key = within ? within + " " + name : name;
        if (classCache.has(key)) return classCache.get(key);
        const re = new RegExp("\\.(" + name.replace(/[-]/g, "\\-") + "-[A-Za-z0-9_]{5})(?![\\w-])");
        const context = within && new RegExp("\\." + within.replace(/[-]/g, "\\-") + "-[A-Za-z0-9_]{5}(?![\\w-])");
        let found = null;
        for (const sheet of document.styleSheets) {
            let rules;
            try { rules = sheet.cssRules; } catch (e) { continue; }
            for (const rule of rules) {
                const m = rule.selectorText && re.exec(rule.selectorText);
                if (m && (!context || context.test(rule.selectorText))) { found = m[1]; break; }
            }
            if (found) break;
        }
        if (found) classCache.set(key, found);
        return found;
    }
    // an element whose class starts with the readable name
    const byClass = (name, root = document) => root.querySelector('[class^="' + name + '-"], [class*=" ' + name + '-"]');

    const routeParts = () => location.hash.split("?")[0].replace(/^#\/?/, "").split("/").map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
