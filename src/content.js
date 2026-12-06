// Runs inside the Mealie pages (registered in the options for the configured Mealie address only).
// Adds a selection mode with an action bar to the recipe overview, and "Edit"/"Delete" to each card's ⋮ menu.
(async () => {
    // A content script can be injected twice (e.g. after the settings were saved again).
    if (globalThis.__mealieBulkEditor) return;
    globalThis.__mealieBulkEditor = true;

    const B = globalThis.MealieBulk;
    const msg = (key, subs) => chrome.i18n.getMessage(key, subs);

    const { mealieUrl, mealieToken } = await chrome.storage.local.get(["mealieUrl", "mealieToken"]);
    const base = B.normalizeBase(mealieUrl || "");
    // Security: only ever talk to the configured Mealie origin, so the token cannot reach another site.
    if (!base || !mealieToken || new URL(base).origin !== location.origin) return;

    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${mealieToken}` };
    async function call(path, options = {}) {
        const res = await fetch(B.api(base, path), { ...options, headers });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json().catch(() => null);
    }

    let selecting = false;
    const selected = new Set();
    const organizers = { categories: [], tags: [] };

    // --- Card decoration. Only data attributes on Mealie's elements: Vue keeps attributes it does not own.
    const style = document.createElement("style");
    style.textContent = `
        html[data-mbe-selecting] a[data-mbe-slug] { position: relative; outline: 2px dashed #e58325; outline-offset: -2px; }
        html[data-mbe-selecting] a[data-mbe-selected] { outline: 4px solid #e58325; outline-offset: -4px; }
        html[data-mbe-selecting] a[data-mbe-selected]::after {
            content: "✓"; position: absolute; z-index: 5; top: 6px; left: 6px; width: 26px; height: 26px;
            border-radius: 50%; background: #e58325; color: #fff; font: bold 16px/26px sans-serif; text-align: center;
        }`;
    document.head.append(style);

    let cardCount = 0;
    function decorate() {
        const slugs = new Set();
        for (const { el, slug } of B.findCards(document)) {
            slugs.add(slug);
            if (el.dataset.mbeSlug !== slug) el.dataset.mbeSlug = slug;
            el.toggleAttribute("data-mbe-selected", selected.has(slug));
        }
        cardCount = slugs.size;
        renderBar();
    }

    // --- Action bar in a shadow root, so Mealie's styles and ours do not mix.
    const host = document.createElement("div");
    host.id = "mealie-bulk-editor"; // the integration test finds the bar by this id
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
        <style>
            :host { all: initial; }
            * { box-sizing: border-box; font: 14px system-ui, sans-serif; }
            #open, #bar { position: fixed; z-index: 2147483000; bottom: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.3); }
            #open { right: 16px; }
            #bar { left: 50%; transform: translateX(-50%); width: min(620px, calc(100vw - 16px));
                   background: #fff; color: #222; border-radius: 10px; padding: 10px; }
            .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 6px; }
            .row:first-child { margin-top: 0; }
            #count { flex: 1; font-weight: 600; }
            select { flex: 1; min-width: 140px; padding: 6px; border-radius: 6px; border: 1px solid #bbb; background: inherit; color: inherit; }
            button { padding: 7px 12px; border: 0; border-radius: 6px; background: #e58325; color: #fff; cursor: pointer; }
            button.secondary { background: #e6e6e6; color: #222; }
            button.danger { background: #c62828; }
            button:disabled { opacity: .5; cursor: default; }
            #status:empty { display: none; }
            #status { margin-top: 8px; white-space: pre-line; }
            [hidden] { display: none !important; }
            @media (prefers-color-scheme: dark) {
                #bar { background: #2b2b2b; color: #eee; }
                button.secondary { background: #444; color: #eee; }
            }
        </style>
        <button id="open"></button>
        <div id="bar" role="region" hidden>
            <div class="row">
                <span id="count"></span>
                <button id="all" class="secondary"></button>
                <button id="none" class="secondary"></button>
                <button id="close" class="secondary">✕</button>
            </div>
            <div class="row">
                <select id="organizer"></select>
                <button id="add"></button>
                <button id="remove"></button>
                <button id="delete" class="danger"></button>
            </div>
            <div id="status" role="status"></div>
        </div>`;
    const $ = id => shadow.getElementById(id);
    $("open").textContent = msg("selectButton");
    $("all").textContent = msg("selectAll");
    $("none").textContent = msg("selectNone");
    $("close").title = msg("close");
    $("close").setAttribute("aria-label", msg("close"));
    $("add").textContent = msg("addButton");
    $("remove").textContent = msg("removeButton");
    $("delete").textContent = msg("deleteButton");
    $("bar").setAttribute("aria-label", msg("extName"));
    document.body.append(host);

    let busy = false;
    function renderBar() {
        $("open").hidden = selecting || cardCount === 0;
        $("bar").hidden = !selecting;
        $("count").textContent = msg("selectedCount", [String(selected.size), String(cardCount)]);
        for (const id of ["add", "remove", "delete"]) $(id).disabled = busy || selected.size === 0;
        $("add").disabled ||= !$("organizer").value;
        $("remove").disabled ||= !$("organizer").value;
    }

    function setStatus(text, withReload = false) {
        $("status").textContent = text;
        if (withReload) {
            const reload = document.createElement("button");
            reload.className = "secondary";
            reload.textContent = msg("reloadPage");
            reload.addEventListener("click", () => location.reload());
            $("status").append(" ", reload);
        }
    }

    async function loadOrganizers() {
        try {
            for (const kind of ["categories", "tags"]) {
                organizers[kind] = (await call(`organizers/${kind}?perPage=-1&orderBy=name&orderDirection=asc`)).items || [];
            }
        } catch (e) {
            setStatus(msg("organizersFailed", [e.message]));
        }
        const select = $("organizer");
        select.replaceChildren(new Option(msg("chooseOrganizer"), ""));
        for (const kind of ["categories", "tags"]) {
            const group = document.createElement("optgroup");
            group.label = msg(kind);
            for (const item of organizers[kind]) group.append(new Option(item.name, `${kind}:${item.id}`));
            select.append(group);
        }
    }

    function setSelecting(on) {
        selecting = on;
        document.documentElement.toggleAttribute("data-mbe-selecting", on);
        if (!on) selected.clear();
        setStatus("");
        decorate();
    }

    $("open").addEventListener("click", () => {
        setSelecting(true);
        loadOrganizers().then(renderBar);
    });
    $("close").addEventListener("click", () => setSelecting(false));
    $("all").addEventListener("click", () => {
        for (const { slug } of B.findCards(document)) selected.add(slug);
        decorate();
    });
    $("none").addEventListener("click", () => {
        selected.clear();
        decorate();
    });
    $("organizer").addEventListener("change", renderBar);

    // Summaries (name, tags, categories) of the chosen recipes, in a few list calls instead of one per recipe.
    async function summaries(slugs) {
        const found = [];
        for (const url of B.summaryUrls(base, slugs)) {
            const res = await fetch(url, { headers });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            found.push(...((await res.json()).items || []));
        }
        return found;
    }

    // Runs one task per recipe with progress, then shows a summary with the names that failed.
    async function runForSelection(task, summaryKey) {
        busy = true;
        renderBar();
        try {
            const slugs = [...selected];
            const recipes = await summaries(slugs);
            const missing = slugs.filter(s => !recipes.some(r => r.slug === s));
            const results = await B.runLimited(recipes, 4, task, (done, total) => setStatus(msg("working", [String(done), String(total)])));
            const changed = results.filter(r => r.ok && r.value !== "unchanged").length;
            const unchanged = results.filter(r => r.ok && r.value === "unchanged").length;
            const failed = [...results.filter(r => !r.ok).map(r => `${r.item.name} (${r.error.message})`), ...missing];
            let text = msg(summaryKey, [String(changed), String(unchanged), String(failed.length)]);
            if (failed.length) text += "\n" + msg("failedList", [failed.join(", ")]);
            setStatus(text, true);
            return failed.length === 0;
        } catch (e) {
            setStatus(`❌ ${e.message}`);
            return false;
        } finally {
            busy = false;
            renderBar();
        }
    }

    async function changeSelection(add) {
        const [kind, id] = $("organizer").value.split(":");
        const item = organizers[kind].find(o => o.id === id);
        if (!item) return;
        const field = B.FIELD[kind];
        await runForSelection(async recipe => {
            const next = B.changeOrganizers(recipe[field], item, add);
            if (!next) return "unchanged";
            await call(`recipes/${encodeURIComponent(recipe.slug)}`, { method: "PATCH", body: JSON.stringify({ [field]: next }) });
        }, "changeSummary");
    }
    $("add").addEventListener("click", () => changeSelection(true));
    $("remove").addEventListener("click", () => changeSelection(false));

    $("delete").addEventListener("click", async () => {
        const names = B.findCards(document).filter(c => selected.has(c.slug))
            .map(c => c.el.querySelector(".v-card-title, .v-list-item-title")?.textContent.trim() || c.slug);
        const unique = [...new Set(names)];
        const shown = unique.slice(0, 5).join("\n") + (unique.length > 5 ? "\n…" : "");
        if (!confirm(msg("confirmDelete", [String(selected.size), shown]))) return;
        const ok = await runForSelection(recipe => call(`recipes/${encodeURIComponent(recipe.slug)}`, { method: "DELETE" }), "deleteSummary");
        if (ok) location.reload();
    });

    // --- Clicks: in selection mode a click on a card selects it instead of opening the recipe.
    // Capture phase, so this runs before Vue's router link; buttons inside the card (⋮ menu) keep working.
    let menuFor = null;
    document.addEventListener("click", event => {
        // The marked card, not a tag chip link inside it.
        const card = event.target.closest?.("a[data-mbe-slug]");
        if (!card) return;
        const slug = card.dataset.mbeSlug;
        if (event.target.closest("button")) {
            menuFor = { slug, href: card.href, name: card.querySelector(".v-card-title, .v-list-item-title")?.textContent.trim() || slug, at: Date.now() };
            return;
        }
        if (!selecting) return;
        event.preventDefault();
        event.stopPropagation();
        if (selected.has(slug)) selected.delete(slug);
        else selected.add(slug);
        decorate();
    }, true);

    // --- "Edit" and "Delete" in the card's ⋮ menu, which Mealie hides in the overview.
    function extendMenu() {
        if (!menuFor || Date.now() - menuFor.at > 2000) return;
        const list = [...document.querySelectorAll(".v-overlay--active .v-list")].pop();
        const template = list?.querySelector(".v-list-item");
        if (!template || list.querySelector("[data-mbe-item]")) return;
        const target = menuFor;
        const item = (emoji, text, onClick) => {
            const el = template.cloneNode(true); // a copy without Vue's listeners
            el.dataset.mbeItem = "";
            el.removeAttribute("href");
            el.querySelector(".v-list-item__prepend")?.replaceChildren(Object.assign(document.createElement("span"), { textContent: emoji }));
            const title = el.querySelector(".v-list-item-title") || el;
            title.textContent = text;
            el.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();
                onClick();
            });
            return el;
        };
        list.prepend(
            item("✏️", msg("menuEdit"), () => location.assign(`${target.href.split("?")[0]}?edit=true`)),
            item("🗑️", msg("menuDelete"), async () => {
                if (!confirm(msg("confirmDelete", ["1", target.name]))) return;
                try {
                    await call(`recipes/${encodeURIComponent(target.slug)}`, { method: "DELETE" });
                    location.reload();
                } catch (e) {
                    alert(`❌ ${e.message}`);
                }
            }),
        );
    }

    // Mealie renders cards and menus at any time (infinite scroll, navigation): re-check once per frame.
    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            decorate();
            extendMenu();
        });
    }).observe(document.body, { childList: true, subtree: true });

    // Self-test for the popup: how many recipe cards this page shows.
    chrome.runtime.onMessage.addListener((message, sender, reply) => {
        if (message === "status") reply({ cards: cardCount });
    });

    decorate();
})();
