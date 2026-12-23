// Builds dist/StremioMAL.plugin.js from src/ and data/: npm ci once, then node build.mjs [--version X.Y.Z]
// The same input gives the same bytes on every system.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildSync } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = "dist/StremioMAL.plugin.js";

// in this order, inside the plugin's function
export const MODULES = ["base"];

const read = (path) => readFileSync(join(ROOT, path), "utf8").replace(/\r\n?/g, "\n");

// all modules in one function, as written (unit tests take parts of it)
export const joined = () => "(function () {\n" + MODULES.map((m) => read(`src/${m}.js`)).join("") + "})();\n";

export function build(version = "0.0.0") {
    if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error("not a version: " + version);
    const header = read("src/header.js");
    if (!/^ \* @version 0\.0\.0$/m.test(header)) throw new Error("src/header.js needs a ` * @version 0.0.0` line");
    const out = buildSync({
        stdin: { contents: joined(), resolveDir: ROOT, sourcefile: "plugin.js" },
        bundle: true, format: "iife", platform: "browser", target: "chrome120", minify: false,
        legalComments: "eof", charset: "utf8", write: false, logLevel: "silent",
    }).outputFiles[0].text;
    // Stremio Enhanced reads the header, so it stays as written
    return header.replace(/^ \* @version 0\.0\.0$/m, " * @version " + version) + out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const i = process.argv.indexOf("--version");
    const version = i > 0 ? process.argv[i + 1] : "0.0.0";
    mkdirSync(join(ROOT, "dist"), { recursive: true });
    writeFileSync(join(ROOT, OUT), build(version));
    console.log(OUT + " " + version);
}
