#!/usr/bin/env bash
# Build the native, self-contained OpenCode plugin from canonical sources.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGE="$ROOT/dist/authengentic-opencode"
"$ROOT/scripts/build-desktop-skill.sh" --opencode
rm -rf "$STAGE"
mkdir -p "$STAGE"/{skills,rules,evals,src/hooks}
cp "$ROOT/integrations/opencode/"{package.json,index.js} "$STAGE/"
cp "$ROOT/LICENSE" "$ROOT/SOURCES.md" "$STAGE/"
cp "$ROOT/docs/opencode.md" "$STAGE/README.md"
cp "$ROOT/rules/core.md" "$STAGE/rules/"
cp "$ROOT/evals/"{authengentic_lint.py,slop.tsv} "$STAGE/evals/"
cp "$ROOT/src/hooks/"{authengentic-activate.js,package.json,lint_hook.py,learn.py,opencode_lint.py} "$STAGE/src/hooks/"
cp -R "$ROOT/dist/skill-stage/authengentic" "$STAGE/skills/"
OUT="$ROOT/dist/authengentic-opencode-plugin.zip"
rm -f "$OUT"
(cd "$ROOT/dist" && zip -q -r "$OUT" authengentic-opencode)
echo "Built $OUT"
