# Changelog

**English** · [Deutsch](CHANGELOG.de.md)

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.2.1] - 2026-12-30

### Fixed

- The confirmation before deleting names all selected recipes, not only the first five. The browser may still cut off a very long list.
- Category chips load again after a failed request instead of staying empty until the page is reloaded.
- After deleting, the message about recipes that were not found stays visible.

### Changed

- The license is now Apache-2.0 (previously AGPL-3.0-or-later). The contributor license agreement (CLA) is dropped. Earlier releases stay under their license.

## [1.2.0] - 2026-12-06

### Added

- About line in the settings: version, licence, copyright and a link to the source code.

### Changed

- Settings open from the gear at the top right of the popup, like in the other JamDevLab add-ons.
- The panel, the Select button and the check mark on selected cards use Material Design icons, the icon set Mealie itself uses, instead of emoji.

## [1.1.0] - 2026-12-06

### Added

- *☑ Select* in the toolbar popup as well, starts the selection mode on the open Mealie overview.

## [1.0.1] - 2026-12-06

### Fixed

- After the extension was updated or reloaded, an open Mealie tab no longer shows the error "Extension context invalidated"; the outdated panel disappears.
- The previous result no longer stays visible while a new action is starting.

## [1.0.0] - 2026-12-06

### Added

- Selection mode in Mealie's recipe overview: select recipes by clicking their cards, or all loaded cards at once.
- Add or remove several categories and tags for all selected recipes, delete them after a confirmation.
- Take over the categories and tags of the selected recipes into the picker, to copy them to other recipes.
- Compact editor panel with a filter for categories and tags; it can be moved, resized and collapsed and remembers its layout; the Select button sits below Mealie's header.
- Category chips on the recipe cards while selecting, optionally always.
- "Edit" and "Delete" in each recipe card's ⋮ menu.
- Self-test in the popup: connection, token, Mealie version and recognised recipe cards.
- English and German user interface, Chrome and Firefox.

[Unreleased]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/JamDevLab/mealie-bulk-editor/releases/tag/v1.0.0
