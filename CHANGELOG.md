# Changelog

## v2.1.2

- Fixed **Text size** scaling on both Chromium and Gecko (Firefox) browsers: instead of only setting `font-size` on `body` (which was overridden by explicit `px`/`rem` rules on most websites), `coral.type` now scales text elements proportionally from their computed size via `--ct-scale` without compounding, including inside Shadow DOM and targeted CSS selectors, and restores original sizes cleanly on reset.

## v2.1.1

- Added Firefox Manifest V3 add-on build (`scripts/build-firefox.py` and unified `scripts/build.py`) with Gecko `background.scripts` and AMO `data_collection_permissions`.
- Prepared repository for open-source release (MIT license, contributing guide, issue templates, clean build scripts).
- Rebranded completely to **coral.type** with a new vector coral icon set.
- Fixed toolbar popup collapsing to 25×25 px by restoring fixed 520 px popup sizing.
- Aligned `Text size` and `Letter spacing` sliders on the same baseline with an expanded live preview panel, and aligned the site status label with the hostname.
