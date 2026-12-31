#!/usr/bin/env node
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  FALLBACK_CONTEXT,
  MAX_CHARS,
  buildContext,
  digestPath,
  readDigest,
  readLearnedBlock,
  ruleCandidates,
  resolvePluginRoot,
  stripFrontmatter,
} = require('./authengentic-activate.js');

test('buildContext appends the learned block then the digest, each after a separator', () => {
  const out = buildContext(
    '---\nname: x\n---\nWrite plainly.',
    'LEARNED IN THIS ENVIRONMENT.\n- Dead words to delete: showcase',
    'YOUR RECURRING MISTAKES\n1. slop word (6).',
  );
  assert.match(out, /Write plainly\.\n\n---\n\nLEARNED IN THIS ENVIRONMENT\.[\s\S]*\n\n---\n\nYOUR RECURRING MISTAKES/);
});

test('buildContext drops the digest first when over the cap, keeps the learned block', () => {
  const rules = '---\nname: x\n---\n' + 'word '.repeat(500);
  const learned = 'LEARNED: showcase';
  const huge = 'x'.repeat(MAX_CHARS);
  const out = buildContext(rules, learned, huge);
  assert.ok(!out.includes('xxxx'));
  assert.match(out, /word word/);
  assert.match(out, /LEARNED: showcase/);
});

test('buildContext drops the learned block too when the rules alone fit', () => {
  const rules = '---\nname: x\n---\n' + 'word '.repeat(500);
  const out = buildContext(rules, 'y'.repeat(MAX_CHARS), 'z'.repeat(MAX_CHARS));
  assert.match(out, /word word/);
  assert.ok(!out.includes('yyyy'));
  assert.ok(!out.includes('zzzz'));
});

test('readLearnedBlock renders learned.json, or empty when there is nothing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'authengentic-'));
  fs.mkdirSync(path.join(dir, 'authengentic'));
  const file = path.join(dir, 'authengentic', 'learned.json');
  assert.equal(readLearnedBlock({ AUTHENGENTIC_CONFIG_DIR: dir }), '');
  fs.writeFileSync(file, JSON.stringify({ slop: ['showcase', 'boasts'], openers: [], closers: ['cheers'] }));
  const block = readLearnedBlock({ AUTHENGENTIC_CONFIG_DIR: dir });
  assert.match(block, /Dead words to delete: showcase, boasts/);
  assert.match(block, /Filler closers to avoid: cheers/);
  assert.doesNotMatch(block, /openers/i);
  fs.writeFileSync(file, JSON.stringify({ slop: [], openers: [], closers: [] }));
  assert.equal(readLearnedBlock({ AUTHENGENTIC_CONFIG_DIR: dir }), '');
});

test('readDigest returns an empty string when the file is absent', () => {
  assert.equal(readDigest({ AUTHENGENTIC_CONFIG_DIR: os.tmpdir() + '/authengentic-missing-' + Date.now() }), '');
});

test('digestPath honors AUTHENGENTIC_CONFIG_DIR, then CLAUDE_CONFIG_DIR', () => {
  assert.equal(digestPath({ AUTHENGENTIC_CONFIG_DIR: '/a' }), path.join('/a', 'authengentic', 'digest.md'));
  assert.equal(digestPath({ CLAUDE_CONFIG_DIR: '/b' }), path.join('/b', 'authengentic', 'digest.md'));
});

test('readDigest reads a digest that exists', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'authengentic-'));
  fs.mkdirSync(path.join(dir, 'authengentic'));
  fs.writeFileSync(path.join(dir, 'authengentic', 'digest.md'), '  the digest  \n');
  assert.equal(readDigest({ AUTHENGENTIC_CONFIG_DIR: dir }), 'the digest');
});

test('ruleCandidates tries the plugin root first, then paths from __dirname', () => {
  const list = ruleCandidates('/plug', '/repo/src/hooks');
  assert.equal(list[0], path.join('/plug', 'rules', 'core.md'));
  assert.equal(list[1], path.join('/repo', 'rules', 'core.md'));
  assert.ok(list.every((p) => p.endsWith(path.join('rules', 'core.md'))));
});

test('resolvePluginRoot reads PLUGIN_ROOT when Codex sets it', () => {
  assert.equal(resolvePluginRoot({ PLUGIN_ROOT: '/a/b' }), '/a/b');
});

test('resolvePluginRoot reads CLAUDE_PLUGIN_ROOT when Claude Code sets it', () => {
  assert.equal(resolvePluginRoot({ CLAUDE_PLUGIN_ROOT: '/c/d' }), '/c/d');
});

test('resolvePluginRoot prefers CLAUDE_PLUGIN_ROOT when both are set', () => {
  assert.equal(resolvePluginRoot({ CLAUDE_PLUGIN_ROOT: '/c/d', PLUGIN_ROOT: '/a/b' }), '/c/d');
});

test('resolvePluginRoot skips an unexpanded token and falls through to the next value', () => {
  assert.equal(resolvePluginRoot({ CLAUDE_PLUGIN_ROOT: '${CLAUDE_PLUGIN_ROOT}', PLUGIN_ROOT: '/a/b' }), '/a/b');
  assert.equal(resolvePluginRoot({ CLAUDE_PLUGIN_ROOT: '${CLAUDE_PLUGIN_ROOT}' }), '');
  assert.equal(resolvePluginRoot({}), '');
});

test('buildContext returns the fallback when promptText is empty', () => {
  assert.equal(buildContext(''), FALLBACK_CONTEXT);
});

test('stripFrontmatter removes a leading YAML block', () => {
  const input = '---\nname: authengentic\nversion: "1.0.0"\n---\nBody text.\n';
  assert.equal(stripFrontmatter(input), 'Body text.\n');
});

test('stripFrontmatter leaves text with no frontmatter untouched', () => {
  const input = 'Body text with no frontmatter.\n';
  assert.equal(stripFrontmatter(input), input);
});

test('buildContext includes the header and the stripped body', () => {
  const input = '---\nname: authengentic\n---\nWrite plainly.';
  const out = buildContext(input);
  assert.match(out, /AUTHENGENTIC SKILL ACTIVE AUTOMATICALLY/);
  assert.match(out, /Write plainly\./);
  assert.doesNotMatch(out, /^---/);
});

test('buildContext falls back when the payload exceeds MAX_CHARS', () => {
  const huge = '---\nname: authengentic\n---\n' + 'x'.repeat(MAX_CHARS + 500);
  assert.equal(buildContext(huge), FALLBACK_CONTEXT);
});

test('MAX_CHARS stays under the Claude Code 10,000-character hook cap', () => {
  assert.ok(MAX_CHARS < 10000);
});

test('FALLBACK_CONTEXT never mentions banning contractions (contradiction 1)', () => {
  assert.doesNotMatch(FALLBACK_CONTEXT.toLowerCase(), /no contractions|ban contractions/);
});

test('Codex SessionStart emits additionalContext JSON, Claude still emits text', () => {
  const { spawnSync } = require('node:child_process');
  const script = path.join(__dirname, 'authengentic-activate.js');
  const env = { ...process.env, AUTHENGENTIC_CONFIG_DIR: os.tmpdir() + '/authengentic-test-missing' };
  const codex = spawnSync(process.execPath, [script, '--codex'], { encoding: 'utf8', env });
  assert.equal(codex.status, 0, codex.stderr);
  const hook = JSON.parse(codex.stdout).hookSpecificOutput;
  assert.equal(hook.hookEventName, 'SessionStart');
  assert.match(hook.additionalContext, /AUTHENGENTIC SKILL ACTIVE/);
  const claude = spawnSync(process.execPath, [script], { encoding: 'utf8', env });
  assert.equal(claude.status, 0, claude.stderr);
  assert.equal(claude.stdout, hook.additionalContext);
});
