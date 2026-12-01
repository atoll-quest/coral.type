"""Build the unsigned Mozilla Add-ons (Firefox MV3) package from the shared extension source."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
GECKO_ID = "coral.type@atoll-quest.github.io"
GECKO_MIN_VERSION = "140.0"

EXTENSION_FILES = (
    "shared.js",
    "background.js",
    "content.js",
    "popup.html",
    "popup.css",
    "popup.js",
    "README.md",
    "LICENSE",
    "assets/specimen-maze.svg",
    "fonts/JetBrainsMono-Variable.ttf",
    "fonts/OFL-JetBrainsMono.txt",
    "icons/icon.svg",
    "icons/icon-16.png",
    "icons/icon-32.png",
    "icons/icon-48.png",
    "icons/icon-128.png",
)


def build_firefox_manifest(source_manifest: dict) -> dict:
    manifest = json.loads(json.dumps(source_manifest))
    manifest["permissions"] = [p for p in manifest.get("permissions", []) if p != "fontSettings"]
    bg = manifest.get("background")
    if isinstance(bg, dict) and "service_worker" in bg:
        manifest["background"] = {"scripts": [bg["service_worker"]]}
    manifest["browser_specific_settings"] = {
        "gecko": {
            "id": GECKO_ID,
            "strict_min_version": GECKO_MIN_VERSION,
            "data_collection_permissions": {"required": ["none"]},
        }
    }
    return manifest


def build(output_dir: Path = DIST) -> Path:
    source_manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    manifest = build_firefox_manifest(source_manifest)
    output_dir.mkdir(parents=True, exist_ok=True)
    output = output_dir / f"coral.type-v{manifest['version']}-firefox.zip"
    files = {name: (ROOT / name).read_bytes() for name in EXTENSION_FILES}
    with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=9) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        for name, data in files.items():
            archive.writestr(name, data)
    return output


if __name__ == "__main__":
    print(build())
