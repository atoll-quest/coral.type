# Contributing to coral.type

Thanks for your interest in contributing to **coral.type**!

## Project structure

- `manifest.json` — Chromium Manifest V3 manifest (single source of truth for version and permissions).
- `shared.js` — Shared defaults, validation, and normalization helpers loaded before `popup.js` and `content.js`.
- `background.js` — Badge state, context menu, and `Alt+Shift+F` keyboard command handler.
- `content.js` — Page and shadow-DOM typography injection script.
- `popup.html`, `popup.css`, `popup.js` — Extension popup UI and controller.
- `icons/` — Vector icon (`icon.svg`) and rendered PNGs (`16`, `32`, `48`, `128`).
- `scripts/build.py` & `scripts/build-firefox.py` — Packaging scripts for Chromium and Firefox (AMO).

## Local development

No build step or bundler is required for Chromium:

1. Clone the repository.
2. Load the repository root directly via `chrome://extensions` → **Load unpacked**.
3. Reload the extension after making changes.

For Firefox:

1. Run `python3 scripts/build-firefox.py` to generate `dist/coral.type-v<version>-firefox.zip`.
2. Load it in `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…**.

## Code style

- Follow the rules in `.eslintrc.json` and `.prettierrc`.
- Keep the extension zero-dependency, vanilla HTML/CSS/JS, with no remote network calls or telemetry.
- When changing `manifest.json`, test both Chromium and Firefox builds via `python3 scripts/build.py`.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep changes focused and explain what you tested in Chromium and/or Firefox.
3. Open a pull request against `main`.
