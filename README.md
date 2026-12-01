# coral.type

> **Heads up:** Everything in this repository is vibe-coded — I don't know how to code. Use it as-is, read the source if you'd like, and pull requests from people who actually know what they're doing are very welcome.

A private, open-source, per-website font changer for Chromium-based browsers and Firefox.

## Features

- **Explicit Apply:** Font family, size, letter spacing, weight, and the site switch are staged in the popup. Nothing changes on the website until you press **Apply changes**.
- **Live preview:** Editable specimen right in the popup, plus an optional **Preview on page** toggle to test typography live on the current tab before saving.
- **Installed & custom fonts:** Lists installed system fonts via `chrome.fontSettings.getFontList` on Chromium browsers (each rendered in its own typeface, with favorites and recent fonts). Any installed font family can also be entered manually — including on Firefox.
- **Per-element targeting:** Limit typography rules to specific CSS selectors (e.g. `article, .post-content, main`) instead of the whole page.
- **One-click Undo & Reset:** Revert the last change or restore a website's original typography immediately.
- **Saved websites:** Search, edit, pause, resume, and delete saved sites individually or in bulk, with JSON export/import backups.
- **Optional sync:** Sync saved per-website settings across devices using the browser's built-in `storage.sync`.
- **Toolbar badge & shortcuts:** Shows whether the current site is active (`✓`) or paused (`⏸`). Press `Alt+Shift+F` to toggle custom typography on the current site, or use the page context menu.
- **Private by design:** Zero telemetry, ads, analytics, remote scripts, or remote dependencies.

## Install

### Chromium (Chrome, Brave, Edge, Arc, Vivaldi, etc.)

1. Download the Chromium ZIP from Releases (or build it from source) and extract it, **or** clone this repository directly.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder (or the repository root).

### Firefox

1. Download the Firefox ZIP from Releases (or run `python3 scripts/build-firefox.py`).
2. For temporary local testing, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select the Firefox ZIP (or the unpacked `manifest.json`).
3. For permanent installation, install the signed package from Mozilla Add-ons (AMO).

> **Note for Firefox:** Firefox does not expose `fontSettings.getFontList`, so use the **Enter font manually** field or the built-in font list to pick fonts installed on your system.

## Build from source

Requires Python 3 (standard library only, no external dependencies):

```bash
# Build both Chromium and Firefox packages into dist/
python3 scripts/build.py

# Or build only the Firefox add-on package
python3 scripts/build-firefox.py
```

Both Chromium and Firefox ZIP packages are written to `dist/`.

## Usage

1. Open any `http://` or `https://` website.
2. Open **coral.type** from the toolbar and pick a font (or type a family name manually).
3. Adjust text size (`90%–115%`), letter spacing (`-0.5 px` to `2 px`), or font weight, and inspect the live preview.
4. Press **Apply changes**. Only that exact hostname is customized (`www.example.com` and `example.com` are tracked separately).
5. Press **Reset** to restore the site's original font, or pause/resume sites from the **Saved** tab.

## Privacy & Architecture

- Browser internal pages (`chrome://`, `about:`, etc.) are never modified.
- Open shadow roots and single-page-app navigation are supported without mutating the root `html` font size, keeping `rem`-based layouts intact.
- Icon and symbol fonts are excluded to avoid breaking site UI glyphs.
- No remote connections or tracking. See [chrome-web-store/privacy-policy.html](chrome-web-store/privacy-policy.html) for the full privacy policy.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and guidelines.

## License

MIT License — see [LICENSE](LICENSE).  
The popup bundles [JetBrains Mono](fonts/OFL-JetBrainsMono.txt) under the SIL Open Font License.
