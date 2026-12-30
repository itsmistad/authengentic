#!/usr/bin/env bash
# Install the self-contained skill without editing the user's OpenCode config.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
case "${1:-}" in
  --global|"") CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode" ;;
  --project) CONFIG="$PWD/.opencode" ;;
  *) echo "Usage: $0 [--global|--project]" >&2; exit 2 ;;
esac
TARGET="$CONFIG/skills/authengentic"
if [ -e "$TARGET" ] || [ -L "$TARGET" ]; then
  echo "Skill already exists at $TARGET. Back it up or remove it before reinstalling." >&2
  exit 1
fi
"$ROOT/scripts/build-desktop-skill.sh" --opencode
mkdir -p "$CONFIG/skills"
cp -R "$ROOT/dist/skill-stage/authengentic" "$TARGET"
echo "Installed authengentic at $TARGET"
echo "Start a new OpenCode session and ask it to load authengentic."
echo "For always-on rules, add this file to the instructions array in opencode.json(c):"
python3 - "$TARGET/references/core.md" <<'PYTHON'
import json, sys
from pathlib import Path
print(json.dumps({"instructions": [str(Path(sys.argv[1]).resolve())]}, indent=2))
PYTHON
