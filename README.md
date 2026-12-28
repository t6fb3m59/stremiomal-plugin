<h1><img src="assets/logo/logo.svg" width="48" align="absmiddle" alt=""> StremioMAL</h1>

[![CI](https://github.com/t6fb3m59/stremiomal-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/t6fb3m59/stremiomal-plugin/actions/workflows/ci.yml)
[![License: AGPL v3+](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](LICENSE)

> **Early versions (0.x).** StremioMAL works and is tested, but things may still change before 1.0: settings, how the lists show up, and what the plugin does on its own. Each release lists its changes in the [changelog](CHANGELOG.md), and Stremio Enhanced offers updates as they come out. If something breaks or feels off, please [open an issue](https://github.com/t6fb3m59/stremiomal-plugin/issues).

Your MyAnimeList inside Stremio. StremioMAL is a [Stremio Enhanced](https://github.com/REVENGE977/stremio-enhanced) plugin that shows your MyAnimeList (MAL) anime lists in Stremio and updates your progress on MAL as you watch: an anime tracker built into Stremio.

![The MyAnimeList menu on a title page in Stremio: status, episodes and score](docs/screenshot.png)

No middleman server: the plugin talks to MyAnimeList directly, and downloads the public ID mapping data it needs from GitHub. Your sign-in stays on your device. The only other piece is a one-file page on GitHub Pages that hands MyAnimeList's answer back to Stremio when you sign in.

> **Phones, tablets and Android TV:** early support, through [Stremio Enhanced Android](https://github.com/t6fb3m59/stremio-enhanced-android), an unofficial port of Stremio Enhanced. Signing in to MyAnimeList opens a browser, which many TVs don't have.

## Features

- **Your lists in Stremio:** your MAL lists show up as an addon called MyAnimeList: rows on the Board, a MAL tab in the side menu with only MAL in it (all five lists, with genre and format filters and sorting), and a MAL Search row in Search. Pick which lists get a Board row. Open any entry to play it with your own addons. The addon only exists on this device, next to the plugin: it isn't saved to your Stremio account.
- **MAL's own lists:** Top Airing, Top Upcoming, Top Anime, Top TV Series, Top Movies, Top OVAs, Top Specials, Most Popular and Most Favorited, in MAL's order, plus Suggested for you once you're signed in. They're in the MAL tab, and Top Airing and Suggested for you get a Board row by default. Like MAL's site, they leave out adult titles.
- **Progress tracking:** once you're 70% into an episode (where Stremio marks it watched), its MAL entry is updated. Starting a show from Plan to watch or On hold moves it to Watching, the last episode moves it to Completed, and start and finish dates are filled in when they're empty. Undo is on the settings page; turn notifications to All for a pop-up with each update.
- **A watched guard:** an episode only counts when enough of it actually played (60% by default), so skimming or jumping to the end doesn't mark it watched. Skipping an opening still counts, and so does fast playback. Watching in two sittings counts when it's the same file.
- **Your list where you look:** a MyAnimeList button on every anime's page shows where it is on your list and changes it: status, episodes, score. Right-click a poster for the same menu, or an episode to set your progress to it. On a touch screen, hold your finger on it instead.
- **Works with Kitsu and Cinemeta titles:** episodes played from the Kitsu anime addon or from Cinemeta (IMDb seasons) are matched to the right MAL entry and episode, including series MAL splits into several entries. On a Cinemeta series, the MyAnimeList button follows the season you pick when that season is exactly one MAL entry; otherwise it asks which part you mean. The mapping data is downloaded once when you install the plugin, then checked for changes daily, weekly or monthly (or never), with a button to check now. Unchanged data is never downloaded again.
- **Nothing gets lost:** if MAL can't be reached, updates are kept and sent later, even after a restart.
- **Fits small windows:** the MAL tab sits in the bottom bar, and a menu taller than the window scrolls.
- **Settings in Stremio:** a StremioMAL page in Stremio Enhanced's settings, with your account, the last update (and Undo), and the mapping data.

## Installation

1. Install [Stremio Enhanced](https://github.com/REVENGE977/stremio-enhanced/releases/latest).
2. Download `StremioMAL.plugin.js` from the [latest release](https://github.com/t6fb3m59/stremiomal-plugin/releases/latest).
3. In Stremio, open Settings, go to Plugins and press **Open Plugins Folder**. Put the file there.
4. Turn StremioMAL on in the plugin list. If it isn't listed, restart Stremio.

On Android, open Settings, Plugins (under Stremio Enhanced), press **Add from a file** and pick the downloaded file.

Stremio Enhanced offers updates as they come out.

## Using it

1. Open StremioMAL's settings (Settings, Plugins, the gear next to StremioMAL) and press **Sign in**. MyAnimeList's page opens in your browser: sign in there and allow StremioMAL. Your browser then opens Stremio again (it may ask first), and you're signed in.
2. Watch as usual. Your list follows.
3. Recommended: install the [Anime Kitsu addon](https://anime-kitsu.strem.fun/) (StremioMAL's settings have a button). It gives MAL titles episode lists and lets your stream addons find them.

More in [docs/how-it-works.md](docs/how-it-works.md) and [docs/troubleshooting.md](docs/troubleshooting.md).

## Building

```sh
npm ci
node build.mjs --client-id <your MAL client ID>
```

This writes `dist/StremioMAL.plugin.js`; put it in Stremio Enhanced's plugins folder and enable it. The client ID comes from a MAL API app: create one at [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig) with App Type **other** and App Redirect URL `https://t6fb3m59.github.io/stremiomal/`. Without `--client-id`, the plugin asks for one in its settings (Advanced: MAL client ID).

## Credits

Inspired by [mal-stremio-addon](https://github.com/SageTendo/mal-stremio-addon) by SageTendo, whose list rules and ID mapping this plugin builds on. ID mapping data from [Fribb/anime-lists](https://github.com/Fribb/anime-lists) and [TheBeastLT/stremio-kitsu-anime](https://github.com/TheBeastLT/stremio-kitsu-anime). See [NOTICE](NOTICE).

StremioMAL isn't affiliated with or endorsed by MyAnimeList.

## License

[GNU AGPL v3 or later](LICENSE). Parts and data from other projects keep their own licenses; see [NOTICE](NOTICE).
