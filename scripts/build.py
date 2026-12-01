"""Build both Chromium and Firefox release packages into dist/."""

import importlib.util
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def _load_firefox_module():
    spec = importlib.util.spec_from_file_location("build_firefox", Path(__file__).with_name("build-firefox.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def build_chromium(extension_files: tuple[str, ...], output_dir: Path = DIST) -> Path:
    manifest_raw = (ROOT / "manifest.json").read_text(encoding="utf-8")
    manifest = json.loads(manifest_raw)
    output_dir.mkdir(parents=True, exist_ok=True)
    output = output_dir / f"coral.type-v{manifest['version']}-chromium.zip"
    with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=9) as archive:
        archive.writestr("manifest.json", manifest_raw)
        for name in extension_files:
            archive.writestr(name, (ROOT / name).read_bytes())
    return output


def main() -> None:
    ff = _load_firefox_module()
    chromium_zip = build_chromium(ff.EXTENSION_FILES)
    firefox_zip = ff.build()
    print(chromium_zip)
    print(firefox_zip)


if __name__ == "__main__":
    main()
