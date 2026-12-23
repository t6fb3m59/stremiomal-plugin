# Troubleshooting

## Signing in

**Stremio doesn't open after you allow StremioMAL.** Your browser has to hand `stremio://` links to Stremio Enhanced. If it asked whether to open Stremio and you said no, press Sign in again and allow it. If nothing happens at all, Stremio Enhanced isn't registered for `stremio://` links on your system: reinstalling Stremio Enhanced usually registers it. If Stremio comes to the front but nothing happens, check that Stremio Enhanced's built-in player works: Enhanced only passes these links on while its built-in player (mpv) is available, and falls back to Stremio's web player when it can't load it.

**"That sign-in was started somewhere else or has expired."** Each Sign in press starts a new sign-in, and only the last one can finish, within 30 minutes. Press Sign in again and use the page that opens.

**"Sign-in isn't set up".** This build has no MAL client ID. Use a release build, or create your own MAL API app (see Advanced: MAL client ID in the settings).

**The settings page shows a plain "MyAnimeList account" field instead of the account box.** The plugin couldn't add its box (a Stremio Enhanced change). Type `sign in` into that field and save: the plugin starts signing in.

## Lists

**No MyAnimeList rows on the Board.** Check that you're signed in, that "Your lists in Stremio" is on, and that at least one "Board row" setting is on. Empty lists have no row. If you're signed in to a Stremio account, the rows are at the bottom of the Board.

**Other devices show a broken MyAnimeList addon.** This shouldn't happen: the addon is kept out of your Stremio account. If it does (for example after an older version), uninstall it on that device.

**A title opens a basic page with no streams.** It has no Kitsu or IMDb match. Install the Anime Kitsu addon (button in StremioMAL's settings).

## Tracking

**An episode didn't update my list.**

- Did enough of it play? The watched guard (60% by default) doesn't count jumps. Once it counts, the settings page shows it under Last update (and a notification pops up if Notifications is set to All).
- Was it matched? Only anime in the mapping data are tracked. Run `StremioMALDebug()` in the developer tools console: `watching` shows the episode being tracked and how much played; `mapping.ready` must be true.
- Titles that are Completed (not rewatching) or Dropped aren't changed on purpose.
- Updates wait in a queue when MAL can't be reached; the settings page shows how many are waiting, with **Send now**.

**The wrong episode was updated.** The mapping data places some split series by their first episode. Undo it from the settings page (or the notification, with Notifications set to All), set the right episode with the MyAnimeList menu, and please open an issue with the title and the episode's ID from `StremioMALDebug()`.

## Reporting a problem

Set **Console log** to **Everything (for troubleshooting)**, restart Stremio, reproduce the problem, and include the console lines starting with `[StremioMAL]` and the output of `StremioMALDebug()`. Neither contains your tokens or sign-in codes.
