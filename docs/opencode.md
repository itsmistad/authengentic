# OpenCode

Authengentic is a native server plugin for OpenCode, with a discoverable
Agent Skill and the same rules, linter, and learning engine as Claude Code
and Codex.

## Install

Clone the repository and install globally:

```bash
git clone https://github.com/itsmistad/authengentic.git
cd authengentic
./scripts/install-opencode.sh --global
```

For one project, run the installer from that project's directory:

```bash
/path/to/authengentic/scripts/install-opencode.sh --project
```

The installer detects OpenCode 1.x and selects its legacy server-plugin
API; otherwise it uses V2. To override detection, add `--v1` or `--v2`
after either scope. Use only one installation per project
(do not install both globally and locally). Restart OpenCode.
Python 3.9+ and the local Git CLI are needed for the mechanical checks
and Git baselines. The plugin does not alter `opencode.json(c)`.

The V2 plugin is installed under
`${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/authengentic` (global)
or `.opencode/plugins/authengentic` (project). V1 uses a JavaScript loader
in `plugins/authengentic.js` and the package in `authengentic-plugin/`.
Both install the full skill under `skills/authengentic`. Back up and
remove earlier installations before upgrading. If you previously added the
standalone instruction file to your config, remove that entry to avoid
duplicate rules.

To build an installable package without changing any OpenCode settings,
run `./scripts/build-opencode-plugin.sh`. The result is
`dist/authengentic-opencode-plugin.zip`; the staged directory is a
self-contained ESM npm package. It is not published to npm. Use the
installer for discovery of the bundled Agent Skill.

## Automatic lifecycle integration

- **Context:** injects the full core register, promoted terms, and current
  learning digest into each model request; no manual instruction needed.
- **Post-write:** after a successful native write, edit, or patch, checks
  the affected local prose against its Git HEAD baseline (zero for new
  files). The original tool result is kept and the model receives advice
  on excess violations. Code, ignored files, deleted files, remote paths,
  symlink paths, files outside the session directory, and files larger
  than 1 MiB are skipped. Checks are capped at 64 paths per tool call. Shell writes and external MCP document tools
  are not covered.
- **Learning:** updates the shared decaying violation profile from writes
  above baseline and completed visible assistant text. V2 learns from
  completed text events; V1 learns from assistant messages at session idle.
  It does not read internal reasoning or user text. The profile, bounded
  observation log, digest, and optional promoted terms are stored locally
  in `${XDG_STATE_HOME:-$HOME/.local/state}/opencode/authengentic/`.
  Set `AUTHENGENTIC_CONFIG_DIR` to override the parent directory and
  `AUTHENGENTIC_PYTHON` to choose the Python executable. The engine saves
  rule counts and short offending tokens, not complete transcripts.
  Learning is advisory, not automatic promotion of new banned words.

The linter never changes the user's files directly. OpenCode gets a
model-visible correction request, not Claude Code's enforced Stop block.
If Python is unavailable, rule injection still works and the native tool
result is unchanged. To use a skill-only fallback, build the standalone
ZIP with `./scripts/build-desktop-skill.sh --opencode`.

See [OpenCode plugins](https://opencode.ai/docs/plugins/) and
[OpenCode skills](https://opencode.ai/docs/skills/).
