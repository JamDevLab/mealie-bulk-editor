<div align="center">

<img src="docs/icon.svg" width="96" alt="">

# Mealie Bulk Editor

### Select many Mealie recipes at once

**English** · [Deutsch](README.de.md)

[![Release](https://img.shields.io/github/v/release/JamDevLab/mealie-bulk-editor)](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue)](LICENSE)
[![CI](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml)

</div>

A browser extension for Chrome and Firefox that adds multi-select to the recipe overview of your self-hosted [Mealie](https://mealie.io) server. Select a few or a few hundred recipes and add or remove categories and tags, or delete them, without opening each recipe. Each recipe card's ⋮ menu also gets *Edit* and *Delete*, which Mealie hides in the overview.

![Mealie's recipe overview with three selected recipes and the editor panel](docs/screenshots/en/overview.png)

## Features

- Click *Select* at the top right of the overview, below *Log out*, then click cards to select them, or *All loaded* for every card on the page. The selection is a list of recipe slugs, so it stays while Mealie redraws the page during scrolling and even survives a reload. Together with Mealie's own filters you can, for example, give all recipes without a category one in a few clicks.
- Tick several categories and tags at once and add them to, or remove them from, all selected recipes. Recipes that already match are skipped, and failures are listed by recipe name. A filter field above the lists finds an entry quickly, even with hundreds of tags. *Take over from selected recipes* ticks the categories and tags that the selected recipes already have, so you can copy them from one recipe (or several) to others. *reset* removes all ticks at once.
- While you select, every card shows its categories under the title, as chips of the same shape as the tags but in green, so you can tell them apart. The row is one line high, so all cards keep the same height. In the settings you can show the categories all the time.
- The panel starts at the bottom left. You can drag it by its header, resize it at its bottom right corner, and collapse it with *–* so only the header with the number of selected recipes is left. The browser remembers position, size and collapsed state; a double-click on the header resets them.
- *Delete* removes all selected recipes after a confirmation that lists their names.
- The ⋮ menu of every recipe card gets *Edit* and *Delete*, in Mealie's own menu style.
- The popup runs a self-test: connection, token, Mealie version and how many recipe cards it recognises on the page.
- The CI tests the extension against a real Mealie in Docker, both the pinned version and, every week, the newest one.
- The texts are in English or German, depending on the browser language.

![The ⋮ menu of a recipe card with Edit and Delete](docs/screenshots/en/menu.png)

## Privacy

- No ads, no tracking, no analytics. The extension talks only to the Mealie server you configure.
- It runs only on your Mealie server's address and checks that address before every request, so the token never goes anywhere else.
- The API token stays in the browser's local extension storage and is not synced.

## Quick start

1. Install the extension in Firefox or Chrome (see [Installation](#installation)).
2. Create an API token in Mealie and enter it with your Mealie address in the extension's settings (see [Setup](#setup)).
3. Reload your Mealie recipe overview, click *Select* at the top right, select recipes and choose an action.

## Installation

Download the newest version from the [releases page](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest): `mealie-bulk-editor-X.Y.Z.xpi` for Firefox, `mealie-bulk-editor-X.Y.Z.zip` for Chrome, Edge and Brave. To check the download, put `SHA256SUMS.txt` from the same release next to it and run `sha256sum -c SHA256SUMS.txt`.

### Firefox (version 140 or newer)

1. Open `about:addons` in Firefox.
2. Click the gear icon and choose *Install Add-on From File…*, then select the `.xpi` file. Dragging the file into a Firefox window works too.
3. Confirm with *Add*.
4. Optional: click the puzzle icon in the toolbar, then the gear next to *Mealie Bulk Editor*, and choose *Pin to Toolbar*.

Mozilla signed the file, so the extension stays installed after a restart. For an update, install the new `.xpi` the same way. A new release sometimes shows the `.xpi` a few hours later than the ZIP, because it waits for Mozilla's signature.

### Chrome, Edge and Brave

Chrome only installs extensions from its store without asking, so this one is loaded as an "unpacked" extension:

1. Unzip the `.zip` into a folder you keep, for example `Documents/mealie-bulk-editor`. The browser loads the extension from this folder; if you delete it, the extension is gone.
2. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
3. Switch on *Developer mode* at the top right.
4. Click *Load unpacked* and choose the unzipped folder (the one with `manifest.json` in it).
5. Optional: click the puzzle icon in the toolbar and pin the extension.

For an update, replace the folder's contents with the new `.zip`, click the reload arrow on the extension's card in `chrome://extensions` and open the extension's popup once; it sets the extension up on your Mealie page again if needed. Your settings stay.

## Setup

1. In Mealie, open your profile (click your avatar), go to *API Tokens*, enter a name such as `Bulk Editor` and click *Generate*. Copy the token right away; Mealie shows it only once. A separate token for this extension lets you revoke it without affecting anything else.
2. Click the extension icon, then the gear ⚙ at the top right (or in Firefox: `about:addons` → the extension → *Settings*).
3. Enter your Mealie address exactly as it appears in the browser's address bar, for example `http://mealie.local:9000`, and paste the token.
4. Click *Save*. The browser asks whether the extension may access this address; allow it, or the extension cannot run on your Mealie pages.
5. Reload the Mealie page. The *Select* button appears at the top right of the recipe overview, below *Log out*.

| Setting | Meaning |
|---|---|
| Mealie address | e.g. `http://mealie.local:9000` |
| API token | from Mealie → profile → API Tokens |
| Always show categories | show the category chips on the cards also outside the selection mode |

Before the first bulk change, try it on two or three test recipes and make a Mealie backup (Mealie → Admin Settings → Backups). Deleted recipes cannot be restored from the extension.

![Popup with the self-test](docs/screenshots/en/popup.png)

## Limits

- *All loaded* selects the cards Mealie has loaded so far; scroll down first to load more.
- Changed tags show on the cards after reloading the page. Categories update at once.
- The extension depends on Mealie's recipe links (`/g/<group>/r/<recipe>`) and its menu structure. A Mealie update can change them; the self-test and the weekly CI run are meant to notice that early.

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

Bump the version in `manifest.json` and `package.json`, update both CHANGELOGs, tag `vX.Y.Z`. The release workflow runs the tests and publishes the ZIP with checksums right away. Then `firefox-xpi.yml` submits the same files to addons.mozilla.org (unlisted; needs the secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`), waits up to almost six hours and attaches the signed XPI. If Mozilla takes longer, run it again later: Actions → Firefox XPI → Run workflow, with the tag. After testing a new Mealie version, raise `TESTED_VERSION` in `src/bulk.js`.

### Project structure

- `src/bulk.js`: pure logic (card detection, Mealie URLs, tag and category changes, task runner), tested in `test/`
- `src/content.js`: runs on the Mealie pages; selection mode, editor panel, ⋮ menu
- `src/popup.*`: self-test; `src/options.*`: settings, registers the content script for the Mealie address
- `_locales/`: English and German texts
- `tools/`: integration test, smoke test and screenshots, icons, social preview

## Contributing

Issues and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Please report security issues privately as described in [SECURITY.md](SECURITY.md).

## AI assistance

This project was developed with the help of AI tools (Claude by Anthropic). The maintainer set the requirements, made the design decisions and reviewed and tested the results. The code is covered by automated tests (`npm test`) but has not been independently audited. Review it yourself, or have it reviewed, before using it with your Mealie API token. Please report bugs as an issue and security vulnerabilities privately (see [SECURITY.md](SECURITY.md)).

## License

Mealie Bulk Editor is licensed under the [GNU Affero General Public License v3.0](LICENSE) or later (AGPL-3.0-or-later). Copyright (C) 2026 JamDevLab.

### Trademarks

Mealie is an independent open-source project. This extension is not affiliated with or endorsed by Mealie.
