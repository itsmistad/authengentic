import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = fs.existsSync(path.join(here, 'rules/core.md')) ? here : path.resolve(here, '../..');
const { default: activation } = await import(path.join(root, 'src/hooks/authengentic-activate.js'));
const env = {
  ...process.env,
  AUTHENGENTIC_CONFIG_DIR: process.env.AUTHENGENTIC_CONFIG_DIR ||
    path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local/state'), 'opencode'),
};
const marker = 'AUTHENGENTIC SKILL ACTIVE AUTOMATICALLY';
const core = activation.readFirstFile(activation.ruleCandidates(root, here));
const skills = path.join(root, 'skills/authengentic/SKILL.md');

function context() {
  // OpenCode has no Claude hook-output character cap. Keep the learned digest
  // even when the shared activation helper would drop it for Claude's cap.
  return [activation.buildContext(core, '', '').replace('skills/authengentic/SKILL.md in this plugin', skills),
    activation.readLearnedBlock(env), activation.readDigest(env)].filter(Boolean).join('\n\n---\n\n');
}

function bridge(payload) {
  return new Promise(resolve => {
    try {
      const child = execFile(process.env.AUTHENGENTIC_PYTHON || 'python3',
        [path.join(root, 'src/hooks/opencode_lint.py')], {
          encoding: 'utf8', env, timeout: 15000, maxBuffer: 1024 * 1024, windowsHide: true,
        }, (error, stdout) => {
          if (!error) {
            try { return resolve(JSON.parse(stdout).warning || ''); } catch { /* Fail open. */ }
          }
          resolve('');
        });
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify(payload));
    } catch { resolve(''); }
  });
}

const writes = new Set(['write', 'edit', 'patch', 'apply_patch', 'multiedit']);
function localDirectory(location) {
  if (!location || typeof location.directory !== 'string' || !path.isAbsolute(location.directory)) return null;
  if (location.machine || location.remote || location.workspace || location.workspaceID) return null;
  return location.directory;
}

function filePaths(tool, args, metadata, modern) {
  if (Array.isArray(metadata?.files)) {
    const files = metadata.files.filter(f => f && f.status !== 'deleted' && typeof f.file === 'string')
      .map(f => f.file);
    if (modern || files.length) return files;
  }
  // V2 provides authoritative mutation metadata. Never infer a V2 patch
  // target or try to interpret remote machine:path identifiers.
  if (modern) return [];
  if (tool === 'patch' || tool === 'apply_patch') {
    return typeof args?.patchText === 'string'
      ? [...args.patchText.matchAll(/^\*\*\* (?:Add|Update) File: ([^\r\n]+)|^\*\*\* Move to: ([^\r\n]+)/gm)]
          .map(m => m[1] || m[2]) : [];
  }
  return typeof args?.filePath === 'string' ? [args.filePath] : [];
}

async function lintWrite(tool, args, metadata, directory, session, modern) {
  if (!directory || !writes.has(tool)) return '';
  const files = filePaths(tool, args, metadata, modern);
  if (!files.length) return '';
  return bridge({ kind: 'write', directory, files: files.slice(0, 64), session });
}

function learner() {
  const seen = new Set();
  return async (key, session, text) => {
    if (!key || seen.has(key) || typeof text !== 'string' || !text.trim()) return;
    seen.add(key);
    if (seen.size > 4096) seen.delete(seen.values().next().value);
    await bridge({ kind: 'reply', session, text: text.slice(0, 1024 * 1024) });
  };
}

async function setup(ctx) {
  const learn = learner();
  const directoryFor = async sessionID => {
    try {
      const session = await ctx.session.get({ sessionID });
      const directory = localDirectory(session?.location);
      // A plugin instance must not read a different workspace's files.
      return directory && directory === localDirectory(ctx.location) ? directory : null;
    } catch { return null; }
  };
  await ctx.session.hook('context', event => {
    if (!event.system.some(entry => entry.type === 'text' && entry.text.startsWith(marker))) {
      event.system.push({ type: 'text', text: context() });
    }
  });
  await ctx.tool.hook('execute.after', async event => {
    if (event.status !== 'completed' || !writes.has(event.tool) || !event.result) return;
    const directory = await directoryFor(event.sessionID);
    const warning = await lintWrite(event.tool, event.input, event.result.metadata, directory, event.sessionID, true);
    if (!warning) return;
    const original = event.result.content;
    event.result.content = [...(Array.isArray(original) ? original :
      typeof original === 'string' ? [{ type: 'text', text: original }] :
        typeof event.result.output === 'string' ? [{ type: 'text', text: event.result.output }] : []),
      { type: 'text', text: warning }];
  });

  const controller = new AbortController();
  // The subscription runs independently of setup; only completed visible text
  // is observed, never prompts, tool messages, or reasoning events.
  void (async () => {
    try {
      for await (const event of ctx.event.subscribe({
        types: ['session.text.ended'], signal: controller.signal,
      })) {
        if (event.type !== 'session.text.ended') continue;
        const data = event.data;
        if (!data || !await directoryFor(data.sessionID)) continue;
        await learn(event.id || `${data.sessionID}:${data.assistantMessageID}:${data.ordinal}`, data.sessionID, data.text);
      }
    } catch { /* Subscription failure must not disable lint or context. */ }
  })();
  return () => controller.abort();
}

// Legacy server-plugin adapter for OpenCode 1.x. The common modern plugin
// object supports both setup (V2) and server (V1).
async function server(ctx) {
  const learn = learner();
  const directory = ctx.directory;
  return {
    'experimental.chat.system.transform': async (_input, output) => {
      if (!output.system.some(text => text.startsWith(marker))) output.system.push(context());
    },
    'tool.execute.after': async (input, output) => {
      const warning = await lintWrite(input.tool, input.args, output.metadata, directory, input.sessionID, false);
      if (warning) output.output += '\n\n' + warning;
    },
    event: async ({ event }) => {
      if (event.type !== 'session.idle') return;
      const session = event.properties?.sessionID;
      if (!session) return;
      try {
        const response = await ctx.client.session.messages({ path: { id: session }, query: { limit: 20 } });
        const messages = response.data || [];
        // API ordering is not relied on. Only learn from the most recent
        // user turn, and deduplicate assistant message IDs.
        const sorted = [...messages].sort((a, b) => (b.info?.time?.created || 0) - (a.info?.time?.created || 0));
        const newestUser = sorted.findIndex(message => message.info?.role === 'user');
        if (newestUser < 0) return;
        for (const message of sorted.slice(0, newestUser)) {
          if (message.info?.role !== 'assistant' || message.info.error || !message.info.time?.completed) continue;
          await learn(message.info.id, session, (message.parts || [])
            .filter(part => part.type === 'text' && !part.synthetic && !part.ignored)
            .map(part => part.text).join('\n\n'));
        }
      } catch { /* Local learning is advisory. */ }
    },
  };
}

export default { id: 'authengentic', setup, server };
