"""Build the unsigned Mozilla Add-ons package from the shared extension source."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
EXTENSION_FILES = (
    "popup.html",
    "popup.css",
    "popup.js",
    "content.js",
    "README.md",
    "LICENSE",
    "fonts/Geist-Variable.woff2",
    "fonts/OFL-Geist.txt",
    "icons/icon.svg",
    "icons/icon-16.png",
    "icons/icon-32.png",
    "icons/icon-48.png",
    "icons/icon-128.png",
)


def build() -> Path:
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    manifest["permissions"].remove("fontSettings")
    manifest["browser_specific_settings"] = {
        "gecko": {
            "id": "peartype@doame.github.io",
            "strict_min_version": "140.0",
            "data_collection_permissions": {"required": ["none"]},
        }
    }
    output = ROOT / f"PearType-v{manifest['version']}-Firefox.zip"
    files = {name: (ROOT / name).read_bytes() for name in EXTENSION_FILES}
    with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=9) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        for name, data in files.items():
            archive.writestr(name, data)
    return output


if __name__ == "__main__":
    print(build())
