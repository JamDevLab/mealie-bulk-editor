// Runs inside the Mealie pages (registered in the options for the configured Mealie address only).
// Adds a selection mode with an action bar to the recipe overview, category chips on the cards,
// and "Edit"/"Delete" to each card's ⋮ menu.
(async () => {
    // A content script can be injected twice (e.g. after the settings were saved again).
    if (globalThis.__mealieBulkEditor) return;
    globalThis.__mealieBulkEditor = true;

    const B = globalThis.MealieBulk;
    const msg = (key, subs) => chrome.i18n.getMessage(key, subs);

    const settings = await chrome.storage.local.get(["mealieUrl", "mealieToken", "showCategories"]);
    const base = B.normalizeBase(settings.mealieUrl || "");
    // Security: only ever talk to the configured Mealie origin, so the token cannot reach another site.
    if (!base || !settings.mealieToken || new URL(base).origin !== location.origin) return;
    let showCategories = Boolean(settings.showCategories);
    chrome.storage.onChanged?.addListener(changes => {
        if (changes.showCategories) {
            showCategories = Boolean(changes.showCategories.newValue);
            decorate();
        }
    });

    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${settings.mealieToken}` };
    async function call(path, options = {}) {
        const res = await fetch(B.api(base, path), { ...options, headers });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json().catch(() => null);
    }

    // The selection is a list of slugs, independent of what Mealie currently renders; it also survives
    // reloading the page (sessionStorage of this tab).
    const STORE = "mealieBulkEditor.selected";
    let selected;
    try {
        selected = new Set(JSON.parse(sessionStorage.getItem(STORE)) || []);
    } catch {
        selected = new Set();
    }
    const saveSelection = () => {
        try {
            sessionStorage.setItem(STORE, JSON.stringify([...selected]));
        } catch { /* storage blocked: the selection just does not survive a reload */ }
    };
    let selecting = selected.size > 0;
    const organizers = { categories: [], tags: [] };
    const picks = new Set(); // "kind:id" of the chosen categories and tags

    // --- Card decoration. Data attributes on Mealie's elements, plus one chip row we own per card.
    const style = document.createElement("style");
    style.textContent = `
        html[data-mbe-selecting] a[data-mbe-slug] { position: relative; outline: 2px dashed #e58325; outline-offset: -2px; }
        html[data-mbe-selecting] a[data-mbe-selected] { outline: 4px solid #e58325; outline-offset: -4px; }
        html[data-mbe-selecting] a[data-mbe-selected]::after {
            content: "✓"; position: absolute; z-index: 5; top: 6px; left: 6px; width: 26px; height: 26px;
            border-radius: 50%; background: #e58325; color: #fff; font: bold 16px/26px sans-serif; text-align: center;
        }
        [data-mbe-cats] { display: flex; flex-wrap: nowrap; overflow: hidden; gap: 4px; height: 24px; padding: 2px 16px 0; box-sizing: content-box; }
        [data-mbe-cats] > * { flex: none; }
        [data-mbe-cats] .mbe-chip { display: inline-block; padding: 1px 8px; border-radius: 4px; background: #e58325; color: #fff; font-size: 12px; line-height: 20px; }`;
    document.head.append(style);

    // Categories per slug, loaded in batches for the cards on the page.
    const categoriesBySlug = new Map();
    const loading = new Set();
    let loadTimer = null;
    function loadCategories(slugs) {
        for (const slug of slugs) if (!categoriesBySlug.has(slug)) loading.add(slug);
        if (!loading.size || loadTimer) return;
        loadTimer = setTimeout(async () => {
            const batch = [...loading];
            try {
                for (const recipe of await summaries(batch)) categoriesBySlug.set(recipe.slug, recipe.recipeCategory || []);
            } catch { /* chips are a convenience; try again on the next change */ }
            for (const slug of batch) {
                loading.delete(slug);
                if (!categoriesBySlug.has(slug)) categoriesBySlug.set(slug, []);
            }
            loadTimer = null;
            decorate();
        }, 300);
    }

    // Category chips below the card title, styled like Mealie's own tag chips when the page has one.
    // The row is always there (also empty or still loading) and one line high, so all cards keep the same height.
    function renderChips(el, slug, show) {
        let row = el.querySelector(":scope [data-mbe-cats]");
        if (!show) {
            row?.remove();
            return;
        }
        const cats = categoriesBySlug.get(slug) || [];
        const key = cats.map(c => c.id).join(",") || "-";
        if (row?.dataset.mbeCats === key) return;
        const title = el.querySelector(".v-card-title, .v-list-item-title");
        if (!title) return;
        row?.remove();
        row = document.createElement("div");
        row.dataset.mbeCats = key;
        row.title = cats.map(c => c.name).join(", ");
        const template = document.querySelector(".recipe-card-tags .v-chip");
        for (const cat of cats) {
            let chip;
            if (template) {
                chip = template.cloneNode(true);
                chip.removeAttribute("href");
                chip.classList.remove("mr-1", "mt-1");
                const content = chip.querySelector(".v-chip__content") || chip;
                content.textContent = cat.name;
                // Mealie's primary colour instead of the tags' accent colour, from the theme, so it fits light and
                // dark mode. "important" beats Vuetify's bg-* classes.
                chip.style.setProperty("background", "rgb(var(--v-theme-primary, 229, 131, 37))", "important");
                chip.style.setProperty("color", "rgb(var(--v-theme-on-primary, 255, 255, 255))", "important");
            } else {
                chip = Object.assign(document.createElement("span"), { className: "mbe-chip", textContent: cat.name });
            }
            row.append(chip);
        }
        title.after(row);
    }

    let cardCount = 0;
    function decorate() {
        const slugs = new Set();
        const cards = B.findCards(document);
        const show = showCategories || selecting;
        for (const { el, slug } of cards) {
            slugs.add(slug);
            if (el.dataset.mbeSlug !== slug) el.dataset.mbeSlug = slug;
            if (el.hasAttribute("data-mbe-selected") !== selected.has(slug)) el.toggleAttribute("data-mbe-selected", selected.has(slug));
            renderChips(el, slug, show);
        }
        if (show) loadCategories(slugs);
        cardCount = slugs.size;
        renderBar();
    }

    // --- Action bar in a shadow root, so Mealie's styles and ours do not mix.
    const host = document.createElement("div");
    host.id = "mealie-bulk-editor"; // the integration test finds the bar by this id
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
        <style>
            :host { all: initial; color-scheme: light dark; }
            * { box-sizing: border-box; font: 14px system-ui, sans-serif; }
            #open, #bar { position: fixed; z-index: 2147483000; box-shadow: 0 6px 24px rgba(0,0,0,.3); }
            #open { right: 16px; top: 64px; } /* right edge and gap below the header: both GAP (16px) */
            /* Native resize handle at the bottom right; the first row is the drag handle. */
            #bar { left: 50%; bottom: 16px; transform: translateX(-50%); width: min(780px, calc(100vw - 16px));
                   min-width: 320px; min-height: 110px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px);
                   resize: both; overflow: auto; display: flex; flex-direction: column;
                   background: #fff; color: #222; border-radius: 10px; padding: 10px; }
            #bar.placed { transform: none; bottom: auto; }
            #bar.sized #picker { flex: 1 1 auto; max-height: none; }
            .row:first-child { cursor: move; touch-action: none; user-select: none; }
            #grip { opacity: .5; font-size: 16px; }
            .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 6px; }
            .row:first-child { margin-top: 0; }
            #count { flex: 1; font-weight: 600; }
            #pick { flex: 1; min-width: 160px; text-align: left; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
            #picker { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; padding: 8px;
                      border: 1px solid #ccc; border-radius: 8px; max-height: 40vh; overflow-y: auto; }
            #clear-picks { grid-column: 1 / -1; justify-self: start; padding: 4px 10px; }
            #picker h3 { margin: 0 0 4px; font-weight: 600; }
            #picker label { display: flex; gap: 6px; align-items: center; padding: 2px 0; cursor: pointer; }
            input[type=checkbox] { accent-color: #e58325; margin: 0; }
            button { padding: 7px 12px; border: 0; border-radius: 6px; background: #e58325; color: #fff; cursor: pointer; }
            button.secondary { background: #e6e6e6; color: #222; }
            button.danger { background: #c62828; }
            button:disabled { opacity: .5; cursor: default; }
            #status:empty { display: none; }
            #status { margin-top: 8px; white-space: pre-line; }
            [hidden] { display: none !important; }
            @media (prefers-color-scheme: dark) {
                #bar { background: #2b2b2b; color: #eee; }
                #picker { border-color: #555; }
                button.secondary { background: #444; color: #eee; }
            }
        </style>
        <button id="open"></button>
        <div id="bar" role="region" hidden>
            <div class="row">
                <span id="grip" aria-hidden="true">⠿</span>
                <span id="count"></span>
                <button id="all" class="secondary"></button>
                <button id="none" class="secondary"></button>
                <button id="close" class="secondary">✕</button>
            </div>
            <div class="row">
                <button id="pick" class="secondary" aria-expanded="false" aria-controls="picker"></button>
                <button id="copy" class="secondary"></button>
                <button id="add"></button>
                <button id="remove"></button>
                <button id="delete" class="danger"></button>
            </div>
            <div id="picker" hidden><button id="clear-picks" class="secondary"></button></div>
            <div id="status" role="status"></div>
        </div>`;
    const $ = id => shadow.getElementById(id);
    $("open").textContent = msg("selectButton");
    $("all").textContent = msg("selectAll");
    $("none").textContent = msg("selectNone");
    $("close").title = msg("close");
    $("close").setAttribute("aria-label", msg("close"));
    $("copy").textContent = msg("copyButton");
    const clearPicks = $("clear-picks"); // kept as a reference: rebuilding the picker detaches it for a moment
    clearPicks.textContent = msg("clearPicks");
    $("copy").title = msg("copyHelp");
    $("add").textContent = msg("addButton");
    $("remove").textContent = msg("removeButton");
    $("delete").textContent = msg("deleteButton");
    $("bar").setAttribute("aria-label", msg("extName"));
    document.body.append(host);

    // Position and size of the bar, remembered in this browser (localStorage of the Mealie site).
    // Drag the first row to move it, the bottom right corner to resize it, double-click the first row to reset.
    const LAYOUT = "mealieBulkEditor.layout";
    const barEl = $("bar");
    const handle = barEl.querySelector(".row");
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    function place(left, top) {
        barEl.classList.add("placed");
        barEl.style.left = `${clamp(left, 0, innerWidth - barEl.offsetWidth)}px`;
        barEl.style.top = `${clamp(top, 0, innerHeight - barEl.offsetHeight)}px`;
    }
    function saveLayout() {
        try {
            const placed = barEl.classList.contains("placed");
            localStorage.setItem(LAYOUT, JSON.stringify({
                left: placed ? parseFloat(barEl.style.left) : null,
                top: placed ? parseFloat(barEl.style.top) : null,
                width: barEl.style.width || null,
                height: barEl.style.height || null,
            }));
        } catch { /* storage blocked: the layout just is not remembered */ }
    }
    function restoreLayout() {
        let layout = {};
        try {
            layout = JSON.parse(localStorage.getItem(LAYOUT)) || {};
        } catch { /* use the default layout */ }
        if (layout.width) barEl.style.width = layout.width;
        if (layout.height) barEl.style.height = layout.height;
        barEl.classList.toggle("sized", Boolean(layout.height));
        if (layout.left != null) place(layout.left, layout.top);
    }
    handle.addEventListener("pointerdown", event => {
        if (event.target.closest("button")) return;
        const rect = barEl.getBoundingClientRect();
        const dx = event.clientX - rect.left;
        const dy = event.clientY - rect.top;
        handle.setPointerCapture(event.pointerId);
        const move = e => place(e.clientX - dx, e.clientY - dy);
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", () => {
            handle.removeEventListener("pointermove", move);
            saveLayout();
        }, { once: true });
    });
    handle.addEventListener("dblclick", event => {
        if (event.target.closest("button")) return;
        barEl.classList.remove("placed", "sized");
        barEl.removeAttribute("style");
        try {
            localStorage.removeItem(LAYOUT);
        } catch { /* nothing stored */ }
    });
    // The native resize handle writes width/height into the style attribute; store them when the user lets go.
    barEl.addEventListener("pointerup", () => {
        barEl.classList.toggle("sized", Boolean(barEl.style.height));
        saveLayout();
    });
    // Keep a moved bar inside the window when it grows (picker opened) or the window shrinks.
    const keepInside = () => {
        if (barEl.classList.contains("placed")) place(parseFloat(barEl.style.left), parseFloat(barEl.style.top));
    };
    new ResizeObserver(keepInside).observe(barEl);
    addEventListener("resize", keepInside);
    restoreLayout();

    // The chosen categories and tags as [{ kind, item }].
    const chosen = () => [...picks].map(value => {
        const [kind, id] = value.split(":");
        return { kind, item: organizers[kind].find(o => o.id === id) };
    }).filter(p => p.item);

    const GAP = 16; // same distance to Mealie's header above and to the window edge on the right
    let busy = false;
    function renderBar() {
        $("open").hidden = selecting || cardCount === 0;
        // Top right below Mealie's header (next to "Log out"); the bottom right belongs to Mealie's "back to top" button.
        $("open").style.top = `${(document.querySelector(".v-app-bar")?.getBoundingClientRect().bottom ?? 48) + GAP}px`;
        $("bar").hidden = !selecting;
        $("count").textContent = msg("selectedCount", [String(selected.size), String(cardCount)]);
        const names = chosen().map(p => p.item.name);
        $("pick").textContent = (names.length ? names.join(", ") : msg("chooseOrganizer")) + " ▾";
        for (const id of ["copy", "add", "remove", "delete"]) $(id).disabled = busy || selected.size === 0;
        clearPicks.disabled = !names.length;
        $("add").disabled ||= !names.length;
        $("remove").disabled ||= !names.length;
    }

    // withReload adds a reload button; brief hints disappear after a few seconds so they do not cover the page.
    let statusTimer = null;
    function setStatus(text, withReload = false, brief = false) {
        clearTimeout(statusTimer);
        if (brief) statusTimer = setTimeout(() => setStatus(""), 6000);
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
        $("picker").replaceChildren(...["categories", "tags"].map(kind => {
            const column = document.createElement("div");
            column.append(Object.assign(document.createElement("h3"), { textContent: msg(kind) }));
            for (const item of organizers[kind]) {
                const box = Object.assign(document.createElement("input"), { type: "checkbox", value: `${kind}:${item.id}` });
                box.checked = picks.has(box.value);
                const label = document.createElement("label");
                label.append(box, item.name);
                column.append(label);
            }
            return column;
        }));
        $("picker").prepend(clearPicks);
        renderBar();
    }

    clearPicks.addEventListener("click", () => {
        picks.clear();
        for (const box of $("picker").querySelectorAll("input")) box.checked = false;
        renderBar();
    });
    $("picker").addEventListener("change", event => {
        if (event.target.checked) picks.add(event.target.value);
        else picks.delete(event.target.value);
        renderBar();
    });
    $("pick").addEventListener("click", () => {
        $("picker").hidden = !$("picker").hidden;
        $("pick").setAttribute("aria-expanded", String(!$("picker").hidden));
    });

    // Ticks exactly the categories and tags that the selected recipes have, e.g. to copy them to other recipes.
    $("copy").addEventListener("click", async () => {
        try {
            const values = B.organizerValues(await summaries([...selected]));
            picks.clear();
            for (const value of values) picks.add(value);
            for (const box of $("picker").querySelectorAll("input")) box.checked = picks.has(box.value);
            $("picker").hidden = false;
            $("pick").setAttribute("aria-expanded", "true");
            setStatus(msg("copied", [String(values.length)]), false, true);
        } catch (e) {
            setStatus(`❌ ${e.message}`);
        }
        renderBar();
    });

    function setSelecting(on) {
        selecting = on;
        document.documentElement.toggleAttribute("data-mbe-selecting", on);
        if (!on) {
            selected.clear();
            saveSelection();
        } else if (!organizers.categories.length && !organizers.tags.length) {
            loadOrganizers();
        }
        setStatus("");
        decorate();
    }

    $("open").addEventListener("click", () => setSelecting(true));
    $("close").addEventListener("click", () => setSelecting(false));
    $("all").addEventListener("click", () => {
        for (const { slug } of B.findCards(document)) selected.add(slug);
        saveSelection();
        decorate();
    });
    $("none").addEventListener("click", () => {
        selected.clear();
        saveSelection();
        decorate();
    });

    // Summaries (name, tags, categories) of many recipes, in a few list calls instead of one per recipe.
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
    async function runForSelection(task, summaryKey, recipes) {
        busy = true;
        renderBar();
        try {
            const slugs = [...selected];
            recipes ??= await summaries(slugs);
            const missing = slugs.filter(s => !recipes.some(r => r.slug === s));
            const results = await B.runLimited(recipes, 4, task, (done, total) => setStatus(msg("working", [String(done), String(total)])));
            const changed = results.filter(r => r.ok && r.value !== "unchanged").length;
            const unchanged = results.filter(r => r.ok && r.value === "unchanged").length;
            const failed = [...results.filter(r => !r.ok).map(r => `${r.item.name} (${r.error.message})`), ...missing];
            let text = msg(summaryKey, [String(changed), String(unchanged), String(failed.length)]);
            if (failed.length) text += "\n" + msg("failedList", [failed.join(", ")]);
            setStatus(text, true);
            return results;
        } catch (e) {
            setStatus(`❌ ${e.message}`);
            return [];
        } finally {
            busy = false;
            renderBar();
        }
    }

    async function changeSelection(add) {
        const picked = chosen();
        if (!picked.length) return;
        await runForSelection(async recipe => {
            const patch = B.organizerPatch(recipe, picked, add);
            if (!patch) return "unchanged";
            await call(`recipes/${encodeURIComponent(recipe.slug)}`, { method: "PATCH", body: JSON.stringify(patch) });
            if (patch.recipeCategory) categoriesBySlug.set(recipe.slug, patch.recipeCategory); // chips update at once
        }, "changeSummary");
        decorate();
    }
    $("add").addEventListener("click", () => changeSelection(true));
    $("remove").addEventListener("click", () => changeSelection(false));

    $("delete").addEventListener("click", async () => {
        let recipes;
        try {
            recipes = await summaries([...selected]);
        } catch (e) {
            setStatus(`❌ ${e.message}`);
            return;
        }
        const names = recipes.map(r => r.name);
        const shown = names.slice(0, 5).join("\n") + (names.length > 5 ? "\n…" : "");
        if (!confirm(msg("confirmDelete", [String(recipes.length), shown]))) return;
        const results = await runForSelection(recipe => call(`recipes/${encodeURIComponent(recipe.slug)}`, { method: "DELETE" }), "deleteSummary", recipes);
        for (const r of results) if (r.ok) selected.delete(r.item.slug);
        saveSelection();
        if (results.length && results.every(r => r.ok)) location.reload();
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
        saveSelection();
        decorate();
    }, true);

    // --- "Edit" and "Delete" in the card's ⋮ menu, which Mealie hides in the overview.
    // Same Material Design icons Mealie uses for these actions (mdiSquareEditOutline, mdiDelete).
    const ICONS = {
        edit: "M5,3C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19H5V5H12V3H5M17.78,4C17.61,4 17.43,4.07 17.3,4.2L16.08,5.41L18.58,7.91L19.8,6.7C20.06,6.44 20.06,6 19.8,5.75L18.25,4.2C18.12,4.07 17.95,4 17.78,4M15.37,6.12L8,13.5V16H10.5L17.87,8.62L15.37,6.12Z",
        delete: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z",
    };
    function extendMenu() {
        if (!menuFor || Date.now() - menuFor.at > 2000) return;
        const list = [...document.querySelectorAll(".v-overlay--active .v-list")].pop();
        const template = list?.querySelector(".v-list-item");
        if (!template || list.querySelector("[data-mbe-item]")) return;
        const target = menuFor;
        const item = (icon, text, onClick) => {
            const el = template.cloneNode(true); // a copy of Mealie's own item, without Vue's listeners
            el.dataset.mbeItem = "";
            el.removeAttribute("href");
            const path = el.querySelector(".v-list-item__prepend svg path");
            if (path) path.setAttribute("d", ICONS[icon]);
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
            item("edit", msg("menuEdit"), () => location.assign(`${target.href.split("?")[0]}?edit=true`)),
            item("delete", msg("menuDelete"), async () => {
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

    setSelecting(selecting);
})();
