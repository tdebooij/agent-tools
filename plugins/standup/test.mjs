// node --test plugins/standup/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse, render, slackText, sortDoc, standupFile } from './standup.mjs';

const SAMPLE = `# Standup Thursday 3 Dec — 8h: OmgevingsAlert 6h, Internal 2h

## Yesterday
**OmgevingsAlert**
- [ ] Homepage redesign ([website#209](https://github.com/o/website/pull/209))
- [x] Nuxt 4.7 ([website#204](https://github.com/o/website/pull/204))

**Internal**
- [ ] Mand skill

## Still open
- [ ] Pages CMS 3.0 ([#155](https://github.com/o/c/pull/155))
  - [ ] i18n ([#157](https://github.com/o/c/pull/157))
  - [x] Check content action ([#156](https://github.com/o/c/pull/156))
- [ ] WBSO form

## Blockers
- Homepage runs on mocked data; needs <backend> & endpoints
`;

// One server process per run, as hosts may start one per turn.
const isolated = mkdtempSync(join(tmpdir(), 'standup-config-'));
process.on('exit', () => rmSync(isolated, { recursive: true, force: true }));
function run(calls, env) {
  return new Promise((resolve, reject) => {
    // Never the real Slack config: an empty config folder and no Slack variables unless a test sets them.
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('STANDUP_')));
    const child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], { env: { ...clean, XDG_CONFIG_HOME: isolated, ...env } });
    let out = '', err = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('close', code => {
      if (code !== 0) return reject(new Error(err));
      const replies = out.trim().split('\n').map(l => JSON.parse(l));
      resolve(calls.map((_, id) => replies.find(r => r.id === id)));
    });
    child.stdin.end(calls.map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', id, method, params })).join('\n') + '\n');
  });
}
const tool = (name, args = {}) => ['tools/call', { name, arguments: args }];
function folder() {
  const dir = mkdtempSync(join(tmpdir(), 'standup-card-'));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('parses the skill format and writes it back, ticked items first', () => {
  const doc = sortDoc(parse(SAMPLE));
  assert.equal(doc.title, 'Standup Thursday 3 Dec — 8h: OmgevingsAlert 6h, Internal 2h');
  assert.deepEqual(doc.sections.map(s => s.heading), ['Yesterday', 'Still open', 'Blockers']);
  assert.deepEqual(doc.sections[0].groups.map(g => g.name), ['OmgevingsAlert', 'Internal']);
  assert.equal(doc.sections[0].groups[0].items[0].text.startsWith('Nuxt'), true);
  const cms = doc.sections[1].groups[0].items[0];
  assert.deepEqual(cms.children.map(c => c.done), [true, false]);
  assert.equal(doc.sections[2].groups[0].items[0].done, null);

  const md = render(doc);
  assert.match(md, /\*\*OmgevingsAlert\*\*\n- \[x\] Nuxt 4\.7 .*\n- \[ \] Homepage redesign/);
  assert.match(md, /- \[ \] Pages CMS 3\.0 .*\n {2}- \[x\] Check content action .*\n {2}- \[ \] i18n/);
  assert.match(md, /\n\n\*\*Internal\*\*\n/);
  assert.match(md, /## Blockers\n- Homepage runs on mocked data/);
  assert.deepEqual(parse(md), parse(render(parse(md))), 'render → parse is stable');
});

test('leaves out empty sections', () => {
  const doc = parse(SAMPLE);
  doc.sections[2].groups[0].items = [];
  assert.doesNotMatch(render(doc), /Blockers/);
});

test('Slack text: marks, links and escaping', () => {
  const text = slackText(sortDoc(parse(SAMPLE)));
  assert.match(text, /^\*Standup Thursday/);
  assert.match(text, /\n_OmgevingsAlert_\n☑️ Nuxt 4\.7 \(<https:\/\/github\.com\/o\/website\/pull\/204\|website#204>\)\n🔲 Homepage/);
  assert.match(text, /  ☑️ Check content action/);
  assert.match(text, /• Homepage runs on mocked data; needs &lt;backend&gt; &amp; endpoints/);
  assert.doesNotMatch(text, /\[x\]|\]\(/);
});

test('only files in the standups folder', () => {
  const f = folder();
  process.env.STANDUP_DIR = f.dir;
  try {
    assert.ok(standupFile('2026-12-03.md').path?.endsWith('2026-12-03.md'));
    assert.ok(standupFile(join(f.dir, '2026-12-03.md')).path);
    assert.ok(standupFile('../evil.md').error);
    assert.ok(standupFile('/etc/passwd').error);
    assert.ok(standupFile('notes.txt').error);
  } finally { delete process.env.STANDUP_DIR; f.done(); }
});

test('lists the show tool with the card, finalize for the card and the agent', async () => {
  const [init, list, resources, read] = await run([
    ['initialize', { protocolVersion: '2025-11-25' }], ['tools/list'], ['resources/list'], ['resources/read', { uri: 'ui://standup/card-v1.html' }],
  ]);
  assert.equal(init.result.serverInfo.name, 'standup');
  const byName = Object.fromEntries(list.result.tools.map(t => [t.name, t]));
  assert.equal(byName.standup_show._meta.ui.resourceUri, resources.result.resources[0].uri);
  assert.equal(byName.standup_show._meta['openai/outputTemplate'], resources.result.resources[0].uri);
  assert.deepEqual(byName.standup_finalize._meta.ui.visibility, ['model', 'app']);
  assert.equal(read.result.contents[0].mimeType, 'text/html;profile=mcp-app');
  assert.match(read.result.contents[0].text, /ui\/message/);
  assert.match(read.result.contents[0].text, /standup_finalize/);
});

test('bundled in the Claude Code mod, the tools carry no card outside T3 Code', async () => {
  const gate = { STANDUP_CARD_ONLY_ENTRYPOINT: 't3-code' };
  const [list, resources] = await run([['tools/list'], ['resources/list']], { ...gate, CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' });
  assert.deepEqual(list.result.tools.map(t => t.name), ['standup_show', 'standup_finalize']);
  assert.ok(list.result.tools.every(t => t._meta === undefined));
  assert.deepEqual(resources.result.resources, []);
  const [inT3] = await run([['tools/list']], { ...gate, CLAUDE_CODE_ENTRYPOINT: 't3-code' });
  assert.ok(inT3.result.tools[0]._meta.ui.resourceUri);
});

test('as: json puts the structured result in the text, for the Claude Code mod', async () => {
  const f = folder();
  try {
    writeFileSync(join(f.dir, '2026-12-03.md'), SAMPLE);
    const env = { STANDUP_DIR: f.dir };
    const [plainShow, jsonShow] = await run([tool('standup_show', { file: '2026-12-03.md' }), tool('standup_show', { file: '2026-12-03.md', as: 'json' })], env);
    assert.equal(plainShow.result.content[0].text, SAMPLE);
    assert.deepEqual(JSON.parse(jsonShow.result.content[0].text), jsonShow.result.structuredContent);
    const [done] = await run([tool('standup_finalize', { file: '2026-12-03.md', doc: jsonShow.result.structuredContent.doc, as: 'json' })], env);
    assert.equal(JSON.parse(done.result.content[0].text).saved, true);
  } finally { f.done(); }
});

test('show, then finalize without Slack: saves the file and hands Slack to the agent', async () => {
  const f = folder();
  try {
    const file = join(f.dir, '2026-12-03.md');
    writeFileSync(file, SAMPLE);
    const env = { STANDUP_DIR: f.dir, STANDUP_SLACK_TOKEN: '', XDG_CONFIG_HOME: f.dir };
    const [shown] = await run([tool('standup_show', { file: '2026-12-03.md' })], env);
    assert.equal(shown.result.content[0].text, SAMPLE);
    const doc = shown.result.structuredContent.doc;

    // What the card sends after ticking "Mand skill", removing "WBSO form" and adding an item.
    doc.sections[0].groups[1].items[0].done = true;
    doc.sections[1].groups[0].items = doc.sections[1].groups[0].items.filter(i => !i.text.startsWith('WBSO'));
    doc.sections[1].groups[0].items.push({ id: 'n1', text: 'Reply to Rick', done: false, children: [] });
    const [done] = await run([tool('standup_finalize', { file: shown.result.structuredContent.file, doc })], env);
    const out = done.result.structuredContent;
    assert.equal(out.saved, true);
    assert.equal(out.slack.sent, false);
    assert.match(out.slack.reason, /no Slack webhook or token/);
    const md = readFileSync(file, 'utf8');
    assert.match(md, /- \[x\] Mand skill/);
    assert.doesNotMatch(md, /WBSO/);
    assert.match(md, /- \[ \] Reply to Rick/);

    const [outside] = await run([tool('standup_finalize', { file: '/tmp/x.md', doc })], env);
    assert.equal(outside.result.isError, true);
  } finally { f.done(); }
});

test('finalize with a token posts to your own DM', async () => {
  const f = folder();
  const seen = [];
  const slack = createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      seen.push({ method: req.url.slice(1), auth: req.headers.authorization, body: JSON.parse(body || '{}') });
      const reply = { 'auth.test': { ok: true, user_id: 'U1' }, 'conversations.open': { ok: true, channel: { id: 'D1' } }, 'chat.postMessage': { ok: true } }[req.url.slice(1)];
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(reply ?? { ok: false, error: 'unknown_method' }));
    });
  });
  await new Promise(r => slack.listen(0, '127.0.0.1', r));
  try {
    writeFileSync(join(f.dir, 'a.md'), SAMPLE);
    const env = { STANDUP_DIR: f.dir, STANDUP_SLACK_TOKEN: 'xoxp-test', STANDUP_SLACK_API: `http://127.0.0.1:${slack.address().port}/` };
    const doc = sortDoc(parse(SAMPLE));
    const [done] = await run([tool('standup_finalize', { file: 'a.md', doc })], env);
    assert.equal(done.result.structuredContent.slack.sent, true);
    assert.deepEqual(seen.map(s => s.method), ['auth.test', 'conversations.open', 'chat.postMessage']);
    assert.equal(seen[0].auth, 'Bearer xoxp-test');
    assert.equal(seen[1].body.users, 'U1');
    assert.equal(seen[2].body.channel, 'D1');
    assert.match(seen[2].body.text, /☑️ Nuxt/);
  } finally { slack.close(); f.done(); }
});

test('finalize with a Workflow Builder webhook posts plain text in the variable', async () => {
  const f = folder();
  const seen = [];
  const hook = createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => { seen.push(JSON.parse(body)); res.end('{"ok":true}'); });
  });
  await new Promise(r => hook.listen(0, '127.0.0.1', r));
  try {
    writeFileSync(join(f.dir, 'a.md'), SAMPLE);
    const url = `http://127.0.0.1:${hook.address().port}/`;
    const env = { STANDUP_DIR: f.dir, STANDUP_SLACK_WEBHOOK: url, STANDUP_SLACK_API: url, STANDUP_SLACK_TOKEN: 'xoxp-unused' };
    const [done] = await run([tool('standup_finalize', { file: 'a.md', doc: sortDoc(parse(SAMPLE)) })], env);
    assert.deepEqual(done.result.structuredContent.slack.sent, true);
    assert.equal(seen.length, 1);
    const text = seen[0].standup;
    assert.match(text, /^Standup Thursday/);
    assert.match(text, /\nOmgevingsAlert:\n☑️ Nuxt 4\.7\n🔲 Homepage redesign\n/);
    assert.match(text, /\n\u2003\u2003☑️ Check content action\n/);
    assert.doesNotMatch(text, /#\d/);
    assert.match(text, /\n\nInternal:\n/);
    assert.match(text, /\nBLOCKERS\n• Homepage runs on mocked data; needs <backend> & endpoints/);
    assert.doesNotMatch(text, /https?:|\*/);
  } finally { hook.close(); f.done(); }
});
