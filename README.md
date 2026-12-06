<div align="center">

<img src="docs/icon.svg" width="96" alt="">

# Mealie Bulk Editor

### Select many Mealie recipes at once

**English** · [Deutsch](README.de.md)

[![Release](https://img.shields.io/github/v/release/JamDevLab/mealie-bulk-editor)](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue)](LICENSE)
[![CI](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml)

</div>

A browser extension for Chrome and Firefox that adds multi-select to the recipe overview of your self-hosted [Mealie](https://mealie.io) server. Select a few or a few hundred recipes and add or remove a category or tag, or delete them, without opening each recipe. Each recipe card's ⋮ menu also gets *Edit* and *Delete*, which Mealie hides in the overview.

![Mealie's recipe overview with three selected recipes and the action bar](docs/screenshots/en/overview.png)

## Features

- **Selection mode**: click *Select*, then click cards to select them, or *All loaded* for every card on the page. The selection is a list of recipes, so it stays while you scroll and even after reloading the page. Combined with Mealie's own filters, this tags all recipes without a category in a few clicks.
- **Tags and categories**: tick several at once and add or remove them for all selected recipes; recipes that already match are skipped, failures are listed by name.
- **Categories on the cards**: while selecting, each card shows its categories (in Mealie's primary colour, next to its tag chips, in one line so all cards keep the same height); optionally always.
- **Delete**: for all selected recipes after a confirmation that names them.
- **⋮ menu**: *Edit* and *Delete* on every recipe card.
- **Self-test**: the popup checks the connection, the token, the Mealie version and whether the recipe cards are recognised.
- **Tested against Mealie**: the CI runs the extension against a real Mealie in Docker, the pinned version and every week the newest one.
- **English and German**, following the browser language.

![The ⋮ menu of a recipe card with Edit and Delete](docs/screenshots/en/menu.png)

## Privacy

- No ads, no tracking, no analytics. The extension talks only to the Mealie server you configure.
- It runs only on your Mealie server's address and checks that address before every request, so the token never goes anywhere else.
- The API token is stored in the browser's local extension storage and is not synced.

## Quick start

1. Download `mealie-bulk-editor-X.Y.Z.xpi` (Firefox) or `.zip` (Chrome) from the [latest release](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest).
2. Install it (see below), open the extension's settings, enter your Mealie address and an API token (Mealie → Profile → API Tokens) and allow access to the server.
3. Reload your Mealie recipe overview, click *☑ Select* at the bottom right, select recipes and pick an action.

## Installation

**Firefox** (140 or newer): open the `.xpi` file in Firefox (drag it into the window or *Add-ons → ⚙ → Install Add-on From File*). The file is signed by Mozilla, so the extension stays installed.

**Chrome / Edge / Brave**: unzip the `.zip`, open `chrome://extensions`, enable *Developer mode*, click *Load unpacked* and choose the unzipped folder.

Check the download: `sha256sum -c SHA256SUMS.txt` (the file is attached to every release).

## Configuration

| Setting | Meaning |
|---|---|
| Mealie address | e.g. `http://mealie.local:9000`; the browser asks once for access to this server |
| API token | Mealie → Profile → API Tokens; best use a separate token for this extension |
| Always show categories | show the category chips on the cards also outside the selection mode |

![Popup with the self-test](docs/screenshots/en/popup.png)

## Limits

- *All loaded* selects the cards Mealie has loaded so far; scroll down to load more first.
- Changed tags show on the cards after reloading the page (categories update at once).
- The extension depends on Mealie's recipe links (`/g/<group>/r/<recipe>`) and its menu structure. A Mealie update can change them; the self-test and the weekly CI run are there to notice that early.

## Development

Requirements: Node.js 20 or newer (tests and scripts only, no npm packages), Google Chrome or Chromium for the smoke test and the graphics.

```sh
npm test               # unit tests of src/bulk.js
npm run screenshots    # smoke test of the content script on an imitation of Mealie's overview, writes the screenshots
MEALIE_URL=http://localhost:9000 npm run integration   # against a fresh Mealie only: it creates and deletes recipes
```

Load the folder itself as an unpacked extension (Chrome: *Load unpacked*, Firefox: `about:debugging` → *Load Temporary Add-on* → `manifest.json`); there is no build step.

### Graphics

```sh
npm run icons
npm run screenshots
npm run social
```

### Releasing

Bump the version in `manifest.json` and `package.json`, update both CHANGELOGs, tag `vX.Y.Z`. The release workflow runs the tests, builds the ZIP, signs the XPI on addons.mozilla.org (unlisted; needs the secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`) and publishes both with checksums. After testing a new Mealie version, raise `TESTED_VERSION` in `src/bulk.js`.

### Project structure

- `src/bulk.js`: pure logic (card detection, Mealie URLs, tag and category changes, task runner), tested in `test/`
- `src/content.js`: runs on the Mealie pages; selection mode, action bar, ⋮ menu
- `src/popup.*`: self-test; `src/options.*`: settings, registers the content script for the Mealie address
- `_locales/`: English and German texts
- `tools/`: integration test, smoke test and screenshots, icons, social preview

## Contributing

Issues and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Please report security issues privately as described in [SECURITY.md](SECURITY.md).

## AI assistance

This project was developed with the help of AI tools (Claude by Anthropic). The maintainer set the requirements, made the design decisions and reviewed and tested the results. The code is covered by automated tests but has not been independently audited.

## License

Mealie Bulk Editor is licensed under the [GNU Affero General Public License v3.0](LICENSE) or later (AGPL-3.0-or-later). Copyright (C) 2026 JamDevLab.

### Trademarks

Mealie is an independent open-source project. This extension is not affiliated with or endorsed by Mealie.
