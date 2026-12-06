// Pure logic of the Mealie Bulk Editor: URLs, card detection, tag/category changes, a small task runner.
// A classic script, not an ES module: content scripts cannot use import. It defines globalThis.MealieBulk;
// the extension pages load it with <script>, the tests with node:vm, the CI with headless Chrome.
globalThis.MealieBulk = (() => {
    // Newest Mealie version (major.minor) this extension was tested against; newer ones get a warning.
    const TESTED_VERSION = "3.32";

    // "http://mealie.local:9000/" -> "http://mealie.local:9000"; null if it is not an http(s) address.
    function normalizeBase(input) {
        let url;
        try {
            url = new URL(String(input).trim());
        } catch {
            return null;
        }
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        return url.origin + url.pathname.replace(/\/+$/, "");
    }

    // Match pattern for permissions and the registered content script. No port: Firefox rejects ports.
    function originPattern(base) {
        const url = new URL(base);
        return `${url.protocol}//${url.hostname}/*`;
    }

    const api = (base, path) => `${base}/api/${path}`;

    // Registration of the content script for the Mealie origin; the browser keeps it across restarts.
    const contentScript = pattern => ({
        id: "mealie",
        matches: [pattern],
        js: ["src/bulk.js", "src/content.js"],
        runAt: "document_idle",
        persistAcrossSessions: true,
    });

    // Recipe slug from a card link like /g/home/r/potato-curry, else null.
    function slugFromHref(href) {
        let path;
        try {
            path = new URL(href, "http://x").pathname;
        } catch {
            return null;
        }
        const match = path.match(/\/g\/[^/]+\/r\/([^/]+)\/?$/);
        if (!match || match[1] === "create") return null;
        return decodeURIComponent(match[1]);
    }

    // All recipe cards (links to a recipe) below root, as [{ el, slug }].
    function findCards(root) {
        const cards = [];
        for (const el of root.querySelectorAll("a[href]")) {
            const slug = slugFromHref(el.getAttribute("href"));
            if (slug) cards.push({ el, slug });
        }
        return cards;
    }

    // Recipe summaries (with tags and categories) for many slugs, in chunks so the URL stays short.
    function summaryUrls(base, slugs, chunk = 50) {
        const urls = [];
        for (let i = 0; i < slugs.length; i += chunk) {
            const part = slugs.slice(i, i + chunk);
            const filter = `slug IN [${part.map(s => `"${s.replace(/"/g, "")}"`).join(", ")}]`;
            urls.push(api(base, `recipes?page=1&perPage=${part.length}&queryFilter=${encodeURIComponent(filter)}`));
        }
        return urls;
    }

    // Recipe field that holds each kind of organizer.
    const FIELD = { tags: "tags", categories: "recipeCategory" };

    // New organizer list with the item added or removed, or null if nothing changes.
    function changeOrganizers(list, item, add) {
        const current = list || [];
        const has = current.some(o => o.id === item.id);
        if (add === has) return null;
        return add ? [...current, item] : current.filter(o => o.id !== item.id);
    }

    // PATCH body for one recipe with every chosen category/tag ([{ kind, item }]) added or removed;
    // null if the recipe already matches.
    function organizerPatch(recipe, picked, add) {
        const patch = {};
        for (const { kind, item } of picked) {
            const field = FIELD[kind];
            const next = changeOrganizers(patch[field] ?? recipe[field], item, add);
            if (next) patch[field] = next;
        }
        return Object.keys(patch).length ? patch : null;
    }

    // All categories and tags of the given recipes as "kind:id" picker values (each one once).
    function organizerValues(recipes) {
        const values = new Set();
        for (const recipe of recipes) {
            for (const kind of Object.keys(FIELD)) {
                for (const item of recipe[FIELD[kind]] || []) values.add(`${kind}:${item.id}`);
            }
        }
        return [...values];
    }

    // Runs fn for every item, at most `limit` at a time, and never throws: returns [{ item, ok, value | error }].
    async function runLimited(items, limit, fn, onProgress = () => {}) {
        const results = new Array(items.length);
        let next = 0;
        let done = 0;
        async function worker() {
            while (next < items.length) {
                const i = next++;
                try {
                    results[i] = { item: items[i], ok: true, value: await fn(items[i]) };
                } catch (error) {
                    results[i] = { item: items[i], ok: false, error };
                }
                onProgress(++done, items.length);
            }
        }
        await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
        return results;
    }

    // True if the Mealie version (e.g. "v3.31.0") is not newer than TESTED_VERSION in major.minor.
    function isTested(version, tested = TESTED_VERSION) {
        const parse = v => String(v).replace(/^v/, "").split(".").map(Number);
        const [major, minor] = parse(version);
        const [testedMajor, testedMinor] = parse(tested);
        if (Number.isNaN(major) || Number.isNaN(minor)) return false;
        return major < testedMajor || (major === testedMajor && minor <= testedMinor);
    }

    return { TESTED_VERSION, normalizeBase, originPattern, api, contentScript, slugFromHref, findCards, summaryUrls, FIELD, changeOrganizers, organizerPatch, organizerValues, runLimited, isTested };
})();
