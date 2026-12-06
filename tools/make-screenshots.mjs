// Screenshots with demo data, in English and German, and a smoke test of the content script.
// Output: docs/screenshots/{en,de}/{overview,menu,popup,settings}.png. Usage: node tools/make-screenshots.mjs
// The overview is a small imitation of Mealie's recipe overview (same link and Vuetify class structure the
// content script relies on); the real Mealie is tested in CI by tools/integration.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { launch, ROOT } from "./chrome.mjs";
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")).version;

const DEMO = {
    en: { recipes: ["Potato Curry", "Tomato Soup", "Lemon Pasta", "Veggie Chili", "Pancakes", "Greek Salad", "Lentil Stew", "Banana Bread"],
        tags: ["Curry", "One pot", "Winter"], categories: ["Breakfast", "Main course", "Vegetarian"], pick: "Main course",
        menu: ["Download", "Add to meal plan", "Share"] },
    de: { recipes: ["Kartoffelcurry", "Tomatensuppe", "Zitronenpasta", "Gemüsechili", "Pfannkuchen", "Griechischer Salat", "Linseneintopf", "Bananenbrot"],
        tags: ["Curry", "Eintopf", "Winter"], categories: ["Frühstück", "Hauptgericht", "Vegetarisch"], pick: "Hauptgericht",
        menu: ["Herunterladen", "Zum Essensplan", "Teilen"] },
};
const COLORS = ["#c8553d", "#e0a458", "#f2d0a4", "#8fae5d", "#d68c45", "#6a994e", "#a5673f", "#e9c46a"];
const slugify = name => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");

// Imitation of Mealie's overview: <a class="v-card" href="/g/home/r/<slug>"> cards with a ⋮ button that opens
// a Vuetify-like menu (.v-overlay--active .v-list .v-list-item).
function overview(demo) {
    const cards = demo.recipes.map((name, i) => `
        <a class="v-card" href="/g/home/r/${slugify(name)}">
            <div class="img" style="background:${COLORS[i]}"></div>
            <div class="v-card-title">${name}</div>
            <div class="recipe-card-footer"><div class="recipe-card-tags">${i % 3 === 0 ? `<span class="v-chip">${demo.tags[i % demo.tags.length]}</span>` : ""}</div></div>
            <div class="v-card-actions"><span class="stars">★★★★☆</span><button aria-label="menu">⋮</button></div>
        </a>`).join("");
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        body { margin: 0; font-family: "Noto Sans", "DejaVu Sans", sans-serif; background: #f4f1ec; color: #222; }
        .top { height: 56px; background: #e58325; color: #fff; display: flex; align-items: center; padding: 0 24px; font-size: 20px; font-weight: 600; }
        .search { margin: 20px 24px 0; height: 44px; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.15); }
        .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; padding: 20px 24px 140px; }
        .v-card { position: relative; display: block; background: #fff; border-radius: 8px; overflow: hidden; color: inherit; text-decoration: none; box-shadow: 0 1px 4px rgba(0,0,0,.18); }
        .img { height: 120px; }
        .v-card-title { padding: 10px 14px 0; font-size: 17px; }
        .v-card-actions { display: flex; justify-content: space-between; align-items: center; padding: 4px 6px 6px 14px; color: #e58325; }
        .v-card-actions button { border: 0; background: none; font-size: 20px; cursor: pointer; color: #555; }
        .v-overlay--active { position: absolute; z-index: 10; }
        .v-list { background: #fff; border-radius: 6px; box-shadow: 0 6px 20px rgba(0,0,0,.25); padding: 6px 0; min-width: 210px; }
        .v-list-item { display: flex; gap: 12px; padding: 9px 16px; cursor: pointer; font-size: 15px; }
        .v-list-item__prepend { display: flex; width: 24px; margin-right: 8px; color: #666; }
        .recipe-card-tags { padding: 4px 16px 0; min-height: 4px; }
        .v-chip { display: inline-flex; padding: 0 8px; border-radius: 4px; background: #007a99; color: #fff; font-size: 12px; line-height: 22px; }
        </style></head><body>
        <div class="top v-app-bar">Mealie</div><div class="search"></div><div class="grid">${cards}</div>
        <div class="v-overlay-container"></div>
        <script>
            // Like Vuetify: the ⋮ button opens a menu in the overlay container and does not follow the card link.
            document.addEventListener("click", event => {
                const button = event.target.closest(".v-card button");
                document.querySelector(".v-overlay-container").replaceChildren();
                if (!button) return;
                event.preventDefault();
                const r = button.getBoundingClientRect();
                const menu = document.createElement("div");
                menu.className = "v-overlay v-overlay--active v-menu";
                menu.style.left = (r.right - 210 + scrollX) + "px";
                menu.style.top = (r.bottom + scrollY) + "px";
                menu.innerHTML = '<div class="v-list">' + ${JSON.stringify(demo.menu)}.map(t =>
                    '<div class="v-list-item"><div class="v-list-item__prepend"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12,4A8,8 0 1,0 12,20A8,8 0 1,0 12,4Z"/></svg></div><div class="v-list-item-title">' + t + '</div></div>').join("") + '</div>';
                document.querySelector(".v-overlay-container").append(menu);
            });
        </script></body></html>`;
}

const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const lang = url.searchParams.get("lang");
    if (url.pathname === "/g/home") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(overview(DEMO[lang]));
        return;
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404).end();
        return;
    }
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

// Fake chrome.* API and Mealie API, evaluated in the page before the extension scripts.
const mock = (lang, messages, demo) => `(() => {
    const messages = ${JSON.stringify(messages)};
    const demo = ${JSON.stringify(demo)};
    const organizer = name => ({ id: name, name, slug: name.toLowerCase() });
    Object.defineProperty(window, "chrome", { configurable: true, value: {
        i18n: { getUILanguage: () => "${lang}", getMessage: (key, subs = []) => (messages[key]?.message ?? "").replace(/\\$(\\d)/g, (_, n) => subs[n - 1] ?? "") },
        storage: { local: { get: async () => ({ mealieUrl: "${base}", mealieToken: "demo-token" }), set: async () => {} } },
        runtime: { id: "test", onMessage: { addListener: fn => { window.__onMessage = fn; } }, openOptionsPage: () => {}, getManifest: () => ({ version: ${JSON.stringify(VERSION)} }) },
        tabs: { query: async () => [{ id: 1, url: "${base}/g/home" }], sendMessage: async () => ({ cards: demo.recipes.length }), create: () => {} },
        scripting: { registerContentScripts: async () => {}, unregisterContentScripts: async () => {}, getRegisteredContentScripts: async () => [{ id: "mealie" }] },
        permissions: { request: async () => true, contains: async () => true },
    } });
    window.confirm = () => true;
    window.__patches = [];
    window.__db = {}; // slug -> { tags, recipeCategory }, kept up to date by PATCH
    const record = slug => (window.__db[slug] ??= { tags: [], recipeCategory: /soup|suppe|salad|salat/.test(slug) ? [organizer(demo.categories[1])] : [] });
    const json = body => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
    window.fetch = async (url, options = {}) => {
        url = new URL(url);
        if (url.pathname.endsWith("/organizers/tags")) return json({ items: demo.tags.map(organizer) });
        if (url.pathname.endsWith("/organizers/categories")) return json({ items: demo.categories.map(organizer) });
        if (url.pathname.endsWith("/app/about")) return json({ version: "v3.32.0" });
        if (url.pathname.endsWith("/users/self")) return json({ groupSlug: "home" });
        if (options.method === "PATCH") {
            const body = JSON.parse(options.body);
            window.__patches.push([url.pathname, body]);
            Object.assign(record(decodeURIComponent(url.pathname.split("/").pop())), body);
            return json({});
        }
        if (url.pathname.endsWith("/api/recipes")) {
            const slugs = [...url.searchParams.get("queryFilter").matchAll(/"([^"]+)"/g)].map(m => m[1]);
            return json({ items: slugs.map(slug => ({ slug, name: slug, ...record(slug) })) });
        }
        return json({});
    };
})();`;

const chrome = await launch();
const waitFor = async (expression, what) => {
    for (let i = 0; i < 80; i++) {
        if (await chrome.eval(expression).catch(() => false)) return;
        await chrome.sleep(100);
    }
    throw new Error(`Timed out waiting for: ${what}`);
};
const bar = `document.getElementById("mealie-bulk-editor").shadowRoot`;
try {
    for (const lang of ["en", "de"]) {
        const messages = JSON.parse(fs.readFileSync(path.join(ROOT, `_locales/${lang}/messages.json`), "utf8"));
        const demo = DEMO[lang];
        const out = name => path.join(ROOT, `docs/screenshots/${lang}/${name}.png`);
        const source = file => fs.readFileSync(path.join(ROOT, "src", file), "utf8");

        await chrome.cdp("Emulation.setDeviceMetricsOverride", { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
        await chrome.cdp("Page.navigate", { url: `${base}/g/home?lang=${lang}` });
        await waitFor(`document.querySelectorAll(".v-card").length === 8`, "demo cards");
        await chrome.eval(mock(lang, messages, demo));
        await chrome.eval(source("bulk.js"));
        await chrome.eval(source("content.js"));
        await waitFor(`!!document.getElementById("mealie-bulk-editor")`, "bar");
        assert.equal(await chrome.eval(`MealieBulk.findCards(document).length`), 8, "all demo cards found");

        // Select three recipes and add a category.
        await chrome.eval(`${bar}.getElementById("open").click()`);
        await waitFor(`${bar}.querySelectorAll("#picker input").length === 6`, "categories and tags");
        for (const i of [0, 3, 6]) await chrome.eval(`document.querySelectorAll(".v-card .img")[${i}].click()`);
        assert.equal(await chrome.eval(`location.pathname`), "/g/home", "selecting does not navigate");
        assert.equal(await chrome.eval(`document.querySelectorAll("a[data-mbe-selected]").length`), 3);
        // "Take over" ticks what the selected recipes have (Tomato soup has demo.categories[1]).
        await chrome.eval(`${bar}.getElementById("none").click()`);
        await chrome.eval(`document.querySelectorAll(".v-card .img")[1].click()`);
        await chrome.eval(`${bar}.getElementById("copy").click()`);
        await waitFor(`${bar}.querySelectorAll("#picker input:checked").length === 1`, "take over");
        assert.equal(await chrome.eval(`${bar}.querySelector("#picker input:checked").value`), `categories:${demo.categories[1]}`);
        assert.ok(await chrome.eval(`${bar}.getElementById("status").textContent !== ""`), "take-over hint shown");
        await chrome.eval(`${bar}.getElementById("clear-picks").click()`);
        assert.equal(await chrome.eval(`${bar}.querySelectorAll("#picker input:checked").length`), 0, "clear ticks");
        await chrome.eval(`${bar}.getElementById("none").click()`);
        for (const i of [0, 3, 6]) await chrome.eval(`document.querySelectorAll(".v-card .img")[${i}].click()`);
        // The filter narrows both lists; ticked entries stay visible.
        await chrome.eval(`(() => { const f = ${bar}.getElementById("filter"); f.value = ${JSON.stringify(demo.tags[1].slice(0, 4))}; f.dispatchEvent(new Event("input")); })()`);
        assert.equal(await chrome.eval(`[...${bar}.querySelectorAll("#picker label")].filter(l => !l.hidden).length`), 1, "filter shows one entry");
        await chrome.eval(`(() => { const f = ${bar}.getElementById("filter"); f.value = ""; f.dispatchEvent(new Event("input")); })()`);
        // Several categories and tags at once.
        for (const value of [`categories:${demo.pick}`, `categories:${demo.categories[2]}`, `tags:${demo.tags[1]}`]) {
            await chrome.eval(`${bar}.querySelector('#picker input[value="${value}"]').click()`);
        }
        await chrome.eval(`${bar}.getElementById("add").click()`);
        await waitFor(`/✅/.test(${bar}.getElementById("status").textContent)`, "add finished");
        const patches = await chrome.eval(`window.__patches`);
        assert.equal(patches.length, 3, "one PATCH per selected recipe");
        // Drag the panel by its header; the position is remembered.
        const grip = await chrome.eval(`(() => { const r = ${bar}.getElementById("grip").getBoundingClientRect(); return { x: r.x + 4, y: r.y + 6 }; })()`);
        const mouse = (type, x, y) => chrome.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
        await mouse("mousePressed", grip.x, grip.y);
        await mouse("mouseMoved", grip.x - 120, grip.y - 20);
        await mouse("mouseMoved", 30, 700 - 240);
        await mouse("mouseReleased", 30, 700 - 240);
        assert.ok(await chrome.eval(`${bar}.getElementById("panel").classList.contains("placed")`), "panel was moved");
        assert.ok(JSON.parse(await chrome.eval(`localStorage.getItem("mealieBulkEditor.layout")`)).left < 40, "position stored");
        assert.ok(await chrome.eval(`${bar}.getElementById("panel").getBoundingClientRect().bottom <= innerHeight`), "panel stays inside the window");
        assert.ok(await chrome.eval(`${bar}.getElementById("open").style.top === "72px"`), "Select button 16px below the header");
        const org = name => ({ id: name, name, slug: name.toLowerCase() });
        assert.deepEqual(patches[0][1], { recipeCategory: [org(demo.pick), org(demo.categories[2])], tags: [org(demo.tags[1])] });
        await waitFor(`document.querySelectorAll("[data-mbe-cats] .v-chip").length >= 4`, "category chips styled like Mealie's");
        await chrome.screenshot(out("overview"), 1100, 700);
        if (lang === "de") {
            // Visual check of the dark theme (not published).
            await chrome.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
            await chrome.screenshot(path.join(ROOT, ".tools", "dark-bar.png"), 1100, 700);
            await chrome.cdp("Emulation.setEmulatedMedia", { features: [] });
        }
        // Collapsed, only the header with the count is left.
        await chrome.eval(`${bar}.getElementById("collapse").click()`);
        assert.ok(await chrome.eval(`${bar}.getElementById("add").offsetParent === null`), "collapsed hides the actions");
        assert.match(await chrome.eval(`${bar}.getElementById("title").textContent`), /^3 /, "collapsed header shows the count");
        await chrome.eval(`${bar}.getElementById("collapse").click()`);

        // ⋮ menu with Edit and Delete.
        await chrome.eval(`${bar}.getElementById("close").click()`);
        // The popup's Select button sends "select": the panel opens like with the button in the overview.
        await chrome.eval(`window.__onMessage("select", {}, () => {})`);
        assert.ok(await chrome.eval(`!${bar}.getElementById("panel").hidden`), "select from the popup opens the panel");
        await chrome.eval(`${bar}.getElementById("close").click()`);
        await chrome.eval(`document.querySelectorAll(".v-card button")[1].click()`);
        await waitFor(`document.querySelectorAll("[data-mbe-item]").length === 2`, "menu items");
        await chrome.screenshot(out("menu"), 1100, 700);
        // Extension updated or reloaded: the old script removes its panel instead of throwing.
        await chrome.eval(`delete chrome.runtime.id; document.body.append(document.createElement("div"))`);
        await waitFor(`!document.getElementById("mealie-bulk-editor")`, "old panel removed");

        for (const [page, name, width] of [["popup", "popup", 324], ["options", "settings", 460]]) {
            const { identifier } = await chrome.cdp("Page.addScriptToEvaluateOnNewDocument", { source: mock(lang, messages, demo) });
            await chrome.cdp("Emulation.setDeviceMetricsOverride", { width, height: 100, deviceScaleFactor: 2, mobile: false });
            await chrome.cdp("Page.navigate", { url: `${base}/src/${page}.html` });
            await chrome.sleep(800);
            if (page === "options") await chrome.eval(`document.getElementById("url").value = "http://mealie.local:9000"; document.getElementById("token").value = "demo-token"`);
            const height = await chrome.eval(`Math.ceil(document.documentElement.scrollHeight)`);
            await chrome.screenshot(out(name), width, height, 2);
            await chrome.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
        }
    }
    console.log("Smoke test passed.");
} finally {
    chrome.close();
    server.close();
}
process.exit();
