"use strict";

const form = document.getElementById("sj-form");
const address = document.getElementById("sj-address");
const engineSelect = document.getElementById("sj-search-engine");
const error = document.getElementById("sj-error");
const errorCode = document.getElementById("sj-error-code");

const browser = document.getElementById("browser");
const navForm = document.getElementById("nav-form");
const navAddress = document.getElementById("nav-address");

const { ScramjetController } = $scramjetLoadController();

const scramjet = new ScramjetController({
	prefix: BASE + "scramjet/",
	files: {
		wasm: BASE + "scram/scramjet.wasm.wasm",
		all: BASE + "scram/scramjet.all.js",
		sync: BASE + "scram/scramjet.sync.js",
	},
});

scramjet.init();

const connection = new BareMux.BareMuxConnection(BASE + "baremux/worker.js");
const transportUrl = location.origin + BASE + "libcurl/index.mjs";

/* ---------- Search engines ---------- */

function fillEngineSelect(select) {
	select.innerHTML = "";
	for (const [id, engine] of Object.entries(SEARCH_ENGINES)) {
		const option = document.createElement("option");
		option.value = id;
		option.textContent = engine.name;
		select.append(option);
	}
	select.value = settings.engine;
}

function updatePlaceholder() {
	address.placeholder = "Search with " + SEARCH_ENGINES[settings.engine].name;
}

fillEngineSelect(engineSelect);
updatePlaceholder();
engineSelect.addEventListener("change", () => {
	settings.engine = engineSelect.value;
	updatePlaceholder();
});

/**
 * Everything typed goes to the chosen search engine, even things that look
 * like a website ("youtube.com"). The only exception is a full link that
 * starts with http:// or https://, such as a pasted link or the address
 * already shown in the toolbar, which opens directly.
 */
function toUrl(input) {
	const text = input.trim();
	if (/^https?:\/\/\S+$/i.test(text)) {
		try {
			return new URL(text).toString();
		} catch {
			// not a valid link; search for it instead
		}
	}
	return SEARCH_ENGINES[settings.engine].url.replace("%s", encodeURIComponent(text));
}

/* ---------- Proxy ---------- */

let frame = null;
let activeWisp = null;

async function setupTransport() {
	const wisp = settings.wisp;
	if (activeWisp === wisp && (await connection.getTransport()) === transportUrl) return;
	await connection.setTransport(transportUrl, [{ websocket: wisp }]);
	await waitForTransport();
	activeWisp = wisp;
}

/**
 * libcurl finishes loading its WebAssembly in the background after the
 * transport is set. A page requested before then hangs, so wait until a
 * test request gets past the "not loaded yet" check. localhost is used
 * because Wisp servers refuse it right away, so no real site is contacted.
 */
async function waitForTransport(timeoutMs = 30000) {
	const client = new BareMux.BareClient();
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			// Getting stuck on the network also means libcurl has loaded.
			await Promise.race([
				client.fetch("https://localhost/"),
				new Promise((resolve) => setTimeout(resolve, 3000)),
			]);
			return;
		} catch (err) {
			if (!/not loaded/i.test(String(err))) return;
		}
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error("The proxy engine took too long to load.");
}

async function open(url) {
	error.textContent = "";
	errorCode.textContent = "";

	try {
		await registerSW();
	} catch (err) {
		error.textContent = "Failed to register service worker.";
		errorCode.textContent = err.toString();
		throw err;
	}

	try {
		await setupTransport();
	} catch (err) {
		error.textContent = "Couldn't connect to the Wisp server. Check it in Settings.";
		errorCode.textContent = err.toString();
		throw err;
	}

	if (!frame) {
		frame = scramjet.createFrame();
		frame.frame.id = "sj-frame";
		browser.append(frame.frame);
		frame.addEventListener("urlchange", (e) => {
			navAddress.value = e.url;
		});
	}

	browser.hidden = false;
	document.body.classList.add("browsing");
	navAddress.value = url;
	frame.go(url);
}

function goHome() {
	browser.hidden = true;
	document.body.classList.remove("browsing");
	if (frame) {
		frame.frame.remove();
		frame = null;
	}
	address.focus();
}

form.addEventListener("submit", (event) => {
	event.preventDefault();
	if (!address.value.trim()) return;
	open(toUrl(address.value));
});

navForm.addEventListener("submit", (event) => {
	event.preventDefault();
	if (!navAddress.value.trim()) return;
	open(toUrl(navAddress.value));
});

document.querySelectorAll(".quick button").forEach((btn) => {
	btn.addEventListener("click", () => open(btn.dataset.url));
});

document.getElementById("nav-home").addEventListener("click", goHome);
document.getElementById("nav-back").addEventListener("click", () => frame?.back());
document.getElementById("nav-forward").addEventListener("click", () => frame?.forward());
document.getElementById("nav-reload").addEventListener("click", () => frame?.reload());

/* ---------- Settings ---------- */

const dialog = document.getElementById("settings");
const settingsEngine = document.getElementById("settings-engine");
const settingsWisp = document.getElementById("settings-wisp");

document.getElementById("settings-wisp-default").textContent = defaultWispServer();

document.getElementById("settings-open").addEventListener("click", () => {
	fillEngineSelect(settingsEngine);
	settingsWisp.value = localStorage.getItem("nebula:wisp") || "";
	dialog.showModal();
});

document.getElementById("settings-reset").addEventListener("click", () => {
	settingsEngine.value = "duckduckgo";
	settingsWisp.value = "";
});

dialog.addEventListener("close", () => {
	if (dialog.returnValue !== "save") return;
	settings.engine = settingsEngine.value;
	engineSelect.value = settings.engine;
	updatePlaceholder();

	const wisp = settingsWisp.value.trim();
	if (wisp && !/^wss?:\/\//i.test(wisp)) {
		error.textContent = "The Wisp server must start with wss:// or ws://";
		return;
	}
	settings.wisp = wisp;
});

// Close the dialog when clicking the backdrop
dialog.addEventListener("click", (e) => {
	if (e.target === dialog) dialog.close();
});

/* ---------- Starfield ---------- */

(function starfield() {
	const canvas = document.getElementById("stars");
	const ctx = canvas.getContext("2d");
	const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
	let stars = [];

	function resize() {
		const dpr = Math.min(devicePixelRatio || 1, 2);
		canvas.width = innerWidth * dpr;
		canvas.height = innerHeight * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const count = Math.round((innerWidth * innerHeight) / 4000);
		stars = Array.from({ length: count }, () => ({
			x: Math.random() * innerWidth,
			y: Math.random() * innerHeight,
			r: Math.random() * 1.3 + 0.2,
			phase: Math.random() * Math.PI * 2,
			speed: Math.random() * 0.02 + 0.005,
			drift: Math.random() * 0.08 + 0.02,
		}));
	}

	function draw() {
		ctx.clearRect(0, 0, innerWidth, innerHeight);
		for (const s of stars) {
			s.phase += s.speed;
			if (!reduceMotion) {
				s.x -= s.drift;
				if (s.x < -2) s.x = innerWidth + 2;
			}
			ctx.globalAlpha = 0.45 + Math.sin(s.phase) * 0.4;
			ctx.fillStyle = "#fff";
			ctx.beginPath();
			ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
			ctx.fill();
		}
		if (!document.body.classList.contains("browsing") && !reduceMotion) {
			requestAnimationFrame(draw);
		} else {
			// Idle while browsing; resume when back home
			setTimeout(() => requestAnimationFrame(draw), 500);
		}
	}

	addEventListener("resize", resize);
	resize();
	draw();
})();
