import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'authengentic-opencode-'));
process.env.AUTHENGENTIC_CONFIG_DIR = path.join(temp, 'state');
const directory = path.join(temp, 'project');
const bucket = path.join(temp, 'state/authengentic');
fs.mkdirSync(directory);
const { default: plugin } = await import('../integrations/opencode/index.js');
const bad = 'Moreover, we should leverage this robust, seamless solution; it has been transformative.\n';
function readLog() {
  return fs.readFileSync(path.join(bucket, 'observations.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
}
function git(...args) {
  execFileSync('git', ['-C', directory, ...args], { stdio: 'ignore' });
}

test('V2 context, write/edit/patch, baseline, filtering and completed text learning', async () => {
  git('init');
  fs.writeFileSync(path.join(directory, 'tracked.md'), bad);
  git('add', 'tracked.md');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'baseline');
  fs.writeFileSync(path.join(directory, 'new.md'), bad);
  fs.writeFileSync(path.join(directory, 'code.js'), bad);
  fs.writeFileSync(path.join(directory, 'ignored.md'), '<!-- authengentic-lint: ignore -->\n' + bad);
  fs.writeFileSync(path.join(temp, 'outside.md'), bad);
  fs.symlinkSync(path.join(temp, 'outside.md'), path.join(directory, 'link.md'));
  const hooks = {};
  let options;
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const events = [
    { id: 'e1', type: 'session.text.ended', data: { sessionID: 's', assistantMessageID: 'a', ordinal: 0, text: bad } },
    { id: 'e1', type: 'session.text.ended', data: { sessionID: 's', assistantMessageID: 'a', ordinal: 0, text: bad } },
    { id: 'e2', type: 'session.text.ended', data: { sessionID: 'other', text: bad } },
    { id: 'e3', type: 'session.reasoning.ended', data: { sessionID: 's', text: bad } },
  ];
  const cleanup = await plugin.setup({
    location: { directory },
    session: {
      hook: async (name, fn) => { hooks[name] = fn; },
      get: async ({ sessionID }) => ({ location: { directory: sessionID === 's' ? directory : temp } }),
    },
    tool: { hook: async (name, fn) => { hooks[name] = fn; } },
    event: { subscribe: opts => {
      options = opts;
      return (async function*() { await wait; yield* events; })();
    } },
  });
  assert.deepEqual(options.types, ['session.text.ended']);
  let request = { system: [{ type: 'text', text: 'original' }] };
  hooks.context(request);
  hooks.context(request);
  assert.equal(request.system.length, 2);
  assert.match(request.system[1].text, /AUTHENGENTIC SKILL ACTIVE AUTOMATICALLY/);
  const output = { content: [{ type: 'text', text: 'original' }, { type: 'file', url: 'file://original' }],
    metadata: { files: [{ file: 'new.md', status: 'added' }, { file: 'tracked.md', status: 'modified' },
      ...['code.js', 'ignored.md', 'link.md', '../outside.md', 'remote:new.md'].map(file => ({ file, status: 'modified' })),
      { file: 'new.md', status: 'deleted' }] }, output: 'original output' };
  await hooks['execute.after']({ tool: 'patch', sessionID: 's', status: 'completed', result: output });
  assert.equal(output.content.length, 3);
  assert.equal(output.content[0].text, 'original');
  assert.equal(output.content[1].type, 'file');
  assert.match(output.content[2].text, /new\.md: .*above baseline/);
  assert.doesNotMatch(output.content[2].text, /tracked\.md|code\.js|ignored\.md|link\.md|outside\.md/);
  assert.equal(output.output, 'original output');
  assert.ok(readLog().every(row => row.source === 'post_tool_use'));
  const before = readLog().length;
  for (const [tool, status, sessionID] of [['write', 'error', 's'], ['read', 'completed', 's'], ['edit', 'completed', 'other']]) {
    const result = { content: 'original', metadata: { files: [{ file: 'new.md', status: 'modified' }] } };
    await hooks['execute.after']({ tool, status, sessionID, result });
    assert.equal(result.content, 'original');
  }
  assert.equal(readLog().length, before);
  for (const tool of ['write', 'edit']) {
    const result = { content: 'original', metadata: { files: [{ file: 'new.md', status: 'modified' }] } };
    await hooks['execute.after']({ tool, status: 'completed', sessionID: 's', result });
    assert.equal(result.content[0].text, 'original');
    assert.match(result.content[1].text, /Authengentic post-write check/);
  }
  release();
  for (let attempt = 0; attempt < 100 && !readLog().some(row => row.source === 'stop'); attempt++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  await new Promise(resolve => setTimeout(resolve, 100));
  const replies = readLog().filter(row => row.source === 'stop');
  assert.ok(replies.length > 0);
  assert.equal(new Set(replies.map(row => row.rule)).size, replies.length);
  assert.ok(fs.existsSync(path.join(bucket, 'profile.json')));
  const digest = fs.readFileSync(path.join(bucket, 'digest.md'), 'utf8').trim();
  request = { system: [] };
  hooks.context(request);
  assert.ok(request.system[0].text.includes(digest));
  cleanup();
  assert.ok(options.signal.aborted);
});

test('V1 adapter injects context, lints file and learns visible assistant messages once', async () => {
  const hooks = await plugin.server({ directory, client: { session: { messages: async () => ({ data: [
    { info: { role: 'user', id: 'u', time: { created: 1 } }, parts: [{ type: 'text', text: bad }] },
    { info: { role: 'assistant', id: 'a', time: { created: 2, completed: 3 } }, parts: [{ type: 'text', text: bad }, { type: 'reasoning', text: 'internal' }] },
  ] }) } } });
  const context = { system: [] };
  await hooks['experimental.chat.system.transform']({}, context);
  assert.match(context.system[0], /AUTHENGENTIC/);
  const output = { output: 'original', metadata: {} };
  await hooks['tool.execute.after']({ tool: 'edit', sessionID: 'legacy', args: { filePath: path.join(directory, 'new.md') } }, output);
  assert.match(output.output, /original\n\nAuthengentic/);
  const event = { event: { type: 'session.idle', properties: { sessionID: 'legacy' } } };
  await hooks.event(event);
  const count = readLog().length;
  await hooks.event(event);
  assert.equal(readLog().length, count);
  assert.ok(readLog().some(row => row.session === 'legacy' && row.source === 'stop'));
});

test.after(() => fs.rmSync(temp, { recursive: true, force: true }));
