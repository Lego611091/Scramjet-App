// Builds a static copy of the site into dist/ for hosts like GitHub Pages.
// The proxy's browser-side files are copied next to the pages; the Wisp
// backend is not included, so the site uses a remote Wisp server instead
// (see PUBLIC_WISP_SERVER in public/config.js).
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { libcurlPath } from "@mercuryworkshop/libcurl-transport";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = root + "dist/";

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

await cp(root + "public/", dist, { recursive: true });
await cp(scramjetPath, dist + "scram/", { recursive: true });
await cp(libcurlPath, dist + "libcurl/", { recursive: true });
await cp(baremuxPath, dist + "baremux/", { recursive: true });

// Stop GitHub Pages from running Jekyll over the files.
await writeFile(dist + ".nojekyll", "");

console.log("Static site written to dist/");
