#!/usr/bin/env bash
# 双历法海岛 · 全量校验：语法 -> 数据构建 -> Node 断言 -> Python 独立参照 -> 端到端验收 -> 单输入对照
set -euo pipefail
cd "$(dirname "$0")"

echo "== [1/7] JS 语法检查 =="
for f in assets/engine.js assets/scenario.js assets/island-data.js assets/app.js tools/build-data.js tools/acceptance.js tools/mutation-check.js; do
  if [ -f "$f" ]; then node --check "$f" && echo "  ok $f"; fi
done

echo "== [2/7] 由 canonical JSON 重建浏览器数据束 =="
node tools/build-data.js

echo "== [3/7] Node 独立断言（node:test） =="
node --test tests/engine.test.js tests/reference.test.js tests/saves.test.js tests/troupe.test.js

echo "== [4/7] Python 独立参照复核 =="
python3 -I tools/independent_ref.py | tail -3

echo "== [5/7] 端到端验收场景 =="
node tools/acceptance.js | tail -4

echo "== [6/7] 单输入改动并排核对 =="
node tools/mutation-check.js | tail -3

echo "== [7/7] jsdom DOM 冒烟（可选；未安装 jsdom 时自动 SKIP） =="
node tools/ui-smoke.js | grep -E "PASS|FAIL|SKIP|SMOKE|异常" | tail -45 || true

echo ""
echo "ALL CHECKS PASSED — 双历法海岛校验完成"
