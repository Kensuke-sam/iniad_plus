#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
STAGE_DIR="$DIST_DIR/firefox-package"
cd "$ROOT_DIR"

VERSION="$(python3 - <<'PY'
import json
from pathlib import Path

manifest = json.loads(Path("manifest.json").read_text(encoding="utf-8"))
print(manifest["version"])
PY
)"
OUTPUT_ZIP="$DIST_DIR/iniad_plus-firefox-addons-v${VERSION}.zip"

rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR" "$DIST_DIR"

for path in manifest.json css js lib firefox LICENSE THIRD_PARTY_NOTICES.md; do
  if [ ! -e "$path" ]; then
    echo "Missing required path: $path" >&2
    exit 1
  fi
  cp -R "$path" "$STAGE_DIR/$path"
done

rm -f "$STAGE_DIR/js/service-worker.js"

# manifest からもコードからも参照されないファイルは AMO 審査の指摘要因になるため同梱しない
rm -rf "$STAGE_DIR/lib/fontawesome"
rm -f "$STAGE_DIR/css/theme01.css"
# 回答ガードは実 MOOCs での検証が済むまで manifest に登録しないため同梱しない
rm -f "$STAGE_DIR/js/moocs_answer_guard.js"
# Finder が作る .DS_Store などを配布物に入れない
find "$STAGE_DIR" -type f -name '.*' -delete

mkdir -p "$STAGE_DIR/img"
python3 - "$ROOT_DIR" "$STAGE_DIR" <<'PY'
import json
import shutil
import sys
from pathlib import Path

root = Path(sys.argv[1])
stage = Path(sys.argv[2])
manifest_path = stage / "manifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

manifest["name"] = "INIAD Plus - MOOCs PDF Helper"
manifest["description"] = "INIAD MOOCs の講義スライドの学習用 PDF 作成、課題・出席確認、Drive 資料検索を補助する非公式 Firefox 拡張です"
manifest["permissions"] = [
    permission
    for permission in manifest.get("permissions", [])
    if permission not in ("debugger", "storage")
]
if not manifest["permissions"]:
    manifest.pop("permissions", None)
manifest.pop("optional_permissions", None)
manifest["background"] = {
    "scripts": ["firefox/background.js"]
}
for content_script in manifest.get("content_scripts", []):
    if "css" not in content_script:
        continue
    content_script["css"] = [
        css_path
        for css_path in content_script["css"]
        if css_path != "css/theme01.css"
    ]
manifest["browser_specific_settings"] = {
    "gecko": {
        "id": "iniad-plus@kensuke-sam.github.io",
        "data_collection_permissions": {
            "required": ["none"]
        },
        "strict_min_version": "140.0"
    }
}

icon_paths = sorted(set(manifest.get("icons", {}).values()))
if not icon_paths:
    raise SystemExit("No icons defined in manifest.json")

for rel_path in icon_paths:
    src = root / rel_path
    dst = stage / rel_path
    if not src.exists():
        raise SystemExit(f"Missing required icon: {rel_path}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)

manifest_path.write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8"
)
PY

rm -f "$OUTPUT_ZIP"

(
  cd "$STAGE_DIR"
  zip -qr "$OUTPUT_ZIP" manifest.json LICENSE THIRD_PARTY_NOTICES.md css firefox img js lib
)

echo "Created $OUTPUT_ZIP"
