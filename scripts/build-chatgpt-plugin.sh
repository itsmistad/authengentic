#!/usr/bin/env bash
# Build a hook-free portable plugin for ChatGPT and its local marketplace.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MARKET="$ROOT/dist/chatgpt-marketplace"
STAGE="$MARKET/authengentic-chatgpt"
"$ROOT/scripts/build-desktop-skill.sh" --chatgpt
rm -rf "$MARKET"
mkdir -p "$STAGE/skills" "$MARKET/.agents/plugins"
cp "$ROOT/integrations/chatgpt/plugin.json" "$STAGE/"
cp "$ROOT/LICENSE" "$ROOT/SOURCES.md" "$STAGE/"
cp -R "$ROOT/dist/skill-stage/authengentic" "$STAGE/skills/"
cat > "$MARKET/.agents/plugins/marketplace.json" <<'JSON'
{
  "name": "authengentic-chatgpt",
  "interface": {"displayName": "Authengentic for ChatGPT"},
  "plugins": [{
    "name": "authengentic-chatgpt",
    "source": {"source": "local", "path": "./authengentic-chatgpt"},
    "category": "Productivity"
  }]
}
JSON
OUT="$ROOT/dist/authengentic-chatgpt-plugin.zip"
rm -f "$OUT"
(cd "$STAGE" && zip -q -r "$OUT" .)
echo "Built $OUT"
echo "Local marketplace: $MARKET"
