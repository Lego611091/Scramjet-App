// Load relative to this file so it works on a GitHub Pages subfolder too.
importScripts("scram/scramjet.all.js");

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker();

async function handleRequest(event) {
	await scramjet.loadConfig();
	if (scramjet.route(event)) {
		return scramjet.fetch(event);
	}
	// The site's own files: always check the server for a newer version
	// (GitHub Pages otherwise lets browsers reuse old copies for 10 minutes).
	if (new URL(event.request.url).origin === self.location.origin) {
		return fetch(event.request, { cache: "no-cache" });
	}
	return fetch(event.request);
}

// Use a new version of this worker as soon as it's downloaded.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
	event.respondWith(handleRequest(event));
});
