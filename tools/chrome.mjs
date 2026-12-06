// Minimal headless Chrome driver over the DevTools protocol (CDP), no npm packages.
// Used by make-icons.mjs and make-screenshots.mjs. Profile lives in .tools/ (git-ignored).
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BROWSERS = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch() {
    const browser = BROWSERS.find(b => b && fs.existsSync(b));
    if (!browser) throw new Error("No Chrome/Chromium found (set the CHROME environment variable).");
    const profile = path.join(ROOT, ".tools", "chrome-tools");
    fs.mkdirSync(profile, { recursive: true });
    const port = 9300 + Math.floor(Math.random() * 500);
    const proc = spawn(browser, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
        "--no-first-run", "--disable-gpu", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
    process.on("exit", () => proc.kill());

    let targets; // up to 30 s: CI runners are sometimes slow to start Chrome
    for (let i = 0; i < 150 && !targets; i++) {
        try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
    }
    if (!targets) throw new Error("Chrome did not start");
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener("open", r));
    let id = 0;
    const pending = new Map();
    ws.addEventListener("message", m => {
        const d = JSON.parse(m.data);
        if (d.id && pending.has(d.id)) {
            const [res, rej] = pending.get(d.id);
            pending.delete(d.id);
            d.error ? rej(new Error(d.error.message)) : res(d.result);
        }
    });
    const cdp = (method, params = {}) => new Promise((res, rej) => {
        const n = ++id;
        pending.set(n, [res, rej]);
        ws.send(JSON.stringify({ id: n, method, params }));
    });
    await cdp("Page.enable");
    await cdp("Runtime.enable");

    return {
        cdp,
        sleep,
        async eval(expression) {
            const { result, exceptionDetails } = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
            if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
            return result.value;
        },
        async screenshot(file, width, height, scale = 1) {
            await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
            await sleep(300);
            const { data } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, Buffer.from(data, "base64"));
            console.log(`Wrote ${path.relative(ROOT, file)}`);
        },
        close: () => proc.kill(),
    };
}
