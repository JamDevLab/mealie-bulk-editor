import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// src/bulk.js is a classic script (content scripts cannot be modules); run it in its own context.
const context = { URL };
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL("../src/bulk.js", import.meta.url), "utf8"), context);
const B = context.MealieBulk;
const plain = value => JSON.parse(JSON.stringify(value)); // objects from the vm context have other prototypes

test("normalizeBase accepts http(s) and strips trailing slashes", () => {
    assert.equal(B.normalizeBase(" http://mealie.local:9000/ "), "http://mealie.local:9000");
    assert.equal(B.normalizeBase("https://example.org/mealie//"), "https://example.org/mealie");
    assert.equal(B.normalizeBase("ftp://x"), null);
    assert.equal(B.normalizeBase("no url"), null);
    assert.equal(B.originPattern("http://mealie.local:9000"), "http://mealie.local/*");
    assert.equal(B.api("http://m:9000", "app/about"), "http://m:9000/api/app/about");
});

test("slugFromHref finds recipe links only", () => {
    assert.equal(B.slugFromHref("/g/home/r/potato-curry"), "potato-curry");
    assert.equal(B.slugFromHref("http://m:9000/g/home/r/potato-curry/"), "potato-curry");
    assert.equal(B.slugFromHref("/g/home/r/k%C3%A4se"), "käse");
    assert.equal(B.slugFromHref("/g/home/r/create"), null);
    assert.equal(B.slugFromHref("/g/home/r/curry/edit"), null);
    assert.equal(B.slugFromHref("/g/home?tags=curry"), null);
    assert.equal(B.slugFromHref("/g/home/cookbooks/x"), null);
});

test("findCards returns elements with their slugs", () => {
    const links = ["/g/home/r/a", "/g/home", "/g/home/r/b"].map(href => ({ getAttribute: () => href }));
    const root = { querySelectorAll: () => links };
    assert.deepEqual(plain(B.findCards(root).map(c => c.slug)), ["a", "b"]);
});

test("summaryUrls chunks slugs into queryFilter lists", () => {
    const slugs = Array.from({ length: 120 }, (_, i) => `r${i}`);
    const urls = B.summaryUrls("http://m:9000", slugs);
    assert.equal(urls.length, 3);
    const first = new URL(urls[0]);
    assert.equal(first.pathname, "/api/recipes");
    assert.equal(first.searchParams.get("perPage"), "50");
    assert.match(first.searchParams.get("queryFilter"), /^slug IN \["r0", "r1", .*"r49"\]$/);
    assert.equal(new URL(urls[2]).searchParams.get("perPage"), "20");
    assert.equal(new URL(B.summaryUrls("http://m", ['a"b'])[0]).searchParams.get("queryFilter"), 'slug IN ["ab"]');
});

test("changeOrganizers adds and removes by id, null when unchanged", () => {
    const curry = { id: "1", name: "Curry", slug: "curry" };
    const quick = { id: "2", name: "Quick", slug: "quick" };
    assert.deepEqual(plain(B.changeOrganizers([curry], quick, true)), [curry, quick]);
    assert.equal(B.changeOrganizers([curry], curry, true), null);
    assert.deepEqual(plain(B.changeOrganizers([curry, quick], curry, false)), [quick]);
    assert.equal(B.changeOrganizers([quick], curry, false), null);
    assert.deepEqual(plain(B.changeOrganizers(undefined, curry, true)), [curry]);
    assert.equal(B.FIELD.categories, "recipeCategory");
});

test("organizerPatch combines several categories and tags in one body", () => {
    const curry = { id: "t1", name: "Curry" };
    const winter = { id: "t2", name: "Winter" };
    const main = { id: "c1", name: "Main" };
    const recipe = { tags: [curry], recipeCategory: [] };
    const picked = [{ kind: "tags", item: curry }, { kind: "tags", item: winter }, { kind: "categories", item: main }];
    assert.deepEqual(plain(B.organizerPatch(recipe, picked, true)), { tags: [curry, winter], recipeCategory: [main] });
    assert.deepEqual(plain(B.organizerPatch(recipe, picked, false)), { tags: [] });
    assert.equal(B.organizerPatch({ tags: [curry, winter], recipeCategory: [main] }, picked, true), null);
});

test("organizerValues collects the categories and tags of all recipes once", () => {
    const recipes = [
        { tags: [{ id: "t1" }], recipeCategory: [{ id: "c1" }] },
        { tags: [{ id: "t1" }, { id: "t2" }] },
    ];
    assert.deepEqual(plain(B.organizerValues(recipes)), ["tags:t1", "categories:c1", "tags:t2"]);
    assert.deepEqual(plain(B.organizerValues([])), []);
});

test("runLimited keeps the limit, reports errors and progress", async () => {
    let running = 0;
    let peak = 0;
    const progress = [];
    const results = await B.runLimited([1, 2, 3, 4, 5, 6], 2, async n => {
        peak = Math.max(peak, ++running);
        await new Promise(r => setTimeout(r, 5));
        running--;
        if (n === 4) throw new Error("boom");
        return n * 10;
    }, done => progress.push(done));
    assert.equal(peak, 2);
    assert.deepEqual(plain(results.map(r => r.ok)), [true, true, true, false, true, true]);
    assert.equal(results[0].value, 10);
    assert.equal(results[3].error.message, "boom");
    assert.deepEqual(progress, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(plain(await B.runLimited([], 4, async () => {})), []);
});

test("isTested compares major.minor", () => {
    assert.equal(B.isTested("v3.31.0", "3.32"), true);
    assert.equal(B.isTested("3.32.5", "3.32"), true);
    assert.equal(B.isTested("v3.33.0", "3.32"), false);
    assert.equal(B.isTested("v4.0.0", "3.32"), false);
    assert.equal(B.isTested("v2.8.0", "3.32"), true);
    assert.equal(B.isTested("develop", "3.32"), false);
});

test("locales have the same keys and cover every key used in code", () => {
    const load = lang => JSON.parse(fs.readFileSync(new URL(`../_locales/${lang}/messages.json`, import.meta.url), "utf8"));
    const en = load("en");
    const de = load("de");
    assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
    const used = new Set();
    for (const file of fs.readdirSync(new URL("../src/", import.meta.url))) {
        const code = fs.readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
        for (const [, key] of code.matchAll(/(?:msg\(|data-i18n(?:-placeholder)?=)"(\w+)"/g)) used.add(key);
    }
    for (const key of ["categories", "tags"]) used.add(key); // msg(kind) in content.js
    for (const key of used) assert.ok(en[key], `missing message: ${key}`);
});

test("manifest and package versions match", () => {
    const manifest = JSON.parse(fs.readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
    const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    assert.equal(manifest.version, pkg.version);
});
