<h1><img src="assets/logo/logo.svg" width="48" align="absmiddle" alt=""> StremioMAL</h1>

[![CI](https://github.com/t6fb3m59/stremiomal-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/t6fb3m59/stremiomal-plugin/actions/workflows/ci.yml)
[![License: AGPL v3+](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](LICENSE)

> **Status: in development.** Nothing here is released yet.

Your MyAnimeList inside Stremio. StremioMAL is a [Stremio Enhanced](https://github.com/REVENGE977/stremio-enhanced) plugin that shows your MAL lists in Stremio and keeps them up to date as you watch.

Nothing to host and no middleman server: the plugin talks to MyAnimeList directly, and downloads the public ID mapping data it needs from GitHub. Your sign-in stays on your computer.

## Features

- **Your lists in Stremio:** your MAL lists show up as an addon called MyAnimeList: rows on the Board, a MAL entry in the side menu that opens them in Discover (with genre filters and sorting), and a MyAnimeList row in Search. Pick which lists get a row. Open any entry to play it with your own addons. The addon only exists on this device, next to the plugin: it isn't saved to your Stremio account.
- **Progress tracking:** finishing an episode updates its MAL entry. Starting a show from Plan to watch or On hold moves it to Watching, the last episode moves it to Completed, and start and finish dates are filled in when they're empty. Each update shows a notification with Undo.
- **A watched guard:** an episode only counts when enough of it actually played (60% by default), so skimming or jumping to the end doesn't mark it watched. Skipping an opening still counts, and so does fast playback. Watching in two sittings counts when it's the same file.
- **Your list where you look:** a MyAnimeList button on every anime's page shows where it is on your list and changes it: status, episodes, score. Right-click a poster for the same menu, or an episode to set your progress to it.
- **Works with Kitsu and Cinemeta titles:** episodes played from the Kitsu anime addon or from Cinemeta (IMDb seasons) are matched to the right MAL entry and episode, including series MAL splits into several entries. The mapping data is downloaded once when you install the plugin, then checked for changes daily, weekly or monthly (or never), with a button to check now. Unchanged data is never downloaded again.
- **Reliable:** updates are sent when you actually watch, not when a page asks for subtitles. If MAL can't be reached, they're kept and sent later, even after a restart.
- **Settings in Stremio:** a StremioMAL page in Stremio Enhanced's settings, with your account, the last update (and Undo), and the mapping data.

## Installation

Coming with the first release. Until then, see [Building](#building).

## Using it

1. Open StremioMAL's settings (Settings, Plugins, the gear next to StremioMAL) and press **Sign in**. MyAnimeList asks you to allow StremioMAL; you come back signed in.
   If MyAnimeList's page doesn't load in Stremio's window (some networks are blocked by its protection), StremioMAL notices and opens it in your browser instead. Sign in there, then copy the address of the page MyAnimeList sends you to and paste it in StremioMAL's settings.
2. Watch as usual. Your list follows.
3. Recommended: install the [Anime Kitsu addon](https://anime-kitsu.strem.fun/) (StremioMAL's settings have a button). It gives MAL titles episode lists and lets your stream addons find them.

More in [docs/how-it-works.md](docs/how-it-works.md) and [docs/troubleshooting.md](docs/troubleshooting.md).

## Building

```sh
npm ci
node build.mjs --client-id <your MAL client ID>
```

This writes `dist/StremioMAL.plugin.js`; put it in Stremio Enhanced's plugins folder and enable it. The client ID comes from a MAL API app: create one at [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig) with App Type **other** and App Redirect URL `https://web.stremio.com/`. Without `--client-id`, the plugin asks for one in its settings (Advanced: MAL client ID).

## Credits

Inspired by [mal-stremio-addon](https://github.com/SageTendo/mal-stremio-addon) by SageTendo, whose list rules and ID mapping this plugin builds on. ID mapping data from [Fribb/anime-lists](https://github.com/Fribb/anime-lists) and [TheBeastLT/stremio-kitsu-anime](https://github.com/TheBeastLT/stremio-kitsu-anime). See [NOTICE](NOTICE).

StremioMAL isn't affiliated with or endorsed by MyAnimeList.

## License

[GNU AGPL v3 or later](LICENSE). Parts and data from other projects keep their own licenses; see [NOTICE](NOTICE).
