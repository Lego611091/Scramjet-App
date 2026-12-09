// Builds a static copy of the site into dist/ for hosts like GitHub Pages.
// The proxy's browser-side files are copied next to the pages; the Wisp
// backend is not included, so the site uses a remote Wisp server instead
// (see PUBLIC_WISP_SERVER in public/config.js).
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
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

// Give the site's own files a new version tag on every build so browsers
// don't keep using old copies after a deploy.
const build = (process.env.GITHUB_SHA || Date.now().toString(36)).slice(0, 12);
for (const page of ["index.html"]) {
	const html = await readFile(dist + page, "utf8");
	await writeFile(dist + page, html.replaceAll("__BUILD__", build));
}

// Stop GitHub Pages from running Jekyll over the files.
await writeFile(dist + ".nojekyll", "");

console.log("Static site written to dist/");
