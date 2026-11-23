# PearType

An open-source, AMOLED-black font changer for Chromium-compatible browsers, including Cra Browser when Chrome-style unpacked extensions are supported.

## What's new

### v1.7 · Type Proof

- The live specimen shows the selected family, a pangram, and numerals on a paper-toned panel.
- The toolbar puts the site tabs and version on one line at the standard popup width.
- Saved websites keep their font details and quick actions together.

### v1.5.2

- The default editor fits without scrolling at the standard popup size, with a tighter layout when the browser provides less height.

### v1.5.1

- The live font preview has a subtle pear-green and yellow plaid background.

### v1.5

- Text size and letter spacing use stepped rulers with marked default values.
- The popup footer displays the version from the extension manifest.

## Features

- **Explicit Apply changes button.** Font, size, letter spacing, weight, and the site enable switch are staged in a local popup preview; they are **not applied to the website or saved** until Apply changes is pressed. For an uncustomized site, Apply is available immediately, so you can choose the default Arial font too.
- Saved Websites remains separate: search, edit, enable/disable, remove and backup/restore settings. **Saved Websites enable/disable toggles apply immediately** as quick controls. Reset applies immediately after confirmation.
- Installed fonts detected via `chrome.fontSettings.getFontList` where supported; manual family names remain supported.
- The content script and storage keys are compatible with v1.3. It continues to avoid changing the document's root font size, preserving rem-based layouts.

## IMPORTANT: Update without losing your settings

**Do not remove/uninstall your existing working extension first.** That may delete local settings or give the replacement a different extension ID.

1. Backup your existing settings from the **Saved websites → Export settings** section in v1.3 (recommended).
2. Extract the current PearType ZIP.
3. Open the existing unpacked extension folder already registered in Cra (the folder containing your old `manifest.json`). **Copy the files and the `icons/` and `fonts/` folders from the new `PearType/` directory into that same existing folder, replacing `manifest.json`, `popup.html`, `popup.css`, `popup.js`, `content.js`, and `README.md`.** Keep that folder path unchanged.
4. In Cra's Extensions page, choose **Reload** for the same unpacked extension.
5. Refresh open sites, then open the PearType popup. Its existing website settings should still be listed.

If Cra identifies extensions by folder path, installing the new `PearType/` directory as a separate unpacked extension creates a *separate installation* and will not automatically show your old settings. In that case, you can import your exported JSON settings using **Saved → Import JSON**.

## Usage

1. Open a regular `http://` or `https://` website.
2. Open PearType, select an installed font or manually type the family name.
3. Adjust size (90–115%), letter spacing, or weight. Preview changes inside the popup.
4. Press **Apply changes**. Only that hostname is customized.
5. To restore the original website, press **Reset** and confirm. On the Saved tab, use quick toggle switches to pause/resume previously saved fonts.

## Details

- `www.youtube.com` and `youtube.com` are considered **separate hostnames**, as in the previous version.
- Browser internal pages (such as `chrome://` or `cra://`) cannot be customized by this extension.
- Open shadow-root styling and SPA updates (including YouTube's dynamic navigation) retain the working v1.3 content-script logic.
- The extension does **not** install fonts; names must refer to fonts available on your computer.
- Font icon/glyph exclusions are built in to avoid breaking sites.
- No telemetry, ads, remote scripts, analytics, or remote dependencies. Settings remain in `chrome.storage.local`.

## Source and license

All extension source files are included in the ZIP. MIT license, see `LICENSE`.
The popup bundles Geist Sans under the SIL Open Font License. See `fonts/OFL-Geist.txt`.

Bump the version in `manifest.json` for every update before building the ZIP. Use that version in the ZIP filename.
