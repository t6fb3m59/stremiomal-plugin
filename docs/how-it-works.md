# How StremioMAL works

StremioMAL is one plugin file that runs inside Stremio Enhanced's window. It talks to two places: MyAnimeList's API, and GitHub for the public ID mapping data. There's no StremioMAL server.

## Signing in

StremioMAL signs in with MAL's own sign-in page (OAuth 2.0 with PKCE). MAL sends back a one-time code that the plugin trades for tokens. The tokens stay in the plugin's storage on your computer. They're never in Stremio Enhanced's settings file, the console log or the debug output. Signing out forgets them.

MAL's page opens in your browser, where you may already be signed in to MAL. When you allow StremioMAL, MAL sends the browser to the sign-in page, `https://t6fb3m59.github.io/stremiomal/` ([its repo](https://github.com/t6fb3m59/stremiomal)). That page is one HTML file with a few lines of script: it opens `stremio:///?mal_code=...`, which Stremio Enhanced routes to the plugin, and takes the code out of the browser's history. The code works once, for a few minutes, and only together with a value from the sign-in request that the plugin keeps, and the plugin trades it within seconds. MAL only supports PKCE's plain method, so that value is also in MAL's page address in your browser's history.

## Your lists in Stremio

Rows, Discover and Search in Stremio come from addons, so StremioMAL adds one: **MyAnimeList**. It isn't hosted anywhere. Stremio asks for its catalogs as usual, and the plugin answers from inside Stremio with your lists, fresh from MAL.

- It's kept on this device only. StremioMAL keeps it out of what Stremio saves to your account, so your other devices never get an addon they can't use.
- If you're signed in to a Stremio account, it starts after your other addons. If you reorder your addons (with an addon manager), it stays where you put it: StremioMAL notes which addon is before it and puts it back after that one each time Stremio loads your addons.
- Where you put its rows in Preferences, Content ("Organize content") is kept too. Stremio saves that order by each row's number in the list of all catalogs, so when a row comes or goes (a Board row turned on or off, signing in or out of MAL, an update with new lists) its saved places land on the wrong rows. StremioMAL remembers which row is above each MAL row, puts the MAL rows back when the set of rows changes, and saves the result to your account. It moves only MAL rows, with Content's own move; a change you make yourself, here or on another device, is kept as you made it. Hidden and renamed MAL rows stay that way.
- Changing which rows are on the Board refreshes it without losing your place: the scroll and each row's position come back as the rows reload.
- On the Addons page it shows "Installed via plugin" instead of Uninstall, Share and Configure: the plugin looks after it. Change it, or turn it off ("Your lists in Stremio"), in StremioMAL's settings.
- Its catalogs have their own type, MyAnimeList, so they don't mix with other addons' anime catalogs. The MAL entry in the side menu opens them as a tab of their own: Stremio's type menu is hidden there. Picking a MAL list in Discover stays ordinary Discover.
- Besides your lists, it has MAL's own: its rankings (Top Airing, Top Upcoming, Top Anime, Top TV Series, Top Movies, Top OVAs, Top Specials, Most Popular, Most Favorited) and, signed in, Suggested for you. They come straight from MAL's API in MAL's order, a page at a time, kept for a few hours. Signed out, the rankings still show, with StremioMAL's client ID. Adult titles are left out, as on MAL's site, and from MAL Search too.
- Stremio only leaves a catalog off the Board when it needs a choice made first. So your lists without a Board row need a sort, and MAL's lists without one need "MAL's order", their only option, hidden on the MAL tab.
- Titles use the Kitsu addon's IDs when it's installed, else IMDb IDs where the mapping data has one, so your stream addons can find them. Titles with neither get a basic page from StremioMAL.

## Tracking

The plugin watches the player through Stremio Enhanced's player events (the built-in mpv) or the video element (the built-in player). It counts an episode when both are true:

- you're past the point set in **Count an episode once you're past** (70% by default, where Stremio marks an episode watched), and
- enough of it actually played: **Watched guard**, 60% by default.

Only playing counts toward the guard. Jumping ahead doesn't, a part played twice counts once, and fast playback counts. Coverage is kept for 7 days when you stop halfway, for the same file only (same stream, same length).

The episode is then matched to its MAL entry and number. That uses Stremio's video ID (Kitsu, MAL or IMDb season and episode), the series' episode list, and the mapping data. The update follows MAL's usual rules: Plan to watch or On hold becomes Watching, the last episode becomes Completed, and dates are only filled in when empty. A rewatch counts up and ends with the rewatch count one higher. Titles that are dropped or completed aren't changed. Updates wait in a queue that survives restarts, and are sent again with growing delays when MAL can't be reached.

**Undo** puts the entry back as it was. MAL can't clear a date, so a start or finish date the update filled in stays; a notification says so.

## The mapping data

To match Stremio's titles to MAL entries, StremioMAL downloads two public lists from GitHub:

- [Fribb/anime-lists](https://github.com/Fribb/anime-lists) (`anime-list-mini.json`): MAL, Kitsu, IMDb, TVDB and TMDB IDs.
- [TheBeastLT/stremio-kitsu-anime](https://github.com/TheBeastLT/stremio-kitsu-anime) (`imdb_mapping.json`): where each Kitsu entry starts in an IMDb series.

They're downloaded when the plugin starts for the first time, then checked as often as **Check the ID mapping data** says (weekly by default). A check asks GitHub whether the file changed since the last download and downloads nothing when it didn't. When a file does come down, its SHA-256 is compared with the last one, and identical data isn't processed again. Only the fields the plugin uses are kept, in the browser's IndexedDB. If a download fails, the data already there stays in use.

## What's stored where

| What | Where |
| --- | --- |
| Settings | Stremio Enhanced's plugin settings, and a copy in the plugin's storage |
| MAL tokens, the waiting updates, the last change (for Undo), watched parts of episodes | The plugin's storage (`stremiomal:` keys in Stremio's local storage) |
| Mapping data | IndexedDB, database `stremiomal` |
| Where the MyAnimeList addon and its Content rows go | The plugin's storage: the addon before it, and for each MAL row the row above it, as short hashes (never an addon's address, which can hold an account key) |

Stream links are never stored or sent: a file is told apart by a short hash of its address, since debrid links contain an account key.
