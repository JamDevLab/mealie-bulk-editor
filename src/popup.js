// Self-test: is the extension configured, does Mealie answer, is its version tested, are cards recognised?
import { msg } from "./i18n.js";

const B = globalThis.MealieBulk;
const checks = document.getElementById("checks");
const openBtn = document.getElementById("open-mealie");
const settingsBtn = document.getElementById("settings");
settingsBtn.title = msg("settingsButton");
settingsBtn.setAttribute("aria-label", msg("settingsButton"));
settingsBtn.addEventListener("click", () => chrome.runtime.openOptionsPage());

const show = text => checks.append(Object.assign(document.createElement("li"), { textContent: text }));

async function selfTest() {
    const { mealieUrl, mealieToken } = await chrome.storage.local.get(["mealieUrl", "mealieToken"]);
    const base = B.normalizeBase(mealieUrl || "");
    if (!base || !mealieToken) return show(msg("notConfigured"));
    const headers = { Authorization: `Bearer ${mealieToken}` };

    try {
        const about = await (await fetch(B.api(base, "app/about"))).json();
        show(B.isTested(about.version) ? msg("versionOk", [about.version]) : msg("versionUntested", [about.version, B.TESTED_VERSION]));
        const self = await fetch(B.api(base, "users/self"), { headers });
        if (!self.ok) return show(msg("tokenInvalid", [String(self.status)]));
    } catch (e) {
        return show(msg("connectionFailed", [e.message]));
    }

    // The content script registration lives in the browser, not in the settings; reloading a temporary
    // add-on loses it. Register it again (no user gesture needed, the permission was granted before).
    const pattern = B.originPattern(base);
    const registered = await chrome.scripting.getRegisteredContentScripts({ ids: ["mealie"] });
    if (!registered.length) {
        if (!(await chrome.permissions.contains({ origins: [pattern] }))) return show(msg("noPermission"));
        await chrome.scripting.registerContentScripts([B.contentScript(pattern)]);
        show(msg("reregistered"));
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    // tab.url is only visible for sites the extension has access to, i.e. the Mealie server.
    if (!tab?.url || new URL(tab.url).origin !== new URL(base).origin) {
        show(msg("notOnMealie"));
        openBtn.hidden = false;
        openBtn.addEventListener("click", () => chrome.tabs.create({ url: base }));
        return;
    }
    try {
        const { cards } = await chrome.tabs.sendMessage(tab.id, "status");
        show(cards ? msg("cardsFound", [String(cards)]) : msg("noCardsFound"));
        // Same as the Select button in the overview: starts the selection mode there.
        const select = document.getElementById("select");
        select.hidden = !cards;
        select.addEventListener("click", async () => {
            await chrome.tabs.sendMessage(tab.id, "select");
            window.close();
        });
    } catch {
        show(msg("reloadMealie"));
    }
}

selfTest();
