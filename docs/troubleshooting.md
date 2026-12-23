# Troubleshooting

## Signing in

**MyAnimeList's page shows "403 Forbidden" or "Access Denied".** MyAnimeList's protection blocks some networks (often VPNs) for Stremio's window. StremioMAL checks this first and uses your browser instead, but if the window does get stuck, restart Stremio. Then set **Sign in** to **In your browser (paste the address)** in StremioMAL's settings and sign in again.

**"That sign-in was started somewhere else or has expired."** Each Sign in press starts a new sign-in, and only the address from the last one works, within 30 minutes. Press Sign in again and use the page that opens.

**"Sign-in isn't set up".** This build has no MAL client ID. Use a release build, or create your own MAL API app (see Advanced: MAL client ID in the settings).

**The settings page shows a plain "MyAnimeList account" field instead of the account box.** The plugin couldn't add its box (a Stremio Enhanced change). You can still paste the address from the browser sign-in into that field and save: the plugin signs in with it.

## Lists

**No MyAnimeList rows on the Board.** Check that you're signed in, that "Your lists in Stremio" is on, and that at least one row is on. Empty lists have no row. If you're signed in to a Stremio account, the rows are at the bottom of the Board.

**Other devices show a broken MyAnimeList addon.** This shouldn't happen: the addon is kept out of your Stremio account. If it does (for example after an older version), uninstall it on that device.

**A title opens a basic page with no streams.** It has no Kitsu or IMDb match. Install the Anime Kitsu addon (button in StremioMAL's settings).

## Tracking

**An episode didn't update my list.**

- Did enough of it play? The watched guard (60% by default) doesn't count jumps. The notification only shows once it counts.
- Was it matched? Only anime in the mapping data are tracked. Run `StremioMALDebug()` in the developer tools console: `watching` shows the episode being tracked and how much played; `mapping.ready` must be true.
- Titles that are Completed (not rewatching) or Dropped aren't changed on purpose.
- Updates wait in a queue when MAL can't be reached; the settings page shows how many are waiting, with **Send now**.

**The wrong episode was updated.** The mapping data places some split series by their first episode. Undo it from the notification or the settings page, set the right episode with the MyAnimeList menu, and please open an issue with the title and the episode's ID from `StremioMALDebug()`.

## Reporting a problem

Set **Console log** to **Everything (for troubleshooting)**, restart Stremio, reproduce the problem, and include the console lines starting with `[StremioMAL]` and the output of `StremioMALDebug()`. Neither contains your tokens or sign-in codes.
