// Runs inside the Mealie pages (registered in the options for the configured Mealie address only).
// Adds a selection mode with an editor panel to the recipe overview, category chips on the cards,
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
            content: ""; position: absolute; z-index: 5; top: 6px; left: 6px; width: 26px; height: 26px;
            border-radius: 50%; background: #e58325 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23fff' d='M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z'/%3E%3C/svg%3E") center / 18px no-repeat; /* mdiCheck */
        }
        [data-mbe-cats] { display: flex; flex-wrap: nowrap; overflow: hidden; gap: 4px; align-items: center; height: 28px; padding: 0 16px; box-sizing: content-box; }
        [data-mbe-cats] > * { flex: none; }
        [data-mbe-cats] .mbe-chip { display: inline-block; padding: 1px 8px; border-radius: 4px; background: #43a047; color: #fff; font-size: 12px; line-height: 20px; }`;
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
            let failed = false;
            try {
                for (const recipe of await summaries(batch)) categoriesBySlug.set(recipe.slug, recipe.recipeCategory || []);
            } catch {
                failed = true; // chips are a convenience: no message, just another try in 10 seconds
            }
            for (const slug of batch) {
                loading.delete(slug);
                if (!failed && !categoriesBySlug.has(slug)) categoriesBySlug.set(slug, []);
            }
            loadTimer = failed ? setTimeout(() => {
                loadTimer = null;
                decorate();
            }, 10000) : null;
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
                // Mealie's "success" green from the theme: differs from the tags' colour and from Mealie's orange, and
                // fits light and dark mode. "important" beats Vuetify's bg-* classes.
                chip.style.setProperty("background", "rgb(var(--v-theme-success, 67, 160, 71))", "important");
                chip.style.setProperty("color", "rgb(var(--v-theme-on-success, 255, 255, 255))", "important");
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

    // Material Design Icons (Apache-2.0), the icon set Mealie itself uses; 24x24 paths.
    const MDI = {
        select: "M19,19H5V5H15V3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V11H19M7.91,10.08L6.5,11.5L11,16L21,6L19.59,4.58L11,13.17L7.91,10.08Z",
        copy: "M2 12H4V17H20V12H22V17C22 18.11 21.11 19 20 19H4C2.9 19 2 18.11 2 17V12M12 15L17.55 9.54L16.13 8.13L13 11.25V2H11V11.25L7.88 8.13L6.46 9.55L12 15Z",
        add: "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
        remove: "M19,13H5V11H19V13Z",
        delete: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z",
        close: "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",
        collapse: "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z",
        expand: "M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z",
        drag: "M7,19V17H9V19H7M11,19V17H13V19H11M15,19V17H17V19H15M7,15V13H9V15H7M11,15V13H13V15H11M15,15V13H17V15H15M7,11V9H9V11H7M11,11V9H13V11H11M15,11V9H17V11H15M7,7V5H9V7H7M11,7V5H13V7H11M15,7V5H17V7H15Z",
        ok: "M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z",
        error: "M13,13H11V7H13M13,17H11V15H13M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z",
        info: "M13,9H11V7H13M13,17H11V11H13M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z",
    };
    function svgIcon(name) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        svg.classList.add("mdi", `mdi-${name}`);
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", MDI[name]);
        svg.append(path);
        return svg;
    }

    // --- Panel in a shadow root, so Mealie's styles and ours do not mix. Built top to bottom so it also
    // works narrow: header (drag, collapse, close), recipe selection, categories and tags, actions, status.
    const host = document.createElement("div");
    host.id = "mealie-bulk-editor"; // the integration test finds the panel by this id
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
        <style>
            :host { all: initial; color-scheme: light; --bg: #fff; --fg: #222; --muted: #666; --line: #ddd; --soft: #eee; }
            /* Dark when Mealie uses its dark theme (or, outside Mealie's app, when the system is dark). */
            :host([data-theme=dark]) { color-scheme: dark; --bg: #2b2b2b; --fg: #eee; --muted: #aaa; --line: #444; --soft: #3a3a3a; }
            @media (prefers-color-scheme: dark) {
                :host(:not([data-theme])) { color-scheme: dark; --bg: #2b2b2b; --fg: #eee; --muted: #aaa; --line: #444; --soft: #3a3a3a; }
            }
            * { box-sizing: border-box; font: 14px system-ui, sans-serif; }
            #open, #panel { position: fixed; z-index: 2147483000; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
            #open { right: 16px; top: 64px; } /* right edge and gap below the header: both GAP (16px) */
            #panel { left: 16px; bottom: 16px; width: 360px; min-width: 300px; min-height: 340px; /* below this the lists and buttons no longer fit */
                     max-width: calc(100vw - 16px); max-height: calc(100vh - 16px);
                     resize: both; overflow: hidden; display: flex; flex-direction: column;
                     background: var(--bg); color: var(--fg); border-radius: 10px; }
            #panel.placed { bottom: auto; }
            #panel.collapsed { height: auto !important; min-height: 0; resize: none; }
            #panel.collapsed > :not(.head) { display: none; }
            .head { display: flex; align-items: center; gap: 6px; padding: 8px 8px 8px 10px; cursor: move;
                    touch-action: none; user-select: none; border-bottom: 1px solid var(--line); }
            #panel.collapsed .head { border-bottom: 0; }
            .head strong { flex: 1; font-weight: 600; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
            #grip { color: var(--muted); font-size: 16px; }
            section { padding: 8px 10px; border-bottom: 1px solid var(--line); }
            .grow { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
            .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
            .row > button { flex: 1; }
            #count { margin: 0 0 6px; }
            #filter { width: 100%; padding: 6px 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); }
            #picker { flex: 1 1 auto; min-height: 60px; max-height: 38vh; overflow-y: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; }
            #panel.sized #picker { max-height: none; }
            #picker h3 { margin: 4px 0 2px; color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
            #picker label { display: flex; gap: 6px; align-items: center; padding: 2px 0; cursor: pointer; overflow-wrap: anywhere; }
            .picked { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: center; color: var(--muted); }
            input[type=checkbox] { accent-color: #e58325; margin: 0; flex: none; }
            button { padding: 7px 12px; border: 0; border-radius: 6px; background: #e58325; color: #fff; cursor: pointer; }
            button.secondary { background: var(--soft); color: var(--fg); }
            button.danger { background: #c62828; }
            button.link { padding: 0; background: none; color: #e58325; text-decoration: underline; }
            button.icon { padding: 2px 8px; background: none; color: var(--fg); font-size: 16px; }
            button:disabled { opacity: .45; cursor: default; }
            #delete { width: 100%; margin-top: 6px; }
            #status { padding: 8px 10px; white-space: pre-line; }
            #status:empty { display: none; }
            .mdi { width: 18px; height: 18px; fill: currentColor; flex: none; vertical-align: -4px; }
            button:not(.link) { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
            button.icon .mdi, #grip .mdi { width: 20px; height: 20px; }
            #status .mdi, button.link .mdi { margin-right: 4px; }
            #status .mdi-ok { color: #43a047; }
            #status .mdi-error { color: #e53935; }
            #status .mdi-info { color: var(--muted); }
            [hidden] { display: none !important; }
        </style>
        <button id="open"></button>
        <div id="panel" role="region" hidden>
            <div class="head">
                <span id="grip" aria-hidden="true"></span>
                <strong id="title"></strong>
                <button id="collapse" class="icon" aria-expanded="true"></button>
                <button id="close" class="icon"></button>
            </div>
            <section>
                <p id="count"></p>
                <div class="row">
                    <button id="all" class="secondary"></button>
                    <button id="none" class="secondary"></button>
                </div>
            </section>
            <section class="grow">
                <input id="filter" type="search" autocomplete="off">
                <div id="picker"></div>
                <div class="picked">
                    <span id="picked-count"></span>
                    <button id="clear-picks" class="link"></button>
                    <button id="copy" class="link"></button>
                </div>
            </section>
            <section>
                <div class="row">
                    <button id="add"></button>
                    <button id="remove"></button>
                </div>
                <button id="delete" class="danger"></button>
            </section>
            <div id="status" role="status"></div>
        </div>`;
    const $ = id => shadow.getElementById(id);
    const label = (id, icon, text) => $(id).replaceChildren(svgIcon(icon), text);
    label("open", "select", msg("selectButton"));
    $("grip").append(svgIcon("drag"));
    $("close").append(svgIcon("close"));
    $("all").textContent = msg("selectAll");
    $("none").textContent = msg("selectNone");
    for (const [id, key] of [["close", "close"], ["collapse", "collapse"]]) {
        $(id).title = msg(key);
        $(id).setAttribute("aria-label", msg(key));
    }
    $("filter").placeholder = msg("filterPlaceholder");
    $("filter").setAttribute("aria-label", msg("filterPlaceholder"));
    $("clear-picks").textContent = msg("clearPicks");
    label("copy", "copy", msg("copyButton"));
    $("copy").title = msg("copyHelp");
    label("add", "add", msg("addButton"));
    label("remove", "remove", msg("removeButton"));
    $("panel").setAttribute("aria-label", msg("extName"));
    document.body.append(host);

    // Position, size and collapsed state of the panel, remembered in this browser (localStorage of the Mealie
    // site). Drag the header to move it, the bottom right corner to resize it, double-click the header to reset.
    const LAYOUT = "mealieBulkEditor.layout";
    const panel = $("panel");
    const handle = panel.querySelector(".head");
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    function place(left, top) {
        panel.classList.add("placed");
        panel.style.left = `${clamp(left, 0, innerWidth - panel.offsetWidth)}px`;
        panel.style.top = `${clamp(top, 0, innerHeight - panel.offsetHeight)}px`;
    }
    function saveLayout() {
        try {
            const placed = panel.classList.contains("placed");
            localStorage.setItem(LAYOUT, JSON.stringify({
                left: placed ? parseFloat(panel.style.left) : null,
                top: placed ? parseFloat(panel.style.top) : null,
                width: panel.style.width || null,
                height: panel.style.height || null,
                collapsed: panel.classList.contains("collapsed"),
            }));
        } catch { /* storage blocked: the layout just is not remembered */ }
    }
    function setCollapsed(on) {
        panel.classList.toggle("collapsed", on);
        $("collapse").replaceChildren(svgIcon(on ? "expand" : "collapse"));
        $("collapse").setAttribute("aria-expanded", String(!on));
        const key = on ? "expand" : "collapse";
        $("collapse").title = msg(key);
        $("collapse").setAttribute("aria-label", msg(key));
    }
    function restoreLayout() {
        let layout = {};
        try {
            layout = JSON.parse(localStorage.getItem(LAYOUT)) || {};
        } catch { /* use the default layout */ }
        if (layout.width) panel.style.width = layout.width;
        if (layout.height) panel.style.height = layout.height;
        panel.classList.toggle("sized", Boolean(layout.height));
        setCollapsed(Boolean(layout.collapsed));
        if (layout.left != null) place(layout.left, layout.top);
    }
    handle.addEventListener("pointerdown", event => {
        if (event.target.closest("button")) return;
        const rect = panel.getBoundingClientRect();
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
        panel.classList.remove("placed", "sized");
        panel.removeAttribute("style");
        setCollapsed(false);
        try {
            localStorage.removeItem(LAYOUT);
        } catch { /* nothing stored */ }
    });
    $("collapse").addEventListener("click", () => {
        setCollapsed(!panel.classList.contains("collapsed"));
        saveLayout();
        renderBar();
    });
    // The native resize handle writes width/height into the style attribute; store them when the user lets go.
    panel.addEventListener("pointerup", () => {
        panel.classList.toggle("sized", Boolean(panel.style.height));
        saveLayout();
    });
    // Keep a moved panel inside the window when it grows or the window shrinks.
    const keepInside = () => {
        if (panel.classList.contains("placed")) place(parseFloat(panel.style.left), parseFloat(panel.style.top));
    };
    new ResizeObserver(keepInside).observe(panel);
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
        // Follow Mealie's own light/dark theme (Vuetify marks it on .v-application).
        const app = document.querySelector(".v-application");
        if (app) host.dataset.theme = app.classList.contains("v-theme--dark") ? "dark" : "light";
        $("open").hidden = selecting || cardCount === 0;
        // Top right below Mealie's header (next to "Log out"); the bottom right belongs to Mealie's "back to top" button.
        $("open").style.top = `${(document.querySelector(".v-app-bar")?.getBoundingClientRect().bottom ?? 48) + GAP}px`;
        panel.hidden = !selecting;
        $("title").textContent = panel.classList.contains("collapsed")
            ? msg("selectedShort", [String(selected.size)]) : msg("extName");
        $("count").textContent = msg("selectedCount", [String(selected.size), String(cardCount)]);
        const count = chosen().length;
        $("picked-count").textContent = msg("pickedCount", [String(count)]);
        $("clear-picks").hidden = count === 0;
        label("delete", "delete", msg("deleteButton", [String(selected.size)]));
        for (const id of ["copy", "add", "remove", "delete"]) $(id).disabled = busy || selected.size === 0;
        $("add").disabled ||= !count;
        $("remove").disabled ||= !count;
    }

    // kind ("ok", "error", "info") puts an icon in front; reload adds a reload button; brief hints disappear
    // after a few seconds so they do not cover the page.
    let statusTimer = null;
    function setStatus(text, { kind, reload: withReload = false, brief = false } = {}) {
        clearTimeout(statusTimer);
        if (brief) statusTimer = setTimeout(() => setStatus(""), 6000);
        $("status").textContent = text;
        if (kind && text) $("status").prepend(svgIcon(kind));
        if (withReload) {
            const reload = document.createElement("button");
            reload.className = "link";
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
            setStatus(msg("organizersFailed", [e.message]), { kind: "error" });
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
        applyFilter();
        renderBar();
    }

    // Typing in the filter narrows both lists; ticked entries stay visible so nothing is ticked unseen.
    function applyFilter() {
        const text = $("filter").value.trim().toLowerCase();
        for (const label of $("picker").querySelectorAll("label")) {
            label.hidden = Boolean(text) && !label.textContent.toLowerCase().includes(text) && !label.firstChild.checked;
        }
    }
    $("filter").addEventListener("input", applyFilter);

    function setPicks(values) {
        picks.clear();
        for (const value of values) picks.add(value);
        for (const box of $("picker").querySelectorAll("input")) box.checked = picks.has(box.value);
        applyFilter();
        renderBar();
    }
    $("clear-picks").addEventListener("click", () => setPicks([]));
    $("picker").addEventListener("change", event => {
        if (event.target.checked) picks.add(event.target.value);
        else picks.delete(event.target.value);
        renderBar();
    });

    // Ticks exactly the categories and tags that the selected recipes have, e.g. to copy them to other recipes.
    $("copy").addEventListener("click", async () => {
        try {
            const values = B.organizerValues(await summaries([...selected]));
            setPicks(values);
            setStatus(msg("copied", [String(values.length)]), { kind: "info", brief: true });
        } catch (e) {
            setStatus(e.message, { kind: "error" });
        }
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
        setStatus(""); // the previous result must not look like the result of this run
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
            setStatus(text, { kind: failed.length ? "error" : "ok", reload: true });
            return results;
        } catch (e) {
            setStatus(e.message, { kind: "error" });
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
            setStatus(e.message, { kind: "error" });
            return;
        }
        const allFound = recipes.length === selected.size;
        const names = recipes.map(r => r.name);
        // Browsers cut off very long dialogs, so many names share a line.
        const shown = names.join(names.length > 15 ? " • " : "\n");
        if (!confirm(msg("confirmDelete", [String(recipes.length), shown]))) return;
        const results = await runForSelection(recipe => call(`recipes/${encodeURIComponent(recipe.slug)}`, { method: "DELETE" }), "deleteSummary", recipes);
        for (const r of results) if (r.ok) selected.delete(r.item.slug);
        saveSelection();
        // The reload would wipe the message about recipes that failed or were not found.
        if (allFound && results.length && results.every(r => r.ok)) location.reload();
    });

    // --- Clicks: in selection mode a click on a card selects it instead of opening the recipe.
    // Capture phase, so this runs before Vue's router link; buttons inside the card (⋮ menu) keep working.
    let menuFor = null;
    document.addEventListener("click", event => {
        if (!alive()) return;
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
        delete: MDI.delete,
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
                    alert(e.message);
                }
            }),
        );
    }

    // After the extension is updated or reloaded, this old copy of the script stays in the page, but chrome.*
    // throws "Extension context invalidated". It then removes its panel and stops; the new copy takes over.
    let dead = false;
    function alive() {
        if (dead) return false;
        if (chrome.runtime?.id) return true;
        dead = true;
        observer.disconnect();
        host.remove();
        style.remove();
        return false;
    }

    // Mealie renders cards and menus at any time (infinite scroll, navigation): re-check once per frame.
    let queued = false;
    const observer = new MutationObserver(() => {
        if (queued || !alive()) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            decorate();
            extendMenu();
        });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Self-test for the popup: how many recipe cards this page shows.
    chrome.runtime.onMessage.addListener((message, sender, reply) => {
        if (message === "status") reply({ cards: cardCount });
        if (message === "select") {
            setSelecting(true);
            reply({});
        }
    });

    setSelecting(selecting);
})();
