// Integration test against a real, fresh Mealie server (the CI starts one in Docker; never run it against
// your own server, it creates and deletes recipes). Usage: MEALIE_URL=http://localhost:9000 node tools/integration.mjs
// Drives the real content script in headless Chrome on Mealie's recipe overview, with a mocked chrome.* API.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { launch, ROOT } from "./chrome.mjs";

const base = process.env.MEALIE_URL || "http://localhost:9000";
const source = file => fs.readFileSync(path.join(ROOT, "src", file), "utf8");
const context = { URL };
vm.createContext(context);
vm.runInContext(source("bulk.js"), context);
const B = context.MealieBulk;

// Default admin of a fresh Mealie installation (Mealie docs: changeme@example.com / MyPassword).
const USER = "changeme@example.com";
const PASSWORD = "MyPassword";
const login = await fetch(`${base}/api/auth/token`, { method: "POST", body: new URLSearchParams({ username: USER, password: PASSWORD }) });
assert.ok(login.ok, `login failed: ${login.status}`);
const token = (await login.json()).access_token;
const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
async function call(apiPath, options = {}) {
    const res = await fetch(B.api(base, apiPath), { ...options, headers });
    if (!res.ok) throw new Error(`${options.method || "GET"} ${apiPath}: ${res.status} ${await res.text()}`);
    return res.json().catch(() => null);
}

const about = await call("app/about");
console.log(`Mealie ${about.version} (extension tested up to ${B.TESTED_VERSION})`);
const groupSlug = (await call("users/self")).groupSlug;
const tag = await call("organizers/tags", { method: "POST", body: JSON.stringify({ name: "CI Tag" }) });
const category = await call("organizers/categories", { method: "POST", body: JSON.stringify({ name: "CI Category" }) });
const slugs = [];
for (const name of ["CI Curry", "CI Soup", "CI Pasta"]) slugs.push(await call("recipes", { method: "POST", body: JSON.stringify({ name }) }));
const recipe = slug => call(`recipes/${slug}`);

// Same summaries call the content script uses.
const summaries = (await (await fetch(B.summaryUrls(base, slugs)[0], { headers })).json()).items;
assert.deepEqual(summaries.map(r => r.slug).sort(), [...slugs].sort(), "summaries by slug");
assert.ok(Array.isArray(summaries[0].tags) && Array.isArray(summaries[0].recipeCategory), "summaries carry tags and categories");

const messages = JSON.parse(fs.readFileSync(path.join(ROOT, "_locales/en/messages.json"), "utf8"));
const mock = `(() => {
    const messages = ${JSON.stringify(messages)};
    Object.defineProperty(window, "chrome", { configurable: true, value: {
        i18n: { getMessage: (key, subs = []) => (messages[key]?.message ?? "").replace(/\\$(\\d)/g, (_, n) => subs[n - 1] ?? "") },
        storage: { local: { get: async () => ({ mealieUrl: ${JSON.stringify(base)}, mealieToken: ${JSON.stringify(token)} }) } },
        runtime: { id: "test", onMessage: { addListener: () => {} } },
    } });
    window.confirm = () => true;
})();`;

const chrome = await launch();
async function waitFor(expression, what, ms = 30000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        try {
            if (await chrome.eval(expression)) return;
        } catch { /* page still loading */ }
        await chrome.sleep(250);
    }
    throw new Error(`Timed out waiting for: ${what}`);
}
async function inject() {
    await chrome.eval(mock);
    await chrome.eval(source("bulk.js"));
    await chrome.eval(source("content.js"));
    await waitFor(`!!document.getElementById("mealie-bulk-editor")`, "content script bar");
}
const bar = `document.getElementById("mealie-bulk-editor").shadowRoot`;
const clickCard = slug => chrome.eval(`(document.querySelector('a[data-mbe-slug="${slug}"]').firstElementChild || document.querySelector('a[data-mbe-slug="${slug}"]')).click()`);

try {
    await chrome.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    // Open the overview and log in through the form whenever Mealie shows /login instead. Right after a fresh
    // start Mealie sometimes sends the browser back to /login once more (session not stored yet).
    const ciCards = `[...document.querySelectorAll("a[href]")].filter(a => /\\/r\\/ci-/.test(a.getAttribute("href"))).length >= 3`;
    for (let attempt = 1; ; attempt++) {
        await chrome.cdp("Page.navigate", { url: `${base}/g/${groupSlug}` });
        await waitFor(`(${ciCards}) || !!document.querySelector("input[name=password]")`, "recipe cards or login form");
        if (await chrome.eval(ciCards)) break;
        if (attempt === 4) throw new Error("Still on the login page after 3 logins");
        await chrome.eval(`(() => {
            const set = (name, value) => {
                const el = document.querySelector("input[name=" + name + "]");
                el.value = value;
                el.dispatchEvent(new Event("input", { bubbles: true }));
            };
            set("username", ${JSON.stringify(USER)});
            set("password", ${JSON.stringify(PASSWORD)});
            document.querySelector("button[type=submit]").click();
        })()`);
        // A fresh Mealie sends the admin to a first-login setup page instead of /g/...; any page but /login means logged in.
        await waitFor(`location.pathname !== "/login"`, "login redirect");
    }
    await inject();
    const cards = await chrome.eval(`MealieBulk.findCards(document).map(c => c.slug)`);
    for (const slug of slugs) assert.ok(cards.includes(slug), `card detector finds ${slug} (found: ${cards})`);

    // Select two recipes, add the tag, then remove it again.
    await chrome.eval(`${bar}.getElementById("open").click()`);
    await waitFor(`${bar}.querySelectorAll("#picker input").length >= 2`, "categories and tags in the bar");
    await clickCard(slugs[0]);
    await clickCard(slugs[1]);
    assert.match(await chrome.eval(`${bar}.getElementById("count").textContent`), /^2 of /);
    assert.equal(await chrome.eval(`location.pathname`), `/g/${groupSlug}`, "selection click does not open the recipe");

    // Ticks exactly the given "kind:id" boxes in the category/tag picker.
    const choose = (...values) => chrome.eval(`${bar}.querySelectorAll("#picker input").forEach(box => {
        if (box.checked !== ${JSON.stringify(values)}.includes(box.value)) box.click();
    })`);
    const press = async (id, done) => {
        await chrome.eval(`${bar}.getElementById("${id}").click()`);
        await waitFor(`/${done}/.test(${bar}.getElementById("status").textContent)`, `${id} finished`);
        return chrome.eval(`${bar}.getElementById("status").textContent`);
    };

    await choose(`tags:${tag.id}`);
    assert.match(await press("add", "changed"), /2 changed, 0 already right, 0 failed/);
    assert.ok((await recipe(slugs[0])).tags.some(t => t.id === tag.id), "tag added to first recipe");
    assert.ok(!(await recipe(slugs[2])).tags.some(t => t.id === tag.id), "unselected recipe untouched");
    assert.match(await press("add", "changed"), /0 changed, 2 already right/);
    assert.match(await press("remove", "changed"), /2 changed/);
    assert.ok(!(await recipe(slugs[1])).tags.some(t => t.id === tag.id), "tag removed");

    await choose(`categories:${category.id}`);
    assert.match(await press("add", "changed"), /2 changed/);
    assert.ok((await recipe(slugs[1])).recipeCategory.some(c => c.id === category.id), "category added");

    // Delete the third recipe from the bar; the page reloads afterwards.
    await chrome.eval(`${bar}.getElementById("none").click()`);
    await clickCard(slugs[2]);
    await chrome.eval(`${bar}.getElementById("delete").click()`);
    await waitFor(`!document.getElementById("mealie-bulk-editor")`, "reload after delete");
    const gone = await fetch(B.api(base, `recipes/${slugs[2]}`), { headers });
    assert.equal(gone.status, 404, "recipe deleted");

    // The card's ⋮ menu gets "Edit" and "Delete".
    await waitFor(`!!document.querySelector('a[href$="/r/${slugs[1]}"] button')`, "cards after reload");
    await inject();
    await chrome.eval(`[...document.querySelector('a[data-mbe-slug="${slugs[1]}"]').querySelectorAll("button")].pop().click()`);
    await waitFor(`document.querySelectorAll("[data-mbe-item]").length === 2`, "Edit and Delete in the ⋮ menu");
    await chrome.eval(`[...document.querySelectorAll("[data-mbe-item]")][1].click()`);
    await waitFor(`!document.getElementById("mealie-bulk-editor")`, "reload after menu delete");
    assert.equal((await fetch(B.api(base, `recipes/${slugs[1]}`), { headers })).status, 404, "deleted from the menu");

    console.log("Integration test passed.");
} catch (e) {
    await chrome.screenshot(path.join(ROOT, ".tools", "integration-failure.png"), 1280, 900);
    throw e;
} finally {
    chrome.close();
}
process.exit();
