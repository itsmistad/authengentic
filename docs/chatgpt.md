# ChatGPT

Use the standalone Agent Skill in ChatGPT. It contains the same rules,
references, attribution, and Python linter as the repository plugin.

## Install

Clone the repository and run the build from its root:

```bash
git clone https://github.com/itsmistad/authengentic.git
cd authengentic
./scripts/build-desktop-skill.sh --chatgpt
```

In ChatGPT, open **Plugins > Skills > Add > Upload from your computer**.
Upload `dist/authengentic-chatgpt-skill.zip`. Start a new conversation.
Ask ChatGPT to rewrite a passage with authengentic, or name the skill for
a writing task. Skill availability depends on your workspace settings.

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

The web skill does not install the local Codex hook scripts or a local
stdio MCP server. It cannot enforce a file rewrite at Stop, inspect other
conversations automatically, or maintain the local learning bucket.
The upload is not a public plugin-directory submission. Use the Codex
plugin for local lifecycle hooks.

See [Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)
and [plugin packaging](https://developers.openai.com/plugins/build/plugins).
