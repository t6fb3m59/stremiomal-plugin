    // --- MyAnimeList: sign-in (OAuth 2.0 with PKCE) and the API
    const MAL_CLIENT_ID = "__MAL_CLIENT_ID__"; // the build puts StremioMAL's client ID here
    const MAL_API = "https://api.myanimelist.net/v2";
    const MAL_AUTH = "https://myanimelist.net/v1/oauth2/authorize";
    const MAL_TOKEN = "https://myanimelist.net/v1/oauth2/token";
    // a one-file page that hands MAL's answer to Stremio as stremio:///?mal_code=...&mal_state=... (repo t6fb3m59/stremiomal)
    const REDIRECT_URI = "https://t6fb3m59.github.io/stremiomal/";
    const clientId = () => settings.clientId || (/^__/.test(MAL_CLIENT_ID) ? "" : MAL_CLIENT_ID);

    // tokens live in the plugin's storage only: never in Enhanced's settings, logs or debug output
    let auth = load("auth", null); // { access, refresh, expiresAt, user: { name, picture }, clientId }
    const signedIn = () => !!(auth && auth.refresh);
    const authListeners = [];
    function setAuth(next) {
        auth = next;
        if (next) store("auth", next); else forget("auth");
        for (const fn of authListeners) { try { fn(); } catch (e) { log.error(e); } }
    }

    // PKCE: MAL only supports the "plain" method, so the challenge is the verifier itself
    function randomString(length) {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
        return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => chars[b % chars.length]).join("");
    }
    function authorizeUrl(pending) {
        const q = new URLSearchParams({ response_type: "code", client_id: pending.clientId, code_challenge: pending.verifier,
            code_challenge_method: "plain", state: pending.state, redirect_uri: REDIRECT_URI });
        return MAL_AUTH + "?" + q;
    }
    // MAL's page opens in the browser (Stremio Enhanced sends window.open there); MAL then sends the browser to
    // REDIRECT_URI, which opens Stremio again with the code. The click must open it straight away, with no await first.
    const signInListeners = []; // told when a sign-in starts, so the settings page can say what happens next
    function startSignIn() {
        const id = clientId();
        if (!id) { problem("Sign-in isn't set up", "This build of StremioMAL has no MAL client ID. Add your own in the plugin's settings (Advanced: MAL client ID)."); return; }
        // where you were, to come back to: the answer arrives as a link that opens Stremio's home page
        const from = /^#\/?\?/.test(location.hash) ? "#/" : location.hash || "#/";
        const settingsOpen = !!document.getElementById((PLUGIN + ".plugin.js").replace(/[^a-zA-Z0-9]/g, "") + "-settings-modal");
        const pending = { verifier: randomString(96), state: randomString(24), clientId: id, at: Date.now(), from, settingsOpen };
        store("pendingSignIn", pending);
        log.info("signing in to MyAnimeList in the browser");
        window.open(authorizeUrl(pending), "_blank");
        for (const fn of signInListeners) { try { fn(pending); } catch (e) { log.error(e); } }
    }
    async function finishSignIn(params) {
        const pending = load("pendingSignIn", null);
        const code = params.get("code"), state = params.get("state");
        // anything can open a stremio:// link: only an answer to this sign-in may end it
        if (!pending || pending.state !== state) throw new Error("That sign-in was started somewhere else or has expired. Press Sign in again.");
        if (params.get("error")) { forget("pendingSignIn"); throw new Error(params.get("error") === "access_denied" ? "You didn't allow StremioMAL on MyAnimeList." : "MyAnimeList said: " + (params.get("message") || params.get("error"))); }
        if (!code) throw new Error("MyAnimeList didn't send a sign-in code. Press Sign in again.");
        if (Date.now() - pending.at > 30 * 60 * 1000) { forget("pendingSignIn"); throw new Error("That sign-in took too long. Press Sign in again."); }
        const tokens = await tokenRequest({ client_id: pending.clientId, grant_type: "authorization_code", code, code_verifier: pending.verifier, redirect_uri: REDIRECT_URI });
        forget("pendingSignIn");
        setAuth({ access: tokens.access_token, refresh: tokens.refresh_token, expiresAt: Date.now() + tokens.expires_in * 1000, clientId: pending.clientId, user: null });
        await loadUser().catch((e) => log.warn("couldn't read your MAL profile:", e.message || e));
        log.info("signed in to MyAnimeList");
        return auth.user;
    }
    async function tokenRequest(form) {
        let res;
        try { res = await fetch(MAL_TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) }); }
        catch (e) { const err = new Error("MyAnimeList can't be reached"); err.retry = true; throw err; }
        let body = null;
        try { body = await res.json(); } catch (e) { /* not JSON */ }
        if (!res.ok || !body || !body.access_token) {
            const err = new Error((body && (body.message || body.hint || body.error)) || "MyAnimeList answered " + res.status);
            err.status = res.status; err.final = res.status === 400 || res.status === 401;
            err.retry = res.status === 429 || res.status >= 500;
            throw err;
        }
        return body;
    }
    let refreshing = null;
    function refreshTokens() {
        if (!refreshing) refreshing = (async () => {
            try {
                const t = await tokenRequest({ client_id: auth.clientId || clientId(), grant_type: "refresh_token", refresh_token: auth.refresh });
                setAuth(Object.assign({}, auth, { access: t.access_token, refresh: t.refresh_token || auth.refresh, expiresAt: Date.now() + t.expires_in * 1000 }));
                log.info("MAL session renewed");
            } catch (e) {
                if (e.final) {
                    setAuth(null);
                    e.signedOut = true;
                    problem("Sign in to MyAnimeList again", "MyAnimeList ended StremioMAL's session. Your updates are kept and sent once you're back.", null, { label: "Sign in", run: () => startSignIn() });
                }
                throw e;
            }
        })().finally(() => { refreshing = null; });
        return refreshing;
    }
    function signOut() {
        setAuth(null);
        log.info("signed out of MyAnimeList");
    }

    // an API call: signed in when possible, else with the client ID (public data only). Throws with .retry for passing trouble
    async function mal(method, path, { query, form, needsUser = false } = {}) {
        if (needsUser && !signedIn()) { const e = new Error("not signed in"); e.signedOut = true; throw e; }
        if (signedIn() && auth.expiresAt - Date.now() < 5 * 60 * 1000) await refreshTokens();
        const url = MAL_API + path + (query ? "?" + new URLSearchParams(query) : "");
        const send = () => {
            const headers = signedIn() ? { Authorization: "Bearer " + auth.access } : { "X-MAL-CLIENT-ID": clientId() };
            const init = { method, headers };
            if (form) { headers["Content-Type"] = "application/x-www-form-urlencoded"; init.body = new URLSearchParams(form); }
            return fetch(url, init);
        };
        let res;
        try { res = await send(); } catch (e) { const err = new Error("MyAnimeList can't be reached"); err.retry = true; throw err; }
        if (res.status === 401 && signedIn()) {
            await refreshTokens();
            res = await send();
        }
        if (res.status === 404) return null;
        if (!res.ok) {
            let detail = "";
            try { const b = await res.json(); detail = b.message || b.error || ""; } catch (e) { /* not JSON */ }
            const err = new Error("MyAnimeList answered " + res.status + (detail ? ": " + detail : ""));
            err.status = res.status; err.retry = res.status === 429 || res.status >= 500;
            throw err;
        }
        const text = await res.text();
        return text ? JSON.parse(text) : {};
    }
    async function loadUser() {
        const me = await mal("GET", "/users/@me", { query: { fields: "picture" }, needsUser: true });
        if (me && auth) setAuth(Object.assign({}, auth, { user: { name: me.name, picture: me.picture || null } }));
    }

    // the page MAL sent the browser to opened stremio:///?mal_code=..., which Stremio routes to #/?mal_code=...:
    // finish signing in, and clean the address
    let finishing = false;
    async function handleSignInReturn() {
        const m = /^#\/?\?(.*)$/.exec(location.hash);
        if (!m) return;
        const q = new URLSearchParams(m[1]);
        if (!q.get("mal_state") || !(q.get("mal_code") || q.get("mal_error"))) return;
        // back where the sign-in started, if this answer is for it
        const pending = load("pendingSignIn", null);
        const mine = pending && pending.state === q.get("mal_state");
        const from = mine && typeof pending.from === "string" && /^#\//.test(pending.from) && !/[?&]mal_/.test(pending.from) ? pending.from : "#/";
        if (from === "#/") history.replaceState(null, "", location.pathname + location.search + "#/");
        else location.replace(location.pathname + location.search + from);
        if (mine && pending.settingsOpen) openPluginSettings();
        if (finishing) return;
        finishing = true;
        const params = new URLSearchParams();
        for (const k of ["code", "state", "error", "message"]) if (q.get("mal_" + k)) params.set(k, q.get("mal_" + k));
        try {
            const user = await finishSignIn(params);
            // you just came back from the browser: say so unless notices are off
            nudge("Signed in to MyAnimeList", user ? "As " + user.name + "." : "");
        } catch (e) {
            problem("Couldn't sign in to MyAnimeList", e.message || String(e), null, { label: "Try again", run: () => startSignIn() });
        } finally { finishing = false; }
    }
