# Standup card

The [`standup`](../../.agents/skills/standup/SKILL.md) skill's checklist as an interactive card in the chat:

- **Tick items off.** A ticked item moves to the top of its project, as the skill writes them. Ticking a parent ticks its sub-items; ticking all sub-items ticks the parent.
- **Add and remove items** per project or section. Blockers stay plain bullets.
- **Finalize** writes `~/standups/<date>.md` and sends the standup to you on Slack, so you can read it on your phone.

Until you finalize, your edits stay in the card (and survive the card being redrawn), so ticking never asks for permission. Finalize is the card's only call to its server.

The card is an [MCP App](https://modelcontextprotocol.io/extensions/apps/overview): one server (`server.mjs`) and one page (`card.html`) for every host that draws MCP App cards (T3 Code, Codex, Claude). Hosts that don't draw it show the standup as Markdown.

## Setup

You need Node.js 18 or newer, plus `gh` (logged in), Python 3 and the Harvest MCP for the skill itself.

### 1. Install the skill

```sh
npx skills add tdebooij/agent-tools@standup -g
```

`-g` installs it for every project and every agent (Claude Code, Codex, …). Update it later with `npx skills update standup -g`.

### 2. Install the plugin

The plugin carries the card. The skill works without it, but then shows Markdown only.

**Claude Code** (desktop app, T3 Code, terminal):

```sh
claude plugin marketplace add tdebooij/agent-tools
claude plugin install standup@agent-tools
```

Or in a chat: `/plugin install standup --marketplace tdebooij/agent-tools`. In the Claude desktop app without `/plugin`: **+** next to the prompt box → **Plugins** → **Add marketplace** `tdebooij/agent-tools` → **Add plugin**.

**Codex:**

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add standup@agent-tools
```

Start a new chat afterwards: hosts load plugins when a chat starts.

### 3. Allow Finalize without asking (optional)

Claude Code asks before the card calls `standup_finalize`. To allow it for good, add it to `permissions.allow` in `~/.claude/settings.json`:

```json
{ "permissions": { "allow": ["mcp__plugin_standup_standup-card__standup_finalize"] } }
```

T3 Code may still ask once itself.

### 4. Connect Slack

Finalize sends the standup in one of three ways. The first one set up wins:

| Way | Needs | Message looks like |
| --- | --- | --- |
| [Workflow Builder webhook](#workflow-builder-webhook-recommended) | any Slack member, no admin | plain text: ✅/⬜, projects, labels like `#521` |
| [Slack app user token](#slack-app-user-token) | permission to install apps | bold and clickable PR links |
| Nothing set up | a Slack tool in the agent (e.g. the Claude Slack connector) | the card asks the agent to send it |

Both settings live in `~/.config/standup/slack.json`.

#### Workflow Builder webhook (recommended)

1. In Slack: **Tools → Workflow Builder → New Workflow → Build Workflow**.
2. Pick **From a webhook** as the start. Under **Set up variables**, add one: key `standup`, type **Text**.
3. Add a step: **Messages → Send a message to a person**, and pick yourself.
4. In the message box, insert the variable with the **{}** button and choose `standup`. Typing `{{standup}}` yourself doesn't work: Slack only fills in variables inserted with the picker.
5. **Publish**. Open the trigger again and copy the webhook URL (`https://hooks.slack.com/triggers/…`).
6. Save it, readable only by you:

   ```sh
   mkdir -p ~/.config/standup
   cat > ~/.config/standup/slack.json <<'EOF'
   { "webhook": "https://hooks.slack.com/triggers/…", "variable": "standup" }
   EOF
   chmod 600 ~/.config/standup/slack.json
   ```

The webhook URL is a secret: anyone with it can post the workflow's message to you. Don't commit it.

#### Slack app user token

Only if your workspace lets you install apps (otherwise **Install** becomes **Request to Install** and waits for an admin).

1. <https://api.slack.com/apps> → **Create New App** → **From scratch**, pick your workspace.
2. **OAuth & Permissions** → **User Token Scopes**: add `chat:write` and `im:write`.
3. **Install to Workspace** → **Allow**.
4. Copy the **User OAuth Token** (`xoxp-…`) into `~/.config/standup/slack.json` as `{ "token": "xoxp-…" }` and `chmod 600` it.

This posts to your own DM (**you** in the sidebar). Messages you send yourself don't push a notification; the standup is waiting when you open Slack.

`STANDUP_SLACK_WEBHOOK`, `STANDUP_SLACK_VARIABLE` and `STANDUP_SLACK_TOKEN` in the host's environment override the file.

### 5. Test it

Send a test message with the same code Finalize uses, from a clone of this repo:

```sh
node -e "import('./plugins/standup/slack.mjs').then(async m => console.log(await m.send({ mrkdwn: 'Standup test', plain: 'Standup test' })))"
```

`{ sent: true }` and a message in Slack means it works. Then run `/standup` (or "make my standup") in a new chat.

## Use

1. Ask for your standup. The skill gathers Harvest, GitHub and your chats, saves `~/standups/<today>.md`, and shows the card.
2. Tick, add and remove items in the card.
3. Press **Finalize**. The card says where it went: "sent to Slack", or "asked the agent to send it" when Slack isn't set up.

Unticked items carry over to the next standup.

## Troubleshooting

- **No card, only Markdown.** The plugin isn't loaded (install it and start a new chat), or the host doesn't draw MCP App cards.
- **"Asked the agent to send it on Slack".** No webhook or token was found, or Slack refused it; the card shows the reason. Check `~/.config/standup/slack.json` and run the test above.
- **The Slack message is empty or shows `{{standup}}`.** The variable was typed into the workflow message instead of inserted with **{}**. Edit the step, insert it with the picker, and publish again.
- **`webhook: HTTP 4xx`.** The workflow isn't published, or the URL is wrong or was regenerated.
- **`auth.test: invalid_auth` / `not_authed`.** The token is wrong or revoked; reinstall the app and copy a new one.
- **"… is not in ~/standups".** The card only writes files in `~/standups/` (or `STANDUP_DIR`).

## Develop

```sh
node --test plugins/standup/test.mjs
```

`STANDUP_DIR` points the server at another standups folder; `STANDUP_SLACK_API` at another Slack API base (the tests use a local fake). The same folder is the Claude Code plugin (`.claude-plugin/plugin.json`) and the Codex plugin (`.codex-plugin/plugin.json` + `mcp.json`), so there is nothing to sync.
