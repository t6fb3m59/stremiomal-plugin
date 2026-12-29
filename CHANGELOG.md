# Changelog

All notable changes to this project are listed here. Versions follow [SemVer](https://semver.org); the release notes on GitHub carry the details.

## 0.3.2 (2026-12-29)

Fixed:

- Picking MyAnimeList in the menu of a poster in Continue watching or the Library closes that menu. Before, it stayed open behind ours, with the poster highlighted.

## 0.3.1 (2026-12-29)

Fixed:

- An account without a profile picture shows MyAnimeList's default one instead of an empty circle.

## 0.3.0 (2026-12-29)

Added:

- Fits small windows: room for the MAL tab in the bottom bar, and the account's buttons under the name.
- Early support for [Stremio Enhanced Android](https://github.com/t6fb3m59/stremio-enhanced-android), which is a pre-release for now. On a phone the MyAnimeList menu is a sheet that covers less than half the screen, an episode's menu sets your progress at once, and removing a title offers Undo.

Fixed:

- A MyAnimeList menu taller than the window scrolls instead of running off it, and it stays in view when the window gets smaller.

## 0.2.1 (2026-12-28)

Fixed:

- Your MAL rows keep their places in Preferences, Content. Turning a Board row off or on, signing in or out of MAL, or an update that adds lists used to move them: Stremio saves that order by each row's number in the list of all catalogs, and the numbers shift. StremioMAL now remembers where each MAL row goes, puts the MAL rows back, and saves the result to your account. Only MAL rows are moved, and your own changes are kept.
- The MyAnimeList addon keeps its place in your addons instead of going to the end each time Stremio starts.
- Changing your lists or the Board rows no longer scrolls the Board back to the top.

## 0.2.0 (2026-12-28)

Added:

- MAL's own lists: Top Airing, Top Upcoming, Top Anime, Top TV Series, Top Movies, Top OVAs, Top Specials, Most Popular and Most Favorited, in MAL's order, and Suggested for you when you're signed in. Each has a Board row toggle; Top Airing and Suggested for you are on by default. Signed out, the MAL tab opens MAL's lists instead of the settings.
- A Format filter (TV, Movie, OVA, ONA, Special, Music) on your lists.

Changed:

- The MAL tab shows only MAL: its catalogs have their own type, so other addons' anime catalogs (Kitsu's) are no longer listed there, and Stremio's type menu is hidden on it.
- Search is now "MAL Search" and leaves out adult titles, as MAL's site does.

Fixed:

- Picking a MAL list in Discover no longer switches to the MAL tab.
- The Board shows list changes right away. Before, it kept the old rows until Stremio restarted.
- A MAL row or the MAL tab no longer shows "Failed to fetch" after Stremio starts or reloads.

## 0.1.0 (2026-12-23)

First release:

- Sign in to MyAnimeList from the plugin's settings: MAL's page opens in your browser, and a one-file page on GitHub Pages hands the result back to Stremio. Nothing to copy or paste.
- Your MAL lists in Stremio as a local MyAnimeList addon: Board rows per list (you pick which), Discover with all five lists, genre filters and sorting, and a MyAnimeList row in Search. Kept off your Stremio account.
- A MAL entry in the side menu, a MyAnimeList button on title pages, and a MyAnimeList menu on posters and episodes (right-click): status, episodes, a 1 to 10 score, remove. Changes show at once and save in the background. On a Cinemeta series, the button follows the picked season when it is exactly one MAL entry.
- Episode tracking at 70%, where Stremio marks an episode watched, with a watched guard (how much actually played), Undo (on the settings page, and in a notification if you turn them all on), and a queue that keeps updates until MAL can be reached.
- ID mapping data from Fribb/anime-lists and TheBeastLT/stremio-kitsu-anime, downloaded at install and checked daily, weekly, monthly or never.
