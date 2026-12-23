    // --- the plugin's settings page: the account box in place of the "MyAnimeList account" field
    const PAGE_CSS = `
.smal{--smal-fg:var(--foreground-color-primary,#fff);display:flex;flex-direction:column;gap:8px;margin:4px 0 20px;color:var(--smal-fg)}
.smal-box{border-radius:14px;background:color-mix(in srgb,var(--smal-fg) 5%,transparent);padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.smal-line{display:flex;align-items:center;gap:12px;min-width:0}
.smal-grow{flex:1;min-width:0}
.smal-strong{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.smal-sub{font-size:.85em;color:color-mix(in srgb,var(--smal-fg) 55%,transparent);line-height:1.4;margin-top:2px}
.smal-sub.err{color:var(--danger-color,#ff8a8a)}
.smal-pic{flex:none;width:40px;height:40px;border-radius:50%;object-fit:cover;background:color-mix(in srgb,var(--smal-fg) 10%,transparent)}
.smal-btn{all:unset;box-sizing:border-box;flex:none;cursor:pointer;height:32px;padding:0 14px;border-radius:16px;background:color-mix(in srgb,var(--smal-fg) 8%,transparent);font-size:.9em;display:inline-flex;align-items:center;white-space:nowrap}
.smal-btn:hover{background:color-mix(in srgb,var(--smal-fg) 15%,transparent)}
.smal-btn.primary{background:var(--primary-accent-color,rgb(123,91,245))}
.smal-btn.primary:hover{filter:brightness(1.12)}
.smal-btn[disabled]{opacity:.5;cursor:default;pointer-events:none}
.smal-btn:focus-visible,.smal input:focus-visible{outline:2px solid var(--primary-accent-color,rgb(123,91,245));outline-offset:2px}
.smal input{box-sizing:border-box;flex:1;min-width:0;height:36px;margin:0;border-radius:18px;border:1px solid transparent;background:color-mix(in srgb,var(--smal-fg) 8%,transparent);color:inherit;padding:0 14px;font-size:.95em;outline:none}
.smal input:focus{border-color:var(--primary-accent-color,rgb(123,91,245))}
.smal input::placeholder{color:color-mix(in srgb,var(--smal-fg) 45%,transparent)}
.smal-title{font-size:.8em;letter-spacing:.04em;text-transform:uppercase;color:color-mix(in srgb,var(--smal-fg) 55%,transparent)}
.smal a{color:var(--primary-accent-color,rgb(150,125,255))}
`;
    let pasteOpen = false, pasteError = "", busyWith = "";
    signInListeners.push(() => { pasteOpen = true; pasteError = ""; renderPage(); });

    function pageRoot() { return document.querySelector("[data-smal-page]"); }

    function accountHtml() {
        if (signedIn()) {
            const u = auth.user || {};
            return `<div class="smal-line">
  ${u.picture ? `<img class="smal-pic" src="${esc(u.picture)}" alt="">` : `<div class="smal-pic"></div>`}
  <div class="smal-grow"><div class="smal-strong">${esc(u.name || "Signed in")}</div><div class="smal-sub">Signed in to MyAnimeList</div></div>
  ${u.name ? `<button class="smal-btn" data-act="profile">Profile</button>` : ""}
  <button class="smal-btn" data-act="signout">Sign out</button>
</div>`;
        }
        const browser = settings.signInMode === "browser";
        return `<div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">Not signed in</div><div class="smal-sub">Sign in so StremioMAL can keep your list up to date and show it in Stremio.</div></div>
  <button class="smal-btn primary" data-act="signin">Sign in</button>
</div>
${pasteOpen || browser ? `<div class="smal-sub">${browser || pasteOpen ? "Sign in in the browser that opened. MyAnimeList then sends you to a web.stremio.com address: copy it from the address bar and paste it here." : ""}</div>
<div class="smal-line"><input data-field="paste" placeholder="https://web.stremio.com/?code=..." spellcheck="false" autocomplete="off"><button class="smal-btn" data-act="paste">Finish</button></div>
${pasteError ? `<div class="smal-sub err">${esc(pasteError)}</div>` : ""}` : `<div class="smal-sub">MyAnimeList's page doesn't open here? <a href="#" data-act="browser">Sign in with your browser instead</a>.</div>`}`;
    }
    function changeHtml() {
        const c = lastChange;
        if (!c) return "";
        const what = c.undone ? "Undone" : c.after ? describeEntry(c.after, 0) : "Removed from your list";
        return `<div class="smal-box"><div class="smal-title">Last update</div><div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">${esc(c.title)}</div><div class="smal-sub">${esc((c.label ? c.label + ". " : "") + what + ", " + ago(c.at))}</div></div>
  ${c.undone ? "" : `<button class="smal-btn" data-act="undo" ${busyWith === "undo" ? "disabled" : ""}>Undo</button>`}
</div></div>`;
    }
    function queueHtml() {
        if (!queue.length) return "";
        const n = queue.length;
        return `<div class="smal-box"><div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">${n} ${n === 1 ? "update" : "updates"} waiting</div><div class="smal-sub">${signedIn() ? "Sent as soon as MyAnimeList can be reached." : "Sent once you sign in."}</div></div>
  ${signedIn() ? `<button class="smal-btn" data-act="send">Send now</button>` : ""}
</div></div>`;
    }
    function mappingHtml() {
        const s = mappingState();
        const f = s.sources.fribb, b = s.sources.beast;
        const checked = Math.max((f && f.checkedAt) || 0, (b && b.checkedAt) || 0);
        const changed = Math.max((f && f.changedAt) || 0, (b && b.changedAt) || 0);
        const sub = !s.ready ? "Not downloaded yet: titles can't be matched to MAL until it is."
            : `${M.malInfo.size.toLocaleString()} anime. Checked ${checked ? ago(checked) : "never"}, last changed ${changed ? ago(changed) : "never"}.`;
        return `<div class="smal-box"><div class="smal-title">ID mapping data</div><div class="smal-line">
  <div class="smal-grow"><div class="smal-sub" style="margin:0">${esc(sub)}</div></div>
  <button class="smal-btn" data-act="mapping" ${busyWith === "mapping" ? "disabled" : ""}>${busyWith === "mapping" ? "Checking" : "Check now"}</button>
</div></div>`;
    }
    function kitsuHtml() {
        if (kitsuInstalled || !settings.listsInStremio) return "";
        return `<div class="smal-box"><div class="smal-line">
  <div class="smal-grow"><div class="smal-strong">Anime Kitsu addon</div><div class="smal-sub">Recommended: it gives MAL titles their episode lists and lets your stream addons find them. Without it, StremioMAL shows a basic page for titles that have no IMDb match.</div></div>
  <button class="smal-btn" data-act="kitsu">Install</button>
</div></div>`;
    }
    function renderPage() {
        const root = pageRoot();
        if (!root) return;
        // keep a half-typed address
        const typed = root.querySelector('[data-field="paste"]');
        const keep = typed ? typed.value : "";
        root.innerHTML = `<div class="smal-box">${accountHtml()}</div>${changeHtml()}${queueHtml()}${mappingHtml()}${kitsuHtml()}`;
        const again = root.querySelector('[data-field="paste"]');
        if (again && keep) again.value = keep;
    }

    async function onPageClick(e) {
        const el = e.target.closest("[data-act]");
        if (!el) return;
        e.preventDefault();
        const act = el.dataset.act;
        if (act === "signin") startSignIn();
        else if (act === "browser") startSignIn("browser");
        else if (act === "signout") { signOut(); pasteOpen = false; renderPage(); }
        else if (act === "profile") window.open("https://myanimelist.net/profile/" + encodeURIComponent(auth.user.name));
        else if (act === "paste") {
            const input = pageRoot().querySelector('[data-field="paste"]');
            await finishPaste(input ? input.value : "");
        } else if (act === "undo") {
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
            location.hash = "#/addons?addon=" + encodeURIComponent(KITSU_ADDON_URL);
        }
    }
    async function finishPaste(text) {
        if (!String(text).trim()) return;
        try {
            const user = await finishPastedSignIn(text);
            pasteOpen = false; pasteError = "";
            notice("Signed in to MyAnimeList", user ? "As " + user.name + "." : "");
        } catch (err) {
            pasteError = err.message || String(err);
            pasteOpen = true;
        }
        renderPage();
    }
    // the plain field, when the box couldn't be shown: a pasted address there signs in too
    function accountTyped(value) {
        const v = String(value || "").trim();
        if (!v) return;
        if (seAPI) seAPI.saveSetting("account", "").catch(() => {});
        if (/[?&]code=/.test(v)) finishPaste(v);
        else if (/^sign ?in$/i.test(v)) startSignIn();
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
        root.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.field === "paste") { e.preventDefault(); finishPaste(e.target.value); } });
        // keep Stremio's shortcuts out of the paste box
        ["keydown", "keyup", "keypress"].forEach((ev) => root.addEventListener(ev, (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) e.stopPropagation(); }));
        row.after(wrap);
        row.style.display = "none";
        renderPage();
    }
    // the Addons page's Configure, a notice's button: Stremio's settings, then the plugin's own page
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
