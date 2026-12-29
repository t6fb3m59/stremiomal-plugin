    // --- the plugin's settings page: the account box in place of the "MyAnimeList account" field
    const PAGE_CSS = `
.smal{--smal-fg:var(--foreground-color-primary,#fff);display:flex;flex-direction:column;gap:8px;margin:4px 0 20px;color:var(--smal-fg)}
.smal-box{border-radius:14px;background:var(--surface-background-color);padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.smal-line{display:flex;align-items:center;gap:12px;min-width:0}
.smal-grow{flex:1;min-width:0}
.smal-strong{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.smal-sub{font-size:.85em;color:color-mix(in srgb,var(--smal-fg) 55%,transparent);line-height:1.4;margin-top:2px}
.smal-sub.err{color:var(--danger-color,#ff8a8a)}
.smal-pic{flex:none;width:40px;height:40px;border-radius:50%;object-fit:cover;background:color-mix(in srgb,var(--smal-fg) 10%,transparent)}
.smal-btn{border:0;font:inherit;font-size:.95em;flex:none;cursor:pointer;white-space:nowrap}
/* Stremio's own button colours: Enhanced's buttons hover in --accent-color, which themes leave purple */
.smal .smal-btn{background:var(--surface-background-color);color:var(--foreground-color-primary)}
.smal .smal-btn:hover{background:color-mix(in srgb,var(--foreground-color-primary) 10%,transparent)}
.smal .smal-btn.primary{background:var(--action-background-color);color:var(--action-foreground-color)}
.smal .smal-btn.primary:hover{background:color-mix(in srgb,var(--action-background-color) 90%,#ffffff)}
.smal-btn[disabled]{opacity:.5;cursor:default;pointer-events:none}
.smal-btn:focus-visible{outline:var(--focus-outline-size,2px) solid var(--foreground-color-primary);outline-offset:2px}
.smal-title{font-size:.8em;letter-spacing:.04em;text-transform:uppercase;color:color-mix(in srgb,var(--smal-fg) 55%,transparent)}
/* phones: the buttons go under the name instead of squeezing it away */
@media (max-width:640px){.smal-account{flex-wrap:wrap}.smal-account .smal-grow{flex-basis:calc(100% - 52px)}.smal-account .smal-btn{flex:1}}
.smal a{color:inherit;text-decoration:underline;text-underline-offset:2px}
`;
    let waiting = false, busyWith = "";
    signInListeners.push(() => { waiting = true; renderPage(); });

    function pageRoot() { return document.querySelector("[data-smal-page]"); }

    // what MAL shows for an account without a picture; its API just leaves it out
    const NO_PICTURE = "https://cdn.myanimelist.net/images/kaomoji_mal_white.png";
    function accountHtml() {
        if (signedIn()) {
            const u = auth.user || {};
            return `<div class="smal-line smal-account">
  <img class="smal-pic" src="${esc(u.picture || NO_PICTURE)}" alt="">
  <div class="smal-grow"><div class="smal-strong">${esc(u.name || "Signed in")}</div><div class="smal-sub">Signed in to MyAnimeList</div></div>
  ${u.name ? `<button class="enhanced-button smal-btn" data-act="profile">Profile</button>` : ""}
  <button class="enhanced-button smal-btn" data-act="signout">Sign out</button>
</div>`;
        }
        const sub = waiting ? "Finish in the browser that opened. Once you allow StremioMAL there, Stremio opens again and you're signed in."
            : "Sign in so StremioMAL can keep your list up to date and show it in Stremio. MyAnimeList's page opens in your browser.";
        return `<div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">Not signed in</div><div class="smal-sub">${sub}</div></div>
  <button class="enhanced-button smal-btn primary" data-act="signin">${waiting ? "Open it again" : "Sign in"}</button>
</div>`;
    }
    function changeHtml() {
        const c = lastChange;
        if (!c) return "";
        const what = c.undone ? "Undone" : c.after ? describeEntry(c.after, 0) : "Removed from your list";
        return `<div class="smal-box"><div class="smal-title">Last update</div><div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">${esc(c.title)}</div><div class="smal-sub">${esc((c.label ? c.label + ". " : "") + what + ", " + ago(c.at))}</div></div>
  ${c.undone || !signedIn() ? "" : `<button class="enhanced-button smal-btn" data-act="undo" ${busyWith === "undo" ? "disabled" : ""}>Undo</button>`}
</div></div>`;
    }
    function queueHtml() {
        if (!queue.length) return "";
        const n = queue.length;
        return `<div class="smal-box"><div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">${n} ${n === 1 ? "update" : "updates"} waiting</div><div class="smal-sub">${signedIn() ? "Sent as soon as MyAnimeList can be reached." : "Sent once you sign in."}</div></div>
  ${signedIn() ? `<button class="enhanced-button smal-btn" data-act="send">Send now</button>` : ""}
</div></div>`;
    }
    function mappingHtml() {
        const s = mappingState();
        const f = s.sources.fribb, b = s.sources.beast;
        const checked = Math.max((f && f.checkedAt) || 0, (b && b.checkedAt) || 0);
        const changed = Math.max((f && f.changedAt) || 0, (b && b.changedAt) || 0);
        const sub = !s.ready ? "Not downloaded yet: titles can't be matched to MAL until it is."
            : `${M.malCount.toLocaleString()} anime. Checked ${checked ? ago(checked) : "never"}, last changed ${changed ? ago(changed) : "never"}.`;
        return `<div class="smal-box"><div class="smal-title">ID mapping data</div><div class="smal-line">
  <div class="smal-grow"><div class="smal-sub" style="margin:0">${esc(sub)}</div></div>
  <button class="enhanced-button smal-btn" data-act="mapping" ${busyWith === "mapping" ? "disabled" : ""}>${busyWith === "mapping" ? "Checking..." : "Check now"}</button>
</div></div>`;
    }
    function kitsuHtml() {
        if (kitsuInstalled || !settings.listsInStremio) return "";
        return `<div class="smal-box"><div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">Anime Kitsu addon</div><div class="smal-sub">Recommended: it gives MAL titles their episode lists and lets your stream addons find them. Without it, StremioMAL shows a basic page for titles that have no IMDb match.</div></div>
  <button class="enhanced-button smal-btn" data-act="kitsu">Install</button>
</div></div>`;
    }
    function renderPage() {
        const root = pageRoot();
        if (!root) return;
        if (signedIn()) waiting = false;
        root.innerHTML = `<div class="smal-box">${accountHtml()}</div>${changeHtml()}${queueHtml()}${mappingHtml()}${kitsuHtml()}`;
    }

    async function onPageClick(e) {
        const el = e.target.closest("[data-act]");
        if (!el) return;
        e.preventDefault();
        const act = el.dataset.act;
        if (act === "signin") startSignIn();
        else if (act === "signout") { signOut(); renderPage(); }
        else if (act === "profile") window.open("https://myanimelist.net/profile/" + encodeURIComponent(auth.user.name));
        else if (act === "undo") {
            busyWith = "undo"; renderPage();
            try { await undoLastChange(); } catch (err) { problem("Couldn't undo", err.message || String(err), err); }
            busyWith = ""; renderPage();
        } else if (act === "send") {
            for (const q of queue) q.next = 0;
            drainQueue().finally(renderPage);
        } else if (act === "mapping") {
            busyWith = "mapping"; renderPage();
            try {
                const r = await refreshMapping(true);
                if (r.failed) problem("Couldn't check the ID mapping data", r.failed);
                else notice("ID mapping data checked", r.changed ? "Updated to the latest." : "Already up to date.");
            } catch (err) { problem("Couldn't download the ID mapping data", err.message || String(err), err); }
            busyWith = ""; renderPage();
        } else if (act === "kitsu") {
            // the settings dialog would stay on top of the Addons page
            closePluginSettings();
            location.hash = "#/addons?addon=" + encodeURIComponent(KITSU_ADDON_URL);
        }
    }
    // the plain field, when the box couldn't be shown: "sign in" there starts signing in
    function accountTyped(value) {
        const v = String(value || "").trim();
        if (!v) return;
        if (seAPI) seAPI.saveSetting("account", "").catch(() => {});
        if (/^sign ?in$/i.test(v)) startSignIn();
    }

    function enhanceSettingsPage() {
        const field = document.querySelector('input.plugin-setting-input[data-key="account"]');
        if (!field || field.dataset.smal) return;
        const page = field.closest('[id$="-settings-modal"]');
        if (!page || !page.querySelector('[data-key="listsInStremio"]')) return;
        const row = field.closest(".enhanced-option");
        if (!row) return;
        field.dataset.smal = "1";
        ensureStyle("smal-page-css", PAGE_CSS);
        const wrap = document.createElement("div");
        wrap.className = "enhanced-option";
        wrap.style.cssText = "display:block;margin-bottom:20px";
        wrap.innerHTML = `<div class="enhanced-option-label" style="font-size:1.1em;line-height:1.4;margin-bottom:8px">MyAnimeList</div><div class="smal" data-smal-page></div>`;
        const root = wrap.querySelector("[data-smal-page]");
        root.addEventListener("click", onPageClick);
        row.after(wrap);
        row.style.display = "none";
        renderPage();
    }
    function closePluginSettings() {
        const modal = document.querySelector('[id$="-settings-modal"]');
        if (!modal) return;
        const close = [...modal.querySelectorAll("button, [role=button], [class*=close]")].find((x) => /close/i.test(x.className + " " + x.textContent + " " + (x.getAttribute("aria-label") || "")));
        if (close) close.click(); else modal.remove();
    }
    // opens Stremio's settings, then the plugin's own page
    async function openPluginSettings() {
        if (!/^#\/settings/.test(location.hash)) location.hash = "#/settings";
        const find = () => document.getElementById(PLUGIN + ".plugin.js-settings");
        // Enhanced builds its part of the Settings page on hashchange; when Stremio hadn't drawn the page yet
        // that build fails and Enhanced won't try again for 3 s: ask again after that
        let button = await nextNode(find, document.body, 3500);
        for (let i = 0; !button && i < 3; i++) {
            if (!/^#\/settings/.test(location.hash)) return;
            window.dispatchEvent(new HashChangeEvent("hashchange"));
            button = await nextNode(find, document.body, 3500);
        }
        if (button) button.click();
        else log.warn("couldn't find StremioMAL's settings button on the Settings page");
    }
    function startSettingsPage() {
        new MutationObserver(enhanceSettingsPage).observe(document.body, { childList: true, subtree: true });
        enhanceSettingsPage();
        const rerender = () => {
            const root = pageRoot();
            if (root && !root.contains(document.activeElement)) renderPage();
        };
        authListeners.push(rerender);
        changeListeners.push(rerender);
        mappingListeners.push(rerender);
        onSettings(rerender);
        // the "ago" times and the waiting updates
        setInterval(rerender, 30e3);
    }
