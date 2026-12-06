# Mealie Bulk Editor

Browser extension (Chrome and Firefox, Manifest V3) that adds multi-select (tags, categories, delete) to Mealie's recipe overview and Edit/Delete to each card's ⋮ menu. Sister project of `../Mealie-Scraper/mealie-recipe-importer`. Profile: single-file-web, adapted for a browser extension (JamDevLab playbook, `~/workspace/01-opensource-playbook`).

## Commands

```bash
npm test                 # unit tests of src/bulk.js; run before reporting anything as done
npm run screenshots      # smoke test of content.js on an imitation of Mealie's overview + screenshots
npm run integration      # MEALIE_URL=... against a FRESH Mealie only (CI, Docker); never against the user's server
npm run icons            # icons/*.png from docs/icon.svg
npm run social           # docs/social-preview.png (after screenshots)
```

No build step: the folder itself is the extension. Docker is not available locally; the integration test runs in CI only.

## Structure

- `src/bulk.js`: pure logic as a classic script (`globalThis.MealieBulk`), because content scripts cannot be ES modules. Tests load it with `node:vm`.
- `src/content.js`: registered by `options.js` via `scripting.registerContentScripts` for the Mealie origin only (no background script). Checks `location.origin` against the configured address before anything else.
- `src/popup.*`: self-test (about endpoint version vs. `TESTED_VERSION`, token, card count via `tabs.sendMessage`).

## Must not break

- `browser_specific_settings.gecko.id` (`mealie-bulk-editor@jamdevlab`).
- Storage keys `mealieUrl`, `mealieToken`, `showCategories` in `chrome.storage.local` (never `sync`); the selection lives in the page's `sessionStorage` under `mealieBulkEditor.selected`.
- The origin check in `content.js`: the token must only go to the configured Mealie origin.
- Version must match in `manifest.json` and `package.json` (a test checks it).
- Shadow root host id `mealie-bulk-editor` and the open shadow root: the integration and smoke tests drive the bar through it.

## Domain rules

- Cards are found by their link (`/g/<group>/r/<slug>`), never by Mealie's CSS classes. On Mealie's elements only `data-mbe-*` attributes, plus one category chip row per card (cloned from Mealie's tag chip, filled with the theme's success green, fixed one-line height).
- ⋮ menu items are clones of Mealie's first item with the svg path swapped (mdiSquareEditOutline, mdiDelete), so they match Mealie's style.
- Add/remove tags and categories with one PATCH per recipe (`tags` / `recipeCategory`, full objects). Mealie's `bulk-actions/tag` only appends without de-duplication and swallows errors per recipe.
- Delete always asks first and names the recipes.
- Do not use the Mealie logo.

## Exceptions to the playbook

- Same as the importer: no extension profile yet, UI language follows the browser, release assets ZIP + signed XPI with the version in the name (the XPI is attached later by `firefox-xpi.yml`), project scripts in `tools/` next to the template `make-social.mjs`.
