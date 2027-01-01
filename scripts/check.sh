#!/usr/bin/env bash
# 検査をまとめて動かす。1 つでも落ちたら、そこで止まって 0 以外で終わる。CI も同じコマンドを使う。

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VERIFY_DIR="$ROOT_DIR/.claude/skills/verify"
CHROME_VERSION="159.0.8154.112"
cd "$ROOT_DIR"

if [ "$(uname)" != "Darwin" ]; then
  echo "ブラウザのテストが macOS 版の Chrome for Testing を前提にしているため、macOS で動かしてください。" >&2
  exit 1
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

step() {
  printf '\n== %s\n' "$1"
}

step "JavaScript の構文"
git ls-files 'js/*.js' 'firefox/*.js' | while IFS= read -r file; do
  node --check "$file"
done

step "Node だけで動くテスト"
node "$VERIFY_DIR/assignment-status-regression.test.js"
node "$VERIFY_DIR/firefox-background-job-context.test.js"
node "$VERIFY_DIR/service-worker-pdf-ready-dedupe.test.js"
node "$VERIFY_DIR/pdf-navigation-regression.js"

# 提出済みの ZIP がある dist/ を上書きしないよう、Git で管理しているファイルの写しで作る
step "Chrome 版と Firefox 版の ZIP を作る"
mkdir "$WORK_DIR/src"
git ls-files -z | rsync -a --from0 --files-from=- ./ "$WORK_DIR/src/"
bash "$WORK_DIR/src/scripts/package-webstore.sh"
bash "$WORK_DIR/src/scripts/package-firefox.sh"
STORE_BUILD="$WORK_DIR/src/dist/webstore-package"

step "ブラウザのテストの準備"
pnpm --dir "$VERIFY_DIR" install --frozen-lockfile
export BROWSERS_DIR="$VERIFY_DIR/browsers/$CHROME_VERSION"
"$VERIFY_DIR/node_modules/.bin/browsers" install "chrome@$CHROME_VERSION" --path "$BROWSERS_DIR"
export TLS_DIR="$WORK_DIR" ARTIFACT_DIR="$WORK_DIR/artifacts"
openssl req -x509 -newkey rsa:2048 -keyout "$TLS_DIR/key.pem" -out "$TLS_DIR/cert.pem" \
  -days 2 -nodes -subj "/CN=moocs.iniad.org" 2>/dev/null

# 待ち時間がほとんどで、ポートもプロファイルも別なので、同時に動かす。結果は全部そろってから出す
step "ブラウザのテスト (同時に動かす 3 本)"
PIDS=()
NAMES=()
run_browser_test() {
  NAMES+=("$1 ($2)")
  REPO_DIR="$3" node "$VERIFY_DIR/$2" > "$WORK_DIR/browser-${#PIDS[@]}.log" 2>&1 &
  PIDS+=("$!")
}
run_browser_test "ストアに出す Chrome 版" assignment-lifecycle-regression.js "$STORE_BUILD"
run_browser_test "フル版" assignment-lifecycle-regression.js "$ROOT_DIR"
run_browser_test "フル版" learning-tools-regression.js "$ROOT_DIR"

FAILED=0
for i in "${!PIDS[@]}"; do
  if wait "${PIDS[$i]}"; then result="通過"; else result="失敗"; FAILED=1; fi
  printf '\n-- %s: %s\n' "$result" "${NAMES[$i]}"
  cat "$WORK_DIR/browser-$i.log"
done

# 表示までの秒数も測るテストなので、ほかの Chrome が終わってから単独で動かす
step "ブラウザのテスト (単独で動かす 1 本)"
REPO_DIR="$STORE_BUILD" node "$VERIFY_DIR/driver.js" || FAILED=1

if [ "$FAILED" -ne 0 ]; then
  printf '\nブラウザのテストに失敗があります\n' >&2
  exit 1
fi

printf '\nすべての検査を通過\n'
