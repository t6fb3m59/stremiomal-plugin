    // --- start
    // StremioMALDebug() in the developer tools console: what the plugin sees, never tokens or codes
    window.StremioMALDebug = () => ({
        version: VERSION,
        signedIn: signedIn(), profileLoaded: !!(auth && auth.user), clientId: clientId() ? (settings.clientId ? "own" : "built in") : "missing",
        settings: Object.assign({}, settings),
        mapping: Object.assign(mappingState(), { anime: M.malCount, kitsuLinks: M.kitsuToMal.size, imdbLinks: M.malToImdb.size }),
        addon: { ready: addonReady, kitsuInstalled, worker: !!coreWorker },
        queue: queue.map((q) => ({ malId: q.malId, episode: q.episode, tries: q.tries, next: q.next ? new Date(q.next).toISOString() : null })),
        lastChange: lastChange && { malId: lastChange.malId, title: lastChange.title, label: lastChange.label, undone: !!lastChange.undone, at: new Date(lastChange.at).toISOString() },
        watching: watch && { videoId: watch.videoId, duration: watch.duration, covered: Math.round(covered(watch.ranges)), counted: watch.counted, playerEvents, trace: watch.trace || [] },
    });

    async function start() {
        await initSettings();
        handleSignInReturn();
        window.addEventListener("hashchange", handleSignInReturn);
        await loadMapping().catch((e) => log.warn("couldn't read the stored mapping data:", e));
        scheduleMapping();
        startSettingsPage();
        startTracker();
        startContextMenus();
        startDetail();
        await startAddon();
        startAddonsPage();
        startNav();
        drainQueue();
        if (signedIn() && !(auth.user && auth.user.name)) loadUser().catch(() => {});
        log.info("StremioMAL " + VERSION + " loaded");
    }
    start().catch((e) => log.error("StremioMAL couldn't start:", e));
