// pr-review-hud's card for T3 Code: an MCP App server. T3 draws no pane or band, but it draws a
// card for each call to a tool with a ui:// resource, and the card can post the user's pick to the chat.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

import { PHASES, SEVERITIES, STATUSES, VERDICTS, choose, load, save, start, summary, update } from './review.mjs';

const VERSION = '0.4.0';
const uri = 'ui://pr-review-hud/card-v1.html';
const mimeType = 'text/html;profile=mcp-app';

// ---------- schemas (the mod's, hooks/register.tsx) ----------

const ISSUE = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'Stable id, e.g. "1", "2"… in presentation order.' },
    severity: { type: 'string', enum: SEVERITIES },
    title: { type: 'string', description: 'One short line naming the issue.' },
    file: { type: 'string', description: 'Repo-relative path.' },
    line: { type: 'number' },
    what: { type: 'string', description: 'What exactly is wrong and why it matters (markdown, 1-3 sentences).' },
    fix: { type: 'string', description: 'How to fix it: the recommended option in 1-3 sentences (markdown).' },
    status: { type: 'string', enum: STATUSES },
  },
  required: ['severity', 'title', 'what', 'fix'],
};
const SNIPPET = {
  type: 'object',
  description: 'The code the issue is about, as it stands in the PR: ~5-20 lines around the problem.',
  properties: {
    path: { type: 'string' },
    startLine: { type: 'number', description: '1-based line number of the first line.' },
    source: { type: 'string' },
  },
  required: ['source'],
};
const OPTIONS = {
  type: 'array',
  description:
    'The fix options the user picks from in the card (2-4, recommended one first, include ' +
    '"leave as-is" when defensible). Add a diff when seeing the change helps the choice; a sentence is enough for small or obvious changes.',
  items: {
    type: 'object',
    properties: {
      label: { type: 'string', description: 'Short button label, 2-6 words.' },
      description: { type: 'string', description: 'One sentence: what this option does and its trade-off.' },
      diff: { type: 'string', description: 'Unified diff of the change, with ---/+++ and @@ -a,b +c,d @@ hunk headers. Omit for non-code options.' },
      isRecommended: { type: 'boolean' },
    },
    required: ['label'],
  },
};

const ui = { ui: { resourceUri: uri }, 'openai/outputTemplate': uri };
const tools = [
  {
    name: 'review_start',
    title: 'PR review',
    description:
      'pr-review-hud: start or replace the review, drawn as a PR overview card in the chat. ' +
      'Call once when the target PR is resolved (phase "fetching", just pr + title), and again ' +
      'after reviewing with problem, approach, verdict, verdictReason and ALL issues sorted ' +
      'blocking → major → minor (phase "walkthrough"). Issues with an id already shown keep their status. ' +
      'Present issues with review_update, not with another review_start.',
    inputSchema: {
      type: 'object',
      properties: {
        pr: { type: 'string', description: 'PR number or branch, e.g. "#123".' },
        title: { type: 'string', description: 'PR title.' },
        url: { type: 'string' },
        phase: { type: 'string', enum: PHASES },
        problem: { type: 'string', description: 'What problem the PR addresses, in 1-2 sentences.' },
        approach: { type: 'string', description: 'How the PR solves it, in 1-2 sentences.' },
        verdict: {
          type: 'string',
          enum: VERDICTS,
          description:
            '"ready": mergeable as is or with minor nits. "fix-issues": salvageable, fix first. ' +
            '"redo": the PR does not solve the problem or introduces more problems than it fixes.',
        },
        verdictReason: { type: 'string', description: 'One line explaining the verdict.' },
        issues: { type: 'array', items: ISSUE },
      },
      required: ['pr', 'title'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    _meta: ui,
  },
  {
    name: 'review_update',
    title: 'PR review',
    description:
      'pr-review-hud: update the review during the walkthrough. To present an issue, set ' +
      'currentIssueId together with `code` (the snippet in question) and `options` (fix ' +
      'options with diffs): the issue is drawn as a card in the chat, the user picks there, and the pick arrives as their next ' +
      'message ("Issue <id>: <label>"). Set an issue status to fixed/skipped/backend once it ' +
      'is done; set phase "done" at the end. Use addIssues for issues found later.',
    inputSchema: {
      type: 'object',
      properties: {
        phase: { type: 'string', enum: PHASES },
        currentIssueId: { type: 'string' },
        code: SNIPPET,
        options: OPTIONS,
        verdict: { type: 'string', enum: VERDICTS },
        verdictReason: { type: 'string' },
        statuses: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              status: { type: 'string', enum: STATUSES },
              note: { type: 'string', description: 'What was done, a few words.' },
            },
            required: ['id', 'status'],
          },
        },
        addIssues: { type: 'array', items: ISSUE },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    _meta: ui,
  },
  // The card's own calls: hidden from the model.
  {
    name: 'review_state',
    description: 'The review as it stands now, for the card.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'review_pick',
    description: 'Keep the user’s pick for an issue, for the card.',
    inputSchema: {
      type: 'object',
      properties: { issueId: { type: 'string', maxLength: 64 }, label: { type: 'string', maxLength: 2000 } },
      required: ['issueId', 'label'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'review_clear',
    description: 'pr-review-hud: forget the review in this folder (the user asked to clear or reset the HUD).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  },
];

const resource = {
  uri,
  name: 'PR review card',
  mimeType,
  _meta: {
    'openai/widgetMinFrameHeight': 1,
    ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } },
    'openai/ui': { preferredDisplayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] },
  },
};

const text = t => [{ type: 'text', text: t }];
const failed = message => ({ isError: true, content: text(message) });

const OVERVIEW = ['pr', 'title', 'url', 'phase', 'problem', 'approach', 'verdict', 'verdictReason'];
const overviewOf = r => JSON.stringify([OVERVIEW.map(k => r[k]), r.issues.map(i => [i.id, i.severity, i.title, i.file, i.line, i.what, i.fix, i.status])]);
const sameOverview = (prev, next) => prev !== null && overviewOf(prev) === overviewOf(next);

// What a card draws: `view` says which part of the review this call is about.
function call(name, args) {
  const prev = load();
  switch (name) {
    case 'review_start': {
      const out = start(prev, args);
      if (out.error) return failed(out.error);
      // The same overview sent again (often to present the first issue) would draw a second, identical card.
      if (Array.isArray(args.issues) && sameOverview(prev, out.review)) {
        return { content: text(summary(prev) + ' · overview already shown: present issues with review_update.'), structuredContent: { view: 'none', review: prev } };
      }
      save(out.review);
      const view = out.review.phase === 'fetching' && out.review.issues.length === 0 ? 'line' : 'overview';
      return { content: text(summary(out.review)), structuredContent: { view, review: out.review } };
    }
    case 'review_update': {
      const out = update(prev, args);
      if (out.error) return failed(out.error);
      save(out.review);
      const done = args.phase === 'done';
      const view = out.presented ? 'issue' : done ? 'overview' : 'line';
      return {
        content: text(summary(out.review) + out.warn),
        structuredContent: { view, review: out.review, issueId: out.presented, settled: out.settled, done },
      };
    }
    case 'review_state':
      return { content: text(prev ? summary(prev) : 'No review.'), structuredContent: { review: prev } };
    case 'review_pick': {
      const out = choose(prev, args.issueId, args.label);
      if (out.isNew) save(out.review);
      return { content: text(out.isNew ? 'Pick kept.' : 'Already decided.'), structuredContent: { review: out.review, isNew: out.isNew } };
    }
    case 'review_clear':
      save(null);
      return { content: text('PR review cleared.') };
  }
}

// Offered only under the Claude Code entrypoint the plugin names (t3-code): elsewhere the mod draws the HUD.
const only = process.env.PR_REVIEW_HUD_ONLY_ENTRYPOINT;
const offered = !only || only === process.env.CLAUDE_CODE_ENTRYPOINT;

function dispatch(method, params = {}) {
  if (!offered && ['tools/call', 'resources/read'].includes(method)) throw { code: -32602, message: 'The PR review card is not offered here' };
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(params.protocolVersion) ? params.protocolVersion : '2025-11-25',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'pr-review-hud', version: VERSION },
      };
    case 'ping':
      return {};
    case 'tools/list':
      return { tools: offered ? tools : [] };
    case 'resources/list':
      return { resources: offered ? [resource] : [] };
    case 'resources/templates/list':
      return { resourceTemplates: [] };
    case 'resources/read':
      if (params.uri !== uri) throw { code: -32602, message: 'Unknown resource' };
      return { contents: [{ ...resource, text: readFileSync(new URL('./card.html', import.meta.url), 'utf8') }] };
    case 'tools/call': {
      const args = params.arguments ?? {};
      if (!tools.some(t => t.name === params.name) || typeof args !== 'object' || Array.isArray(args)) {
        throw { code: -32602, message: 'Unknown tool or arguments' };
      }
      if (params.name === 'review_pick' && (typeof args.issueId !== 'string' || typeof args.label !== 'string' || !args.label.trim())) {
        throw { code: -32602, message: 'issueId and label are required' };
      }
      try { return call(params.name, args); }
      catch (error) { return failed(`Could not keep the review: ${error.message}`); }
    }
    default:
      throw { code: -32601, message: 'Unknown method' };
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  let request;
  try {
    request = JSON.parse(line);
    if (request?.jsonrpc !== '2.0' || typeof request.method !== 'string') throw { code: -32600, message: 'Invalid request' };
    if (!Object.hasOwn(request, 'id')) continue;
    console.log(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: dispatch(request.method, request.params) }));
  } catch (error) {
    const fallback = error instanceof SyntaxError ? { code: -32700, message: 'Invalid JSON' } : { code: -32603, message: 'Internal error' };
    console.log(JSON.stringify({ jsonrpc: '2.0', id: request?.id ?? null, error: Number.isInteger(error.code) ? error : fallback }));
  }
}
