# Contributing

Issues and PRs are welcome.

- **The plugin** is one readable plain-JS file loaded by Stremio Enhanced, built from `src/` (one file per part, in the order `build.mjs` lists). After `npm ci` once, `node build.mjs` joins them into `dist/StremioMAL.plugin.js` with esbuild, unminified: the same file on every system, header as written. The built file isn't kept in the repository; releases attach it. No minified code or large embedded data: the ID mapping data is downloaded at runtime.
- Build and check it with `node build.mjs && node --check dist/StremioMAL.plugin.js` before sending a change.
- The plugin talks to MyAnimeList, and fetches the public mapping data from GitHub. A change that adds another server won't be merged.
- It learns what Stremio is doing from Stremio's state and the player's events, not from reading the page. Stremio's page is read only to place the plugin's own UI, and on the Addons page to mark its own addon as installed by the plugin.
- Never read or send stream links or addon addresses: with debrid, they contain the account's API key.
- In UI text and docs, write "addon", never "add-on".

Test your change on a real Stremio Enhanced install, with the built-in player and the built-in mpv.

By contributing, you agree that your contributions are licensed under the [GNU AGPL v3 or later](LICENSE), like the rest of the project.
