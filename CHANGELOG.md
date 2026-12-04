# Changelog

## v2.1.4

- **Added vs. System fonts:** Font dropdown and search now partition user-installed & manually-added fonts into **Added fonts** at the top and **System fonts** below, with sticky headers and quick `All` / `Added` / `System` filter tabs.
- **Keyboard navigation & custom-font management:** Added `↑`/`↓`/`Enter`/`Esc` keyboard navigation in the font dropdown, a `×` button to remove manually-added fonts, and `customFonts` export/import persistence.
- **Bug fixes (Chromium & Gecko):**
  - Fixed **Select all** + search in Saved websites so bulk actions only apply to currently visible filtered sites.
  - Replaced `window.confirm()` / `window.alert()` with inline two-step confirmation (`Confirm?`) so Reset, Remove, and Bulk Delete work reliably inside popups on Firefox / Zen.
  - Cleared **Preview on page** cleanly on Apply, Reset, Undo, and switching to Edit another saved site.
  - Completed two-way **Sync across devices** (`chrome.storage.sync` reads & merges on popup open, sync toggle, and background `storage.onChanged`).
  - Refreshed the editor when modifying sites in Saved, fixed Undo error rollback, validated imported font lists, and scaled dynamic `textContent` updates immediately in `content.js`.

## v2.1.3

- Fixed **Import JSON** on Chromium and Gecko (Firefox/Zen): clicking **Import JSON** in the popup now opens `coral.type` in a full browser tab so the OS file picker doesn't dismiss the popup before importing, with drag-and-drop, file chooser, paste-JSON support, inline status feedback (no `alert()`), and live updates to the saved counter and editor.

## v2.1.2

- Fixed **Text size** scaling on both Chromium and Gecko (Firefox) browsers: instead of only setting `font-size` on `body` (which was overridden by explicit `px`/`rem` rules on most websites), `coral.type` now scales text elements proportionally from their computed size via `--ct-scale` without compounding, including inside Shadow DOM and targeted CSS selectors, and restores original sizes cleanly on reset.

## v2.1.1

- Added Firefox Manifest V3 add-on build (`scripts/build-firefox.py` and unified `scripts/build.py`) with Gecko `background.scripts` and AMO `data_collection_permissions`.
- Prepared repository for open-source release (MIT license, contributing guide, issue templates, clean build scripts).
- Rebranded completely to **coral.type** with a new vector coral icon set.
- Fixed toolbar popup collapsing to 25×25 px by restoring fixed 520 px popup sizing.
- Aligned `Text size` and `Letter spacing` sliders on the same baseline with an expanded live preview panel, and aligned the site status label with the hostname.
