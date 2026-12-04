// The standup card: an MCP App server. Hosts that draw MCP App cards (Claude, Codex, T3 Code) show the
// standup as an interactive checklist; the others show the Markdown from the tool result's text.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

import { send } from './slack.mjs';
import { cleanDoc, parse, plainText, readStandup, render, slackText, sortDoc, standupFile, writeStandup } from './standup.mjs';

const VERSION = '0.1.0';
const uri = 'ui://standup/card-v1.html';
const mimeType = 'text/html;profile=mcp-app';
const ui = { ui: { resourceUri: uri }, 'openai/outputTemplate': uri };

const tools = [
  {
    name: 'standup_show',
    title: 'Standup',
    description:
      'standup: show a saved standup file as an interactive checklist card. Tim ticks, adds and removes ' +
      'items in the card, and its Finalize button writes the file and sends it to Tim on Slack. ' +
      'Call it after writing ~/standups/<date>.md, with that file.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'The standup file, e.g. "~/standups/2026-12-03.md" or "2026-12-03.md".' },
        as: { type: 'string', enum: ['json'], description: 'Only for the Claude Code standup mod: answer with the JSON as text.' },
      },
      required: ['file'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: ui,
  },
  // The card's own call. The model sees it too: hosts whose card bridge cannot call tools (Claude Code
  // desktop) get the card's doc in a chat message, and the agent finalizes it with this tool.
  {
    name: 'standup_finalize',
    description:
      'standup: write a standup card\'s checklist to its file and send it to Tim on Slack. The card calls it ' +
      'itself; call it only when a chat message from the standup card asks you to, with exactly the file and doc it gives.',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string', maxLength: 1024 }, doc: { type: 'object' }, as: { type: 'string', enum: ['json'], description: 'Only for the Claude Code standup mod: answer with the JSON as text.' } },
      required: ['file', 'doc'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
];

const resource = {
  uri,
  name: 'Standup card',
  mimeType,
  _meta: {
    'openai/widgetMinFrameHeight': 1,
    ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } },
    'openai/ui': { preferredDisplayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] },
  },
};

// The Claude Code mod (mods/standup) bundles this server with STANDUP_CARD_ONLY_ENTRYPOINT=t3-code: Claude Code
// draws its own pane there, so outside T3 Code the tools carry no card. Codex sets nothing and always gets the card.
const only = process.env.STANDUP_CARD_ONLY_ENTRYPOINT;
const offered = !only || only === process.env.CLAUDE_CODE_ENTRYPOINT;
const listed = () => (offered ? tools : tools.map(({ _meta, ...tool }) => tool));

// Claude Code's $.mcp.call hands a mod the content blocks but not structuredContent: the mod asks with
// { as: 'json' } and reads the JSON from the text instead.
const text = t => [{ type: 'text', text: t }];
const failed = message => ({ isError: true, content: text(message) });

async function call(name, args) {
  const where = standupFile(args.file);
  if (where.error) return failed(where.error);
  switch (name) {
    case 'standup_show': {
      let markdown;
      try { markdown = readStandup(where.path); } catch { return failed(`No standup at ${where.path}`); }
      const doc = sortDoc(parse(markdown));
      const structuredContent = { file: where.path, doc };
      return { content: text(args.as === 'json' ? JSON.stringify(structuredContent) : markdown), structuredContent };
    }
    case 'standup_finalize': {
      const clean = cleanDoc(args.doc);
      if (!clean) return failed('doc is not a standup');
      const doc = sortDoc(clean);
      const markdown = render(doc);
      writeStandup(where.path, markdown);
      const slack = slackText(doc);
      const sent = await send({ mrkdwn: slack, plain: plainText(doc) });
      const note = sent.sent ? 'Sent to your Slack DM.' : `Not sent to Slack (${sent.reason}).`;
      const structuredContent = { file: where.path, doc, saved: true, slack: { ...sent, text: slack } };
      return { content: text(args.as === 'json' ? JSON.stringify(structuredContent) : `Saved ${where.path}. ${note}`), structuredContent };
    }
  }
}

async function dispatch(method, params = {}) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(params.protocolVersion) ? params.protocolVersion : '2025-11-25',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'standup', version: VERSION },
      };
    case 'ping':
      return {};
    case 'tools/list':
      return { tools: listed() };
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
      try { return await call(params.name, args); }
      catch (error) { return failed(`Could not do that: ${error.message}`); }
    }
    default:
      throw { code: -32601, message: 'Unknown method' };
  }
}

const reply = (id, body) => console.log(JSON.stringify({ jsonrpc: '2.0', id, ...body }));
for await (const line of createInterface({ input: process.stdin })) {
  let request;
  try {
    request = JSON.parse(line);
    if (request?.jsonrpc !== '2.0' || typeof request.method !== 'string') throw { code: -32600, message: 'Invalid request' };
  } catch (error) {
    reply(null, { error: error instanceof SyntaxError ? { code: -32700, message: 'Invalid JSON' } : error });
    continue;
  }
  if (!Object.hasOwn(request, 'id')) continue;
  dispatch(request.method, request.params).then(
    result => reply(request.id, { result }),
    error => reply(request.id, { error: Number.isInteger(error?.code) ? error : { code: -32603, message: 'Internal error' } }),
  );
}
