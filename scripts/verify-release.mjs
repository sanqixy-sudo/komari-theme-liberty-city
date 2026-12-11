import fs from "node:fs/promises";
import JSZip from "jszip";

const manifest = JSON.parse(await fs.readFile(new URL("../komari-theme.json", import.meta.url), "utf8"));
const archive = new URL(`../release/${manifest.short}-v${manifest.version}.zip`, import.meta.url);
const zip = await JSZip.loadAsync(await fs.readFile(archive), { checkCRC32: true });
const packaged = JSON.parse(await zip.file("komari-theme.json").async("string"));
if (packaged.version !== manifest.version) throw new Error("Release version mismatch");
for (const file of ["dist/index.html", "preview.png", "dist/licenses/atlas-MIT.txt", "dist/licenses/ipaddr.js-MIT.txt"]) {
  if (!zip.file(file)) throw new Error(`Missing release file: ${file}`);
}
const index = await zip.file("dist/index.html").async("string");
for (const [, asset] of index.matchAll(/(?:src|href)="([^"]*assets\/[^"]+)"/g)) {
  const name = asset.slice(asset.indexOf("assets/"));
  if (!zip.file(`dist/${name}`)) throw new Error(`Missing referenced asset: ${name}`);
}
console.log(`Verified ${manifest.short} ${manifest.version}: ${Object.keys(zip.files).length} entries, CRC and asset references OK.`);
