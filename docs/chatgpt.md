# ChatGPT

Authengentic is available as a formal portable ChatGPT plugin. It includes
the same Agent Skill, canonical rules, references, attribution, and Python
linter as the full local plugin, without unsupported local lifecycle hooks.

## Install

Clone and build:

```bash
git clone https://github.com/itsmistad/authengentic.git
cd authengentic
./scripts/build-chatgpt-plugin.sh
```

The build produces `dist/authengentic-chatgpt-plugin.zip` with a root portable
`plugin.json` manifest and its bundled skill. Use that archive for the
plugin submission or workspace distribution workflow where available.
For local desktop use, register its generated marketplace:

```bash
codex plugin marketplace add "$PWD/dist/chatgpt-marketplace"
```

Select **Authengentic** from that marketplace in the desktop plugin
interface (or install `authengentic-chatgpt@authengentic-chatgpt` with the
CLI). The separate plugin ID avoids collisions with the hook-enabled
Codex plugin. This does not publish it to the public directory.

For an account or workspace that only permits skill upload, use
`./scripts/build-desktop-skill.sh --chatgpt` and upload
`dist/authengentic-chatgpt-skill.zip` in **Plugins > Skills > Add**.
Start a new conversation and ask for a writing task with authengentic.
Availability depends on your workspace settings.

The skill contains `scripts/authengentic_lint.py` and `scripts/slop.tsv`.
It uses Python 3 where the host permits code execution. If execution is
unavailable, it uses the manual checklist and reports that limitation.

## Always-on register

For responses outside writing tasks, paste the block below into
ChatGPT's custom instructions under **Settings > Personalization**.
Keep your existing preferences. If space is limited, use the skill alone,
or put the full `rules/core.md` into the instructions of a writing project.

```text
For non-fiction writing, use plain, human-sounding English. Lead with the
answer. Use active voice, simple tenses, one term per meaning, and a
condition before its command. Aim for sentences of 20 words in instructions
and 25 in explanations. Keep natural contractions. Use sentence-case
headings. Avoid filler openers and closers, inflated words, semicolons,
dash clusters, repeated sentence openers, and unnecessary synonym rotation.
Keep code, identifiers, commands, paths, and quoted errors exact. Preserve
facts, qualifications, uncertainty, and citations. Match the reader, venue,
and requested level of detail. When writing or revising documentation,
professional or technical prose, or when asked to humanize text, use the
authengentic skill and its self-check. If Python execution is available,
run its bundled linter on the draft, fix real violations, and check once
more. Otherwise use the manual checklist. Do not apply these rules to
fiction or marketing copy.
```

## Limits

The ChatGPT plugin does not install the local Codex hook scripts or a local
stdio MCP server. It cannot enforce a file rewrite at Stop, inspect other
conversations automatically, or maintain the local learning bucket.
Building or installing the local plugin does not publish it to the public directory. Use the Codex
plugin for local lifecycle hooks.

See [Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)
and [plugin packaging](https://developers.openai.com/plugins/build/plugins).
