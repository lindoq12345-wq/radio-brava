import { copyFile, mkdir } from "node:fs/promises";
const vendor = new URL("../public/brava-tv-online/vendor/", import.meta.url);
const upstream = new URL("../node_modules/hls.js/", import.meta.url);
await mkdir(vendor, { recursive: true });
await copyFile(new URL("dist/hls.light.min.js", upstream), new URL("hls-1.6.15.js", vendor));
await copyFile(new URL("LICENSE", upstream), new URL("hls-LICENSE.txt", vendor));
