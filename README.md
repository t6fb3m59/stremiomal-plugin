<h1><img src="assets/logo/logo.svg" width="48" align="absmiddle" alt=""> StremioMAL</h1>

[![CI](https://github.com/t6fb3m59/stremiomal-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/t6fb3m59/stremiomal-plugin/actions/workflows/ci.yml)
[![License: AGPL v3+](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](LICENSE)

> **Status: in development.** Nothing here is released yet.

Your MyAnimeList inside Stremio. StremioMAL is a [Stremio Enhanced](https://github.com/REVENGE977/stremio-enhanced) plugin that shows your MAL lists in Stremio and keeps them up to date as you watch.

Nothing to host and no middleman server: the plugin talks to MyAnimeList directly, and downloads the public ID mapping data it needs from GitHub. Your sign-in stays on your computer.

## Features

- **Your lists in Stremio:** Watching, Completed, On hold, Dropped and Plan to watch, with genre filters and sorting. Open any entry to play it with your own addons.
- **Progress tracking:** finishing an episode updates its MAL entry. Starting a show from Plan to watch or On hold moves it to Watching, the last episode moves it to Completed, and start and finish dates are filled in.
- **Works with Kitsu and Cinemeta titles:** episodes played from the Kitsu anime addon or from Cinemeta (IMDb seasons) are matched to the right MAL entry and episode. The mapping data is downloaded once when you install the plugin, then checked for changes daily, weekly or monthly (or never), with a button to check now. Unchanged data is never downloaded again.
- **Reliable:** updates are sent when you actually watch, not when a page asks for subtitles. If MAL can't be reached, they're kept and sent later.
- **Settings in Stremio:** a StremioMAL page in Stremio Enhanced's settings.

## Installation

Coming with the first release.

## Credits

Inspired by [mal-stremio-addon](https://github.com/SageTendo/mal-stremio-addon) by SageTendo, whose list rules and ID mapping this plugin builds on. ID mapping data from [Fribb/anime-lists](https://github.com/Fribb/anime-lists) and [TheBeastLT/stremio-kitsu-anime](https://github.com/TheBeastLT/stremio-kitsu-anime). See [NOTICE](NOTICE).

StremioMAL isn't affiliated with or endorsed by MyAnimeList.

## License

[GNU AGPL v3 or later](LICENSE). Parts and data from other projects keep their own licenses; see [NOTICE](NOTICE).
