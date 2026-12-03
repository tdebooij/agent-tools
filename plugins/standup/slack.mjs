// Sends the standup to you on Slack, in one of two ways, set in ~/.config/standup/slack.json:
//   { "webhook": "https://hooks.slack.com/triggers/…", "variable": "standup" }
//     A Workflow Builder webhook whose workflow messages you; no app or admin needed.
//   { "token": "xoxp-…" }
//     A Slack app user token (chat:write, im:write); posts to your own DM.
// STANDUP_SLACK_WEBHOOK, STANDUP_SLACK_VARIABLE and STANDUP_SLACK_TOKEN override the file.
// With neither, send() says so and the card asks the agent to send it instead.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const configFile = () => join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'standup', 'slack.json');

export function config() {
  let file = {};
  try { file = JSON.parse(readFileSync(configFile(), 'utf8')) ?? {}; } catch { /* none yet */ }
  const pick = (env, key) => String(process.env[env] ?? file[key] ?? '').trim() || null;
  return { webhook: pick('STANDUP_SLACK_WEBHOOK', 'webhook'), variable: pick('STANDUP_SLACK_VARIABLE', 'variable') ?? 'standup', token: pick('STANDUP_SLACK_TOKEN', 'token') };
}

async function api(method, auth, body) {
  const base = process.env.STANDUP_SLACK_API || 'https://slack.com/api/';
  const res = await fetch(base + method, {
    method: 'POST',
    headers: { authorization: `Bearer ${auth}`, 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!data.ok) throw new Error(`${method}: ${data.error ?? 'failed'}`);
  return data;
}

async function viaWebhook(url, variable, text) {
  if (!/^https:\/\/hooks\.slack\.com\//.test(url) && !process.env.STANDUP_SLACK_API) throw new Error('the webhook is not a hooks.slack.com URL');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ [variable]: text }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`webhook: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
}

async function viaToken(auth, text) {
  const { user_id: user } = await api('auth.test', auth, {});
  // Your own DM: conversations.open with only yourself (needs im:write); posting to your user id works as a fallback.
  let channel = user;
  try { channel = (await api('conversations.open', auth, { users: user })).channel.id; } catch { /* keep the user id */ }
  await api('chat.postMessage', auth, { channel, text, unfurl_links: false, unfurl_media: false });
}

/** Send { mrkdwn, plain } texts. { sent: true, via } or { sent: false, reason }; never throws. */
export async function send({ mrkdwn, plain }) {
  const { webhook, variable, token } = config();
  if (!webhook && !token) return { sent: false, reason: 'no Slack webhook or token set up' };
  try {
    if (webhook) { await viaWebhook(webhook, variable, plain); return { sent: true, via: 'webhook' }; }
    await viaToken(token, mrkdwn);
    return { sent: true, via: 'token' };
  } catch (error) {
    return { sent: false, reason: error.message };
  }
}
