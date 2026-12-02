// node mods/pr-review-hud/t3-card/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Each run is one server process, as T3 starts one per turn; the folder keeps the review between runs.
function run(calls, { data, env = {} } = {}) {
  const input = calls.map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', id, method, params })).join('\n') + '\n';
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
    env: { ...process.env, PR_REVIEW_HUD_DATA: data, ...env }, input, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim().split('\n').map(line => JSON.parse(line));
}
const tool = (name, args = {}) => ['tools/call', { name, arguments: args }];
const withData = body => () => {
  const data = mkdtempSync(join(tmpdir(), 'pr-review-card-'));
  try { body(data); } finally { rmSync(data, { recursive: true, force: true }); }
};

const ISSUES = [
  { id: '2', severity: 'minor', title: 'Naming', what: 'x', fix: 'y' },
  { id: '1', severity: 'blocking', title: 'SQL injection', file: 'api.ts', line: 4, what: 'Raw input in a query.', fix: 'Bind it.' },
];
const OPTIONS = [
  { label: 'Bind the parameter', isRecommended: true, diff: '--- a/api.ts\n+++ b/api.ts\n@@ -4,1 +4,1 @@\n-q(`${id}`)\n+q("?", id)' },
  { label: 'Leave as-is' },
];

test('lists the two review tools with the card, and the card resource', withData(data => {
  const [init, list, resources, read] = run([['initialize', { protocolVersion: '2025-11-25' }], ['tools/list'], ['resources/list'], ['resources/read', { uri: 'ui://pr-review-hud/card-v1.html' }]], { data });
  assert.equal(init.result.serverInfo.name, 'pr-review-hud');
  const byName = Object.fromEntries(list.result.tools.map(t => [t.name, t]));
  assert.equal(byName.review_start._meta.ui.resourceUri, resources.result.resources[0].uri);
  assert.equal(byName.review_update._meta.ui.resourceUri, resources.result.resources[0].uri);
  assert.deepEqual(byName.review_state._meta.ui.visibility, ['app']);
  assert.deepEqual(byName.review_pick._meta.ui.visibility, ['app']);
  assert.match(read.result.contents[0].text, /ui\/message/);
  assert.equal(read.result.contents[0].mimeType, 'text/html;profile=mcp-app');
}));

test('is offered only under the entrypoint the plugin names', withData(data => {
  const only = { PR_REVIEW_HUD_ONLY_ENTRYPOINT: 't3-code' };
  const [tools, call] = run([['tools/list'], tool('review_state')], { data, env: { ...only, CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' } });
  assert.deepEqual(tools.result.tools, []);
  assert.ok(call.error);
  const [shown] = run([['tools/list']], { data, env: { ...only, CLAUDE_CODE_ENTRYPOINT: 't3-code' } });
  assert.ok(shown.result.tools.some(t => t.name === 'review_update'));
}));

test('a review runs across processes: overview, an issue, the pick, then its status', withData(data => {
  const [fetching] = run([tool('review_start', { pr: '#7', title: 'Fix login' })], { data });
  assert.equal(fetching.result.structuredContent.view, 'line');

  const [overview] = run([tool('review_start', { pr: '#7', title: 'Fix login', verdict: 'fix-issues', issues: ISSUES })], { data });
  const sc = overview.result.structuredContent;
  assert.equal(sc.view, 'overview');
  assert.deepEqual(sc.review.issues.map(i => i.id), ['1', '2'], 'sorted blocking first');
  assert.equal(sc.review.phase, 'walkthrough');

  // One question at a time: an open issue is only presented with at least two options.
  const [bare] = run([tool('review_update', { currentIssueId: '1' })], { data });
  assert.equal(bare.result.isError, true);
  const [one] = run([tool('review_update', { currentIssueId: '1', options: [OPTIONS[0]] })], { data });
  assert.equal(one.result.isError, true);

  const [shown] = run([tool('review_update', { currentIssueId: '1', code: { source: 'q(`${id}`)', startLine: 4 }, options: OPTIONS })], { data });
  assert.equal(shown.result.structuredContent.view, 'issue');
  assert.equal(shown.result.structuredContent.issueId, '1');

  const [picked, again] = run([tool('review_pick', { issueId: '1', label: 'Bind the parameter' }), tool('review_pick', { issueId: '1', label: 'Leave as-is' })], { data });
  assert.equal(picked.result.structuredContent.isNew, true);
  assert.equal(again.result.structuredContent.isNew, false, 'the first pick stands');

  const [settled] = run([tool('review_update', { statuses: [{ id: '1', status: 'fixed', note: 'bound' }, { id: '9', status: 'fixed' }] })], { data });
  assert.deepEqual(settled.result.structuredContent.settled, ['1']);
  assert.match(settled.result.content[0].text, /unknown ids: 9/);

  const [state] = run([tool('review_state')], { data });
  const issue = state.result.structuredContent.review.issues.find(i => i.id === '1');
  assert.equal(issue.status, 'fixed');
  assert.equal(issue.decision, 'Bind the parameter');
  assert.match(state.result.content[0].text, /1\/2 handled/);

  const [done] = run([tool('review_update', { phase: 'done' })], { data });
  assert.equal(done.result.structuredContent.view, 'overview');
  run([tool('review_clear')], { data });
  const [cleared] = run([tool('review_state')], { data });
  assert.equal(cleared.result.structuredContent.review, null);
}));

test('new options for an issue clear its earlier pick', withData(data => {
  run([tool('review_start', { pr: '#7', title: 'Fix login', issues: ISSUES }), tool('review_update', { currentIssueId: '1', options: OPTIONS }), tool('review_pick', { issueId: '1', label: 'Leave as-is' })], { data });
  const [, state] = run([tool('review_update', { currentIssueId: '1', options: OPTIONS }), tool('review_state')], { data });
  assert.equal(state.result.structuredContent.review.issues.find(i => i.id === '1').decision, undefined);
}));

test('a review of another PR replaces the old one; the same PR keeps statuses', withData(data => {
  run([tool('review_start', { pr: '#7', title: 'Fix login', issues: ISSUES }), tool('review_update', { statuses: [{ id: '2', status: 'skipped' }] })], { data });
  const [same] = run([tool('review_start', { pr: '#7', title: 'Fix login', issues: ISSUES })], { data });
  assert.equal(same.result.structuredContent.review.issues.find(i => i.id === '2').status, 'skipped');
  const [other] = run([tool('review_start', { pr: '#8', title: 'Other' })], { data });
  assert.deepEqual(other.result.structuredContent.review.issues, []);
}));

test('review_update without a review asks for review_start first', withData(data => {
  const [res] = run([tool('review_update', { phase: 'done' })], { data });
  assert.equal(res.result.isError, true);
  assert.match(res.result.content[0].text, /review_start first/);
}));

test('the same overview sent again draws no second overview card', withData(data => {
  run([tool('review_start', { pr: '#7', title: 'Fix login', verdict: 'fix-issues', issues: ISSUES })], { data });
  const [again] = run([tool('review_start', { pr: '#7', title: 'Fix login', verdict: 'fix-issues', issues: ISSUES, currentIssueId: '1' })], { data });
  assert.equal(again.result.structuredContent.view, 'none');
  assert.match(again.result.content[0].text, /review_update/);
  const [open] = run([tool('review_start', { pr: '#7', title: 'Fix login' })], { data });
  assert.equal(open.result.structuredContent.view, 'overview', '/pr-review-hud open still redraws it');
  const [changed] = run([tool('review_start', { pr: '#7', title: 'Fix login', verdict: 'ready', issues: ISSUES })], { data });
  assert.equal(changed.result.structuredContent.view, 'overview');
}));
