# Security

## Reporting

Report security issues as normal [GitHub issues](../../issues) on this repository (the bug report form, with "Security:" at the start of the title). Include what you found, how to reproduce it, and the plugin version. Never include MAL tokens, sign-in links or the `code` from a sign-in.

## What the plugin sends, and where

- **MyAnimeList,** for everything about you: `myanimelist.net` (sign-in and token refresh) and `api.myanimelist.net` (your lists and updates). Pictures in the lists load from MAL's image server.
- **GitHub, for public mapping data only:** the ID mapping files are downloaded from `raw.githubusercontent.com` when the plugin is installed, on the refresh schedule set in its settings (which can be turned off), and when you press Refresh. These downloads carry nothing about you or your lists; GitHub sees only your IP address and when you fetched them.
- **What MAL learns:** which entries you update, and when. That is the point of the plugin; it sends nothing about other things you watch.
- **No stream links or addon addresses.** With debrid, they contain the account's API key. The plugin reads only the title's ID and episode.

## Your sign-in

- Sign-in uses MAL's OAuth 2.0 with PKCE. Your MAL password is typed on MAL's own page, never into the plugin.
- The access and refresh tokens are kept in the plugin's own storage in Stremio Enhanced's profile (where other Stremio Enhanced plugins could read them), never in Stremio Enhanced's settings file (plain text next to the plugin), logs or debug output.
- Sign out in the plugin's settings to delete them. To cut the plugin off completely, also remove its access on MAL's account settings page.
