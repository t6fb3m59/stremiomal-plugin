// Builds dist/StremioMAL.plugin.js from src/: npm ci once, then node build.mjs [--version X.Y.Z] [--client-id ID]
// The MAL client ID comes from --client-id or STREMIOMAL_CLIENT_ID; without one, users add their own in the settings.
// The same input gives the same bytes on every system.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildSync } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = "dist/StremioMAL.plugin.js";

// in this order, inside the plugin's function
export const MODULES = ["base", "settings", "notices", "mapping", "mal", "rules", "lists", "addon", "player", "tracker",
    "menus", "context", "detail", "nav", "settings-page", "start"];

const read = (path) => readFileSync(join(ROOT, path), "utf8").replace(/\r\n?/g, "\n");

// all modules in one function, as written (unit tests take parts of it)
export const joined = () => "(function () {\n" + MODULES.map((m) => read(`src/${m}.js`)).join("") + "})();\n";

// the release's version and client ID go where the sources keep their placeholders
function fill(code, version, clientId) {
    const v = 'const VERSION = "0.0.0";', c = 'const MAL_CLIENT_ID = "__MAL_CLIENT_ID__";';
    if (!code.includes(v) || !code.includes(c)) throw new Error("the VERSION or MAL_CLIENT_ID placeholder is missing");
    code = code.replace(v, `const VERSION = ${JSON.stringify(version)};`);
    return clientId ? code.replace(c, `const MAL_CLIENT_ID = ${JSON.stringify(clientId)};`) : code;
}

export function build(version = "0.0.0", clientId = "") {
    if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error("not a version: " + version);
    if (clientId && !/^[0-9a-f]{32}$/.test(clientId)) throw new Error("not a MAL client ID");
    const header = read("src/header.js");
    if (!/^ \* @version 0\.0\.0$/m.test(header)) throw new Error("src/header.js needs a ` * @version 0.0.0` line");
    const out = buildSync({
        stdin: { contents: fill(joined(), version, clientId), resolveDir: ROOT, sourcefile: "plugin.js" },
        bundle: true, format: "iife", platform: "browser", target: "chrome120", minify: false,
        legalComments: "eof", charset: "utf8", write: false, logLevel: "silent",
    }).outputFiles[0].text;
    // Stremio Enhanced reads the header, so it stays as written
    return header.replace(/^ \* @version 0\.0\.0$/m, " * @version " + version) + out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const i = process.argv.indexOf("--version");
    const version = i > 0 ? process.argv[i + 1] : "0.0.0";
    const c = process.argv.indexOf("--client-id");
    const clientId = (c > 0 ? process.argv[c + 1] : process.env.STREMIOMAL_CLIENT_ID || "").trim();
    mkdirSync(join(ROOT, "dist"), { recursive: true });
    writeFileSync(join(ROOT, OUT), build(version, clientId));
    console.log(OUT + " " + version + (clientId ? " (with a client ID)" : " (no client ID)"));
}
