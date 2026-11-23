# PearType

An open-source, per-website font changer for Chromium-compatible browsers, including Cra Browser when Chrome-style unpacked extensions are supported, and Firefox 140 or later with its separate package.

## What's new

### v1.9.2

- Firefox puts the custom font field above the font picker and hides the font search field.

### v1.9.1

- The Firefox popup keeps the live preview on the right.
- Firefox checks which common fonts are available locally and includes previously saved fonts in the picker.

### v1.9

- The live preview gives the sample sentence more space, with letterforms and numerals on a separate line below.
- The popup uses quieter tabs and a simpler reset control.

### v1.8.2

- The pear icon uses a muted quince-yellow background.
- The reload icon sits to the right of Apply changes.

### v1.8.1

- Keep custom typography on page content behind sharing dialogs.
- The popup fits its content, and Reload refreshes the current site without applying draft changes.

### v1.8 · Kabuk

- Typography settings sit beside a two-tone specimen at the standard popup width. The specimen moves above the controls in narrower windows.
- The green section shows the letterforms, and the yellow section shows the sample sentence and numerals.

### v1.7.1

- The new pear logo appears in the toolbar, popup, and extension list.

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

## Firefox

- Build the Firefox ZIP with `python3 scripts/build-firefox.py`. The build keeps the shared extension code and uses a Firefox-specific manifest.
- To try the unsigned ZIP on desktop Firefox 140 or later, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select the ZIP. The temporary installation is removed when Firefox restarts. For permanent installation, submit the ZIP to Mozilla Add-ons for signing.
- Firefox checks a list of common font families locally and remembers fonts used in saved settings. If a font is missing from the list, type its installed family name in **Custom font name** and choose **Use font**.
- To move settings from Chromium to Firefox, use **Saved → Export JSON** in Chromium and **Saved → Import JSON** in Firefox.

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
- Browser internal pages (such as `chrome://`, `cra://`, or `about:`) cannot be customized by this extension.
- Open shadow-root styling and SPA updates (including YouTube's dynamic navigation) retain the working v1.3 content-script logic.
- The extension does **not** install fonts; names must refer to fonts available on your computer.
- Font icon/glyph exclusions are built in to avoid breaking sites.
- No telemetry, ads, remote scripts, analytics, or remote dependencies. Settings remain in local extension storage.

## Source and license

All extension source files are included in the ZIP. MIT license, see `LICENSE`.
The popup bundles Geist Sans under the SIL Open Font License. See `fonts/OFL-Geist.txt`.

Bump the version in `manifest.json` for every update before building the ZIP. Use that version in the ZIP filename.
