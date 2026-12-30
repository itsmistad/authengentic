# OpenCode

OpenCode can load the standalone authengentic Agent Skill and its full
reference catalog. The installer builds it from the canonical rules and
linter rather than maintaining copies of the source.

## Install

Clone the repository. Install the skill for all projects:

```bash
git clone https://github.com/itsmistad/authengentic.git
cd authengentic
./scripts/install-opencode.sh --global
```

For one project, run the installer from that project's directory:

```bash
/path/to/authengentic/scripts/install-opencode.sh --project
```

The global destination is `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/skills/authengentic`.
The project destination is `.opencode/skills/authengentic`. The installer
refuses to overwrite an existing skill. Back up or remove that skill
before updating.

Start a new session. Ask OpenCode to load the authengentic skill and
rewrite a passage or review a file. The installed skill includes the
canonical Python 3 linter under `scripts/`.

## Always-on register

OpenCode also reads configured instruction files. The installer prints
a configuration fragment with an absolute path to the installed copy of
`references/core.md`. Merge its `instructions` entry into your existing
global or project `opencode.json` or `opencode.jsonc`. Do not replace
unrelated configuration. The skill is loaded on demand for the full
catalog and the mechanical check.

## Limits

This integration uses OpenCode's documented skill and instruction
mechanisms, not Claude's or Codex's lifecycle hooks. It works with the
shared skill layout rather than depending on a version-specific OpenCode
plugin API. The agent runs the linter during the skill workflow when
Python 3 is available. There is no automatic post-write check, Stop
block, or local learning loop in this mode.

See [OpenCode skills](https://opencode.ai/docs/skills/) and
[OpenCode instructions](https://opencode.ai/docs/instructions/).
