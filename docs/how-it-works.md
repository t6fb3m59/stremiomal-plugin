# How StremioMAL works

StremioMAL is one plugin file that runs inside Stremio Enhanced's window. It talks to two places: MyAnimeList's API, and GitHub for the public ID mapping data. There's no StremioMAL server.

## Signing in

StremioMAL signs in with MAL's own sign-in page (OAuth 2.0 with PKCE). MAL sends back a one-time code that the plugin trades for tokens. The tokens stay in the plugin's storage on your computer. They're never in Stremio Enhanced's settings file, the console log or the debug output. Signing out forgets them.

Before it leaves Stremio's window for MAL's page, the plugin checks that the page will load. Some networks get an error page from MyAnimeList's protection, and the window would be stuck on it. On those networks, sign-in opens your browser instead, and you paste back the address MAL sends it to. You can also choose this way in the settings (Sign in: In your browser).

## Your lists in Stremio

Rows, Discover and Search in Stremio come from addons, so StremioMAL adds one: **MyAnimeList**. It isn't hosted anywhere. Stremio asks for its catalogs as usual, and the plugin answers from inside Stremio with your lists, fresh from MAL.

- It's kept on this device only. StremioMAL keeps it out of what Stremio saves to your account, so your other devices never get an addon they can't use.
- If you're signed in to a Stremio account, its rows come after your other addons' rows on the Board.
- Removing it on the Addons page turns off "Your lists in Stremio". Its **Configure** button opens StremioMAL's settings.
- Titles use the Kitsu addon's IDs when it's installed, else IMDb IDs where the mapping data has one, so your stream addons can find them. Titles with neither get a basic page from StremioMAL.

## Tracking

The plugin watches the player through Stremio Enhanced's player events (the built-in mpv) or the video element (the built-in player). It counts an episode when both are true:

- you're past the point set in **Count an episode once you're past** (80% by default), and
- enough of it actually played: **Watched guard**, 60% by default.

Only playing counts toward the guard. Jumping ahead doesn't, a part played twice counts once, and fast playback counts. Coverage is kept for 7 days when you stop halfway, for the same file only (same stream, same length).

The episode is then matched to its MAL entry and number. That uses Stremio's video ID (Kitsu, MAL or IMDb season and episode), the series' episode list, and the mapping data. The update follows MAL's usual rules: Plan to watch or On hold becomes Watching, the last episode becomes Completed, and dates are only filled in when empty. A rewatch counts up and ends with the rewatch count one higher. Titles that are dropped or completed aren't changed. Updates wait in a queue that survives restarts, and are sent again with growing delays when MAL can't be reached.

**Undo** puts the entry back as it was. MAL can't clear a date, so a start or finish date the update filled in stays; the Undo notification says so.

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

Stream links are never stored or sent: a file is told apart by a short hash of its address, since debrid links contain an account key.
