    // --- the MyAnimeList addon on Stremio's Addons page: the plugin looks after it, so its card and details offer
    // nothing to change (no Uninstall or Share) and say where it comes from instead
    const ADDONS_PAGE_CSS = `
.smal-managed{display:flex;align-items:center;justify-content:center;gap:.5rem;min-height:3.3rem;color:var(--foreground-color-secondary);font-size:.95rem;white-space:nowrap;cursor:default}
.smal-managed svg{width:1.2rem;height:1.2rem;flex:none;color:var(--foreground-color-secondary)}
`;
    const MANAGED_TEXT = "Installed via plugin";
    const MANAGED_TITLE = "The StremioMAL plugin installs and updates this addon. Change it in the plugin's settings.";
    // ours by its logo: other addons may be called MyAnimeList too
    const isOurs = (img) => img && img.getAttribute("src") === LOGO;
    function hideControl(el) {
        if (!el || el.dataset.smalHidden) return;
        el.dataset.smalHidden = "1";
        el.style.display = "none";
        el.setAttribute("aria-hidden", "true");
        el.tabIndex = -1;
    }
    function managedLabel() {
        const el = document.createElement("div");
        el.className = "smal-managed";
        el.dataset.smalManaged = "1";
        el.title = MANAGED_TITLE;
        el.innerHTML = MARK_ICON + `<span>${MANAGED_TEXT}</span>`;
        return el;
    }
    function renderAddonsPage() {
        if (!/^#\/addons/.test(location.hash)) return;
        ensureStyle("smal-addons-css", ADDONS_PAGE_CSS);
        // the cards
        for (const img of document.querySelectorAll('[class*="addon-container"] img')) {
            if (!isOurs(img)) continue;
            const card = img.closest('[class*="addon-container"]');
            const box = card && card.querySelector('[class*="buttons-container"]');
            if (!box) continue;
            for (const b of box.querySelectorAll('[class*="uninstall-button"], [class*="share-button"], [class*="configure-button"], [class*="install-button"]')) hideControl(b);
            if (!box.querySelector("[data-smal-managed]")) {
                // in the place and size of the Uninstall button the other cards have
                const label = managedLabel();
                const peer = [...document.querySelectorAll('[class*="addon-container"] [class*="uninstall-button"]')].find((b) => !b.dataset.smalHidden && b.offsetHeight);
                if (peer) label.style.minHeight = peer.offsetHeight + "px";
                box.prepend(label);
            }
        }
        // the details
        for (const img of document.querySelectorAll('[class*="addon-details-container"] img')) {
            if (!isOurs(img)) continue;
            const modal = img.closest('[class*="modal-dialog-container"]');
            if (!modal) continue;
            for (const b of modal.querySelectorAll('[class*="uninstall-button"], [class*="install-button"], [class*="configure-button"], [class*="share-button"]')) hideControl(b);
            // with nothing to do here, Cancel only closes
            const cancel = modal.querySelector('[class*="cancel-button"]');
            const cancelLabel = cancel && cancel.querySelector('[class*="label"]');
            if (cancelLabel && cancelLabel.textContent !== "Close") { cancelLabel.textContent = "Close"; cancel.title = "Close"; }
            const details = img.closest('[class*="addon-details-container"]');
            const desc = details && details.querySelector('[class*="section-container"]');
            if (desc && !details.querySelector("[data-smal-managed]")) {
                const row = desc.cloneNode(false);
                const label = managedLabel();
                label.style.cssText = "justify-content:flex-start;min-height:0";
                row.appendChild(label);
                desc.after(row);
            }
        }
    }
    function startAddonsPage() {
        let queued = false;
        // before the next paint, so the buttons never show for a frame
        const schedule = () => { if (!queued && /^#\/addons/.test(location.hash)) { queued = true; queueMicrotask(() => { queued = false; try { renderAddonsPage(); } catch (e) { log.debug("addons page:", e); } }); } };
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
        window.addEventListener("hashchange", schedule);
        schedule();
    }
