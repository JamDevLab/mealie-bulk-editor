// Renders icons/icon{16,48,128}.png from docs/icon.svg. Usage: node tools/make-icons.mjs
import fs from "node:fs";
import path from "node:path";
import { launch, ROOT } from "./chrome.mjs";

const svg = fs.readFileSync(path.join(ROOT, "docs/icon.svg"), "base64");
const chrome = await launch();
try {
    for (const size of [16, 48, 128]) {
        const html = `<html><body style="margin:0;background:transparent">
            <img src="data:image/svg+xml;base64,${svg}" width="${size}" height="${size}" style="display:block"></body></html>`;
        const { frameTree } = await chrome.cdp("Page.getFrameTree");
        await chrome.cdp("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
        await chrome.cdp("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
        await chrome.screenshot(path.join(ROOT, `icons/icon${size}.png`), size, size);
    }
} finally {
    chrome.close();
}
process.exit();
