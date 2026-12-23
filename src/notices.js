    // --- notifications, as Stremio's own toasts (its classes, its place on screen)
    const ICONS = {
        mark: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4.4L6 21z" fill="currentColor" fill-opacity=".25"/><path d="M6 12h12v9l-6-4.4L6 21zM6 8.5h12v2.5H6z" fill="currentColor"/></svg>',
        alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    };
    // the same look when Stremio's classes can't be found
    const FALLBACK_TOAST_CSS = `
.smal-toasts{position:fixed;right:1.5rem;top:5.5rem;z-index:1000;display:flex;flex-direction:column;align-items:flex-end;pointer-events:none}
.smal-toast{align-items:flex-start;backdrop-filter:blur(10px);background-color:var(--modal-background-color,rgba(15,13,32,1));border-radius:var(--border-radius,.75rem);box-shadow:var(--outer-glow,0 0 15px rgba(123,91,245,.37));display:flex;margin-bottom:1rem;padding:1rem;pointer-events:auto;width:25rem;max-width:calc(100vw - 3rem);font-family:inherit}
.smal-toast .smal-icon{width:2rem;height:2rem;flex:none}.smal-toast.success .smal-icon{color:var(--success-color,rgba(34,179,101,1))}.smal-toast.error .smal-icon{color:var(--danger-color,rgba(220,38,38,1))}
.smal-toast .smal-info{flex:1;padding:.2rem 1rem;min-width:0}.smal-toast .smal-title{color:var(--foreground-color-primary,#fff);font-size:1.2rem;margin-bottom:.2rem}
.smal-toast .smal-message{color:var(--foreground-color-primary,#fff);font-size:1.1rem;opacity:.8;overflow-wrap:anywhere}
.smal-toast .smal-action{background-color:var(--surface-background-color,rgba(255,255,255,.05));border-radius:2rem;color:var(--foreground-color-primary,#fff);flex:none;font-size:1rem;font-weight:600;height:2rem;line-height:2rem;margin-right:.5rem;padding:0 1rem;cursor:pointer;border:0;font-family:inherit}
.smal-toast .smal-action:hover{background-color:color-mix(in srgb,var(--foreground-color-primary,#fff) 10%,transparent)}
.smal-toast .smal-close{width:2rem;height:2rem;flex:none;cursor:pointer;color:var(--foreground-color-primary,#fff);opacity:.4;background:none;border:0;padding:0}.smal-toast .smal-close:hover{opacity:1}
`;
    function toastClasses() {
        const names = ["toast-item-container", "success", "error", "icon-container", "icon", "info-container", "title-container", "message-container", "action-button-container", "close-button-container"];
        const found = {};
        // "success", "icon" and the like are common words: only the ones in the toast's own rules
        for (const n of names) found[n] = n === "toast-item-container" ? stremioClass(n) : stremioClass(n, "toast-item-container");
        return found["toast-item-container"] && found["info-container"] && found["title-container"] ? found : null;
    }
    let fallbackBox = null;
    function toastHost() {
        const own = byClass("toasts-container", document.getElementById("app") || document);
        if (own) return { host: own, cls: toastClasses() };
        if (!fallbackBox || !fallbackBox.isConnected) {
            if (!document.getElementById("smal-toast-css")) {
                const st = document.createElement("style");
                st.id = "smal-toast-css"; st.textContent = FALLBACK_TOAST_CSS;
                document.head.appendChild(st);
            }
            fallbackBox = document.createElement("div");
            fallbackBox.className = "smal-toasts";
            document.body.appendChild(fallbackBox);
        }
        return { host: fallbackBox, cls: null };
    }
    function showToast(kind, title, message, action) {
        const { host, cls } = toastHost();
        const c = (name, fallback) => (cls && cls[name]) || fallback;
        // Stremio's own toast classes are only valid inside its own toasts container
        const useStremio = !!cls && !host.classList.contains("smal-toasts");
        if (!useStremio && !document.getElementById("smal-toast-css")) { const st = document.createElement("style"); st.id = "smal-toast-css"; st.textContent = FALLBACK_TOAST_CSS; document.head.appendChild(st); }
        const el = document.createElement("div");
        el.className = useStremio ? [c("toast-item-container"), kind === "error" ? c("error") : c("success")].filter(Boolean).join(" ") : "smal-toast " + (kind === "error" ? "error" : "success");
        el.setAttribute("role", kind === "error" ? "alert" : "status");
        el.dataset.stremiomal = "1";
        const iconWrap = useStremio ? `<div class="${c("icon-container")}"><div class="${c("icon")}" style="width:2rem;height:2rem">${kind === "error" ? ICONS.alert : ICONS.mark}</div></div>` : `<div class="smal-icon">${kind === "error" ? ICONS.alert : ICONS.mark}</div>`;
        el.innerHTML = iconWrap
            + (useStremio ? `<div class="${c("info-container")}"><div class="${c("title-container")}">${esc(title)}</div>${message ? `<div class="${c("message-container")}">${esc(message)}</div>` : ""}</div>`
                : `<div class="smal-info"><div class="smal-title">${esc(title)}</div>${message ? `<div class="smal-message">${esc(message)}</div>` : ""}</div>`)
            + (action ? `<button type="button" class="${useStremio ? c("action-button-container") : "smal-action"}" style="border:0;cursor:pointer;font-family:inherit">${esc(action.label)}</button>` : "")
            + `<button type="button" title="Close" class="${useStremio ? c("close-button-container") : "smal-close"}" style="background:none;border:0;padding:0;cursor:pointer"><div class="${useStremio ? c("icon") : ""}" style="width:2rem;height:2rem;opacity:.4">${ICONS.close}</div></button>`;
        const svgs = el.querySelectorAll("svg");
        svgs.forEach((s) => { s.style.width = "100%"; s.style.height = "100%"; s.style.display = "block"; });
        let timer = null;
        const close = () => { clearTimeout(timer); el.remove(); };
        const arm = () => { clearTimeout(timer); timer = setTimeout(close, action ? 10000 : kind === "error" ? 9000 : 6000); };
        el.addEventListener("mouseenter", () => clearTimeout(timer));
        el.addEventListener("mouseleave", arm);
        const buttons = el.querySelectorAll("button");
        if (action) buttons[0].addEventListener("click", () => { close(); action.run(); });
        buttons[buttons.length - 1].addEventListener("click", close);
        host.appendChild(el);
        while (host.querySelectorAll('[data-stremiomal="1"]').length > 3) host.querySelector('[data-stremiomal="1"]').remove();
        arm();
    }
    // an update or another good thing: only with Notifications on All
    function notice(title, message, action) {
        log.info(title + (message ? ": " + message : ""));
        if (settings.notices === "all") showToast("success", title, message, action);
    }
    // something went wrong: with Notifications on All or Problems only
    function problem(title, message, err, action) {
        log.warn(title + (message ? ": " + message : ""), err || "");
        if (settings.notices !== "off") showToast("error", title, message, action);
    }
    // something the user has to act on, though nothing went wrong: shown unless notifications are off
    function nudge(title, message, action) {
        log.info(title + (message ? ": " + message : ""));
        if (settings.notices !== "off") showToast("success", title, message, action);
    }
