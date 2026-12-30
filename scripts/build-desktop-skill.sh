#!/usr/bin/env bash
#
# build-desktop-skill.sh
#
# Stage the authengentic skill as a self-contained folder and zip it for upload
# to Claude, ChatGPT, OpenCode, or any Agent Skills client that takes a zip.
#
# The canonical linter stays at evals/authengentic_lint.py. This script copies
# it and slop.tsv into the staged skill under scripts/, so the sandbox that runs
# the skill has the linter without a second copy living in git.
#
# Output: dist/authengentic[-chatgpt|-opencode]-skill.zip, with authengentic/
# at the zip root.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC_SKILL="$ROOT/skills/authengentic"
LINTER="$ROOT/evals/authengentic_lint.py"
SLOP="$ROOT/evals/slop.tsv"
STAGE="$ROOT/dist/skill-stage"
case "${1:-}" in
  "") OUT="$ROOT/dist/authengentic-skill.zip" ;;
  --chatgpt) OUT="$ROOT/dist/authengentic-chatgpt-skill.zip" ;;
  --opencode) OUT="$ROOT/dist/authengentic-opencode-skill.zip" ;;
  *) echo "Usage: $0 [--chatgpt|--opencode]" >&2; exit 2 ;;
esac

DESC_LIMIT=1024

echo "==> Checking sources"
for f in "$SRC_SKILL/SKILL.md" "$LINTER" "$SLOP"; do
  if [ ! -f "$f" ]; then
    echo "missing required file: $f" >&2
    exit 1
  fi
done

echo "==> Checking the SKILL.md description length"
python3 - "$SRC_SKILL/SKILL.md" "$DESC_LIMIT" <<'PY'
import re, sys, pathlib
path, limit = sys.argv[1], int(sys.argv[2])
text = pathlib.Path(path).read_text(encoding="utf-8")
m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
if not m:
    sys.exit("SKILL.md has no YAML frontmatter")
fm = m.group(1)
block = re.search(r"description:\s*\|\n(.*?)(?=\n[A-Za-z_-]+:)", fm, re.S)
one_line = re.search(r"description:\s*(.+)", fm)
desc = " ".join(l.strip() for l in block.group(1).splitlines()) if block else (one_line.group(1) if one_line else "")
if not desc:
    sys.exit("could not read the description field")
print(f"    description is {len(desc)} characters")
if len(desc) > limit:
    sys.exit(f"description is over the {limit}-character Agent Skills limit; trim it")
PY

echo "==> Staging the skill"
rm -rf "$STAGE"
mkdir -p "$STAGE/authengentic"
# Copy only the skill source and references, without a platform-specific
# rsync dependency or a stale generated scripts directory.
python3 - "$SRC_SKILL" "$STAGE/authengentic" <<'COPY'
import shutil, sys
shutil.copytree(sys.argv[1], sys.argv[2], dirs_exist_ok=True,
                ignore=shutil.ignore_patterns('.DS_Store', '__pycache__', 'scripts'))
COPY
# Preserve attribution and provide the always-on register as a local reference.
cp "$ROOT/LICENSE" "$ROOT/SOURCES.md" "$STAGE/authengentic/"
cp "$ROOT/rules/core.md" "$STAGE/authengentic/references/core.md"

echo "==> Bundling the linter under scripts/"
mkdir -p "$STAGE/authengentic/scripts"
cp "$LINTER" "$STAGE/authengentic/scripts/authengentic_lint.py"
cp "$SLOP" "$STAGE/authengentic/scripts/slop.tsv"

echo "==> Self-testing the bundled linter"
python3 "$STAGE/authengentic/scripts/authengentic_lint.py" --self-test

if command -v skills-ref >/dev/null 2>&1; then
  echo "==> Validating with skills-ref"
  skills-ref validate "$STAGE/authengentic"
else
  echo "==> skills-ref not on PATH; skipping spec validation"
  echo "    install it from https://github.com/agentskills/agentskills to enable this check"
fi

echo "==> Writing $OUT"
mkdir -p "$ROOT/dist"
rm -f "$OUT"
( cd "$STAGE" && zip -q -r "$OUT" authengentic )

echo "==> Done"
echo "    $OUT"
case "${1:-}" in
  --chatgpt) echo "    ChatGPT: Plugins -> Skills -> Add -> Upload from your computer." ;;
  --opencode) echo "    Extract authengentic/ into your OpenCode skills directory." ;;
  *) echo "    Claude: Customize -> Skills -> + -> upload the zip." ;;
esac
echo "    Python 3 execution is needed for the bundled mechanical check."
