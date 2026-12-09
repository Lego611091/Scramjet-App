"use strict";
/**
 * Site-wide settings.
 *
 * BASE is the folder this site is served from, worked out from where this
 * script lives, so the site works at the root of a domain ("/") and on a
 * GitHub Pages project site ("/Scramjet-App/") without any changes.
 */
const BASE = new URL(".", document.currentScript.src).pathname;

const SITE_NAME = "Nebula Proxy";

/**
 * Wisp server used when the site is hosted somewhere without its own
 * Wisp backend, such as GitHub Pages. Visitors can change it in Settings.
 */
const PUBLIC_WISP_SERVER = "wss://wisp.mercurywork.shop/";

/**
 * True when the page is served by this repo's Node server, which runs a
 * Wisp backend at /wisp/. Static hosts don't have one.
 */
const STATIC_HOSTS = [/\.github\.io$/i, /\.pages\.dev$/i, /\.netlify\.app$/i, /\.vercel\.app$/i];
const IS_STATIC_HOST = STATIC_HOSTS.some((re) => re.test(location.hostname));

function defaultWispServer() {
	if (IS_STATIC_HOST) return PUBLIC_WISP_SERVER;
	return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + BASE + "wisp/";
}

const SEARCH_ENGINES = {
	google: { name: "Google", url: "https://www.google.com/search?q=%s" },
	brave: { name: "Brave", url: "https://search.brave.com/search?q=%s" },
	duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s" },
	bing: { name: "Bing", url: "https://www.bing.com/search?q=%s" },
};

const settings = {
	get engine() {
		const id = localStorage.getItem("nebula:engine");
		return id in SEARCH_ENGINES ? id : "google";
	},
	set engine(id) {
		localStorage.setItem("nebula:engine", id);
	},
	get wisp() {
		return localStorage.getItem("nebula:wisp") || defaultWispServer();
	},
	set wisp(url) {
		if (url) localStorage.setItem("nebula:wisp", url);
		else localStorage.removeItem("nebula:wisp");
	},
};
