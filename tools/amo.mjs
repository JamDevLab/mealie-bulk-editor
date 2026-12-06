// Asks addons.mozilla.org about one version of this extension and downloads its signed file.
// Usage: node tools/amo.mjs status <version>             prints missing, unreviewed, public, disabled, ...
//        node tools/amo.mjs download <version> <out.xpi>  only works once Mozilla approved the version
// Needs AMO_JWT_ISSUER and AMO_JWT_SECRET (addons.mozilla.org > Developer Hub > Manage API Keys).
// API: https://mozilla.github.io/addons-server/topics/api/addons.html (version detail, "v" prefix = version number)
import crypto from "node:crypto";
import fs from "node:fs";

const [command, version, out] = process.argv.slice(2);
const { AMO_JWT_ISSUER: issuer, AMO_JWT_SECRET: secret } = process.env;
if (!issuer || !secret || !version || !(command === "status" || (command === "download" && out))) {
    console.error("Usage: node tools/amo.mjs status <version> | download <version> <out.xpi> (with AMO_JWT_ISSUER and AMO_JWT_SECRET set)");
    process.exit(2);
}
const guid = JSON.parse(fs.readFileSync("manifest.json", "utf8")).browser_specific_settings.gecko.id;

// A fresh token per request: Mozilla accepts at most five minutes between iat and exp.
function authorization() {
    const part = value => Buffer.from(JSON.stringify(value)).toString("base64url");
    const iat = Math.floor(Date.now() / 1000);
    const unsigned = `${part({ alg: "HS256", typ: "JWT" })}.${part({ iss: issuer, jti: crypto.randomUUID(), iat, exp: iat + 60 })}`;
    return { Authorization: `JWT ${unsigned}.${crypto.createHmac("sha256", secret).update(unsigned).digest("base64url")}` };
}

const res = await fetch(`https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(guid)}/versions/v${encodeURIComponent(version)}/`, { headers: authorization() });
if (res.status === 404 && command === "status") {
    console.log("missing"); // never submitted (or the add-on does not exist yet)
    process.exit(0);
}
if (!res.ok) throw new Error(`AMO API ${res.status}: ${await res.text()}`);
const file = (await res.json()).file;
if (command === "status") {
    console.log(file?.status ?? "missing");
    process.exit(0);
}

if (file?.status !== "public") throw new Error(`Mozilla has not approved ${version} yet (status: ${file?.status})`);
const download = await fetch(file.url, { headers: authorization() });
if (!download.ok) throw new Error(`Download ${download.status}: ${file.url}`);
const data = Buffer.from(await download.arrayBuffer());
const [algorithm, expected] = String(file.hash).split(":");
if (algorithm === "sha256" && crypto.createHash("sha256").update(data).digest("hex") !== expected) {
    throw new Error("The downloaded file does not match the hash from the API");
}
fs.writeFileSync(out, data);
console.log(`Wrote ${out} (${data.length} bytes)`);
