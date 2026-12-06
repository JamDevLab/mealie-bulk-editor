import { msg } from "./i18n.js";

const B = globalThis.MealieBulk;
const urlEl = document.getElementById("url");
const tokenEl = document.getElementById("token");
const statusEl = document.getElementById("status");
const showCategoriesEl = document.getElementById("show-categories");

// storage.local, not sync: the token should not travel through browser sync.
chrome.storage.local.get(["mealieUrl", "mealieToken", "showCategories"]).then(({ mealieUrl, mealieToken, showCategories }) => {
    urlEl.value = mealieUrl || "";
    tokenEl.value = mealieToken || "";
    showCategoriesEl.checked = Boolean(showCategories);
});

document.getElementById("form").addEventListener("submit", event => {
    event.preventDefault();
    const base = B.normalizeBase(urlEl.value);
    if (!base) {
        statusEl.textContent = `❌ ${msg("invalidAddress")}`;
        return;
    }
    const pattern = B.originPattern(base);
    // permissions.request must run directly in the submit handler, before any await (Firefox drops the user gesture otherwise).
    chrome.permissions.request({ origins: [pattern] }).then(async granted => {
        await chrome.storage.local.set({ mealieUrl: base, mealieToken: tokenEl.value.trim(), showCategories: showCategoriesEl.checked });
        if (!granted) {
            statusEl.textContent = msg("savedNoPermission");
            return;
        }
        // The content script runs on the Mealie server only. The browser keeps this registration across restarts.
        await chrome.scripting.unregisterContentScripts({ ids: ["mealie"] }).catch(() => {});
        await chrome.scripting.registerContentScripts([B.contentScript(pattern)]);
        statusEl.textContent = msg("saved");
    });
});

// About line: version from the manifest, licence, copyright and a link to the source code.
{
    const source = Object.assign(document.createElement("a"), { href: "https://github.com/JamDevLab/mealie-bulk-editor", textContent: msg("sourceCode"), target: "_blank", rel: "noopener" });
    document.getElementById("about").append(`${msg("extName")} ${chrome.runtime.getManifest().version} · AGPL-3.0-or-later · Copyright (C) 2026 JamDevLab · `, source);
}
