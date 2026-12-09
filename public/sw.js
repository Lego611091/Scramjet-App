// Load relative to this file so it works on a GitHub Pages subfolder too.
importScripts("scram/scramjet.all.js");

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker();

// Scramjet sends each cookie a site sets to the proxied page and waits for the
// page to confirm before handing over the file. Browsers hold those messages
// until the page has finished parsing, which can't happen until its style
// sheets and scripts arrive, so pages like Wikipedia stalled for minutes. The
// cookie is still saved here and reaches the page once it's ready; just don't
// wait more than a moment for the reply.
const dispatchAndWait = ScramjetServiceWorker.prototype.dispatch;
ScramjetServiceWorker.prototype.dispatch = function (client, message) {
	return Promise.race([
		dispatchAndWait.call(this, client, message),
		new Promise((resolve) => setTimeout(resolve, 300)),
	]);
};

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
