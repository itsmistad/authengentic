#!/usr/bin/env bash
# Install the native OpenCode plugin and discoverable skill without editing config.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
case "${1:-}" in
  --global|"") CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode" ;;
  --project) CONFIG="$PWD/.opencode" ;;
  *) echo "Usage: $0 [--global|--project] [--v1|--v2]" >&2; exit 2 ;;
esac
MODE="${2:-}"
if [ -n "$MODE" ] && [ "$MODE" != "--v1" ] && [ "$MODE" != "--v2" ]; then exit 2; fi
if [ -z "$MODE" ] && command -v opencode >/dev/null 2>&1; then
  VERSION="$(opencode --version 2>/dev/null || true)"
  if [[ "$VERSION" =~ (^|[[:space:]]|v)1\. ]]; then MODE="--v1"; fi
fi
SKILL="$CONFIG/skills/authengentic"
PLUGIN="$CONFIG/plugins/authengentic"
LEGACY="$CONFIG/authengentic-plugin"
SHIM="$CONFIG/plugins/authengentic.js"
for target in "$SKILL" "$PLUGIN" "$LEGACY" "$SHIM"; do
  if [ -e "$target" ] || [ -L "$target" ]; then
    echo "Already exists at $target. Back it up or remove it before reinstalling." >&2
    exit 1
  fi
done
"$ROOT/scripts/build-opencode-plugin.sh"
mkdir -p "$CONFIG/skills" "$CONFIG/plugins"
if [ "$MODE" = "--v1" ]; then
  cp -R "$ROOT/dist/authengentic-opencode" "$LEGACY"
  cat > "$SHIM" <<'JS'
import plugin from '../authengentic-plugin/index.js';
export default async context => plugin.server(context);
JS
  echo "Installed legacy OpenCode plugin at $SHIM"
else
  cp -R "$ROOT/dist/authengentic-opencode" "$PLUGIN"
  echo "Installed native OpenCode plugin at $PLUGIN"
fi
cp -R "$ROOT/dist/skill-stage/authengentic" "$SKILL"
echo "Installed skill at $SKILL"
echo "Restart OpenCode. Rule injection, post-write checks and learning are automatic."
echo "Python 3.9+ is required for linting and learning. No config edits were made."
