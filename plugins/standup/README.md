# Standup card

The [`standup`](../../.agents/skills/standup/SKILL.md) skill's checklist as an interactive card in the chat:

- **Tick items off.** A ticked item moves to the top of its project, as the skill writes them; ticking a parent ticks its sub-items, and ticking all sub-items ticks the parent.
- **Add and remove items** per project or section. Blockers stay plain bullets.
- **Finalize** writes `~/standups/<date>.md` and sends the standup to you on Slack (a Workflow Builder webhook or your own token), so you can read it on your phone. Without either, the card asks the agent to send it with its own Slack tools.

Until you finalize, your edits stay in the card (and survive the card being redrawn), so ticking doesn't ask for any permission. Finalize is the card's only call to its server.

The card is an [MCP App](https://modelcontextprotocol.io/extensions/apps/overview): one server (`server.mjs`) and one page (`card.html`) for every host that draws MCP App cards. Hosts that don't draw it get the Markdown as text.

## Install

Requires Node.js 18 or newer. Install the skill too: `npx skills add tdebooij/agent-tools@standup`.

**Claude Code (desktop app, T3 Code, terminal)**

```
/plugin install standup --marketplace tdebooij/agent-tools
```

In the Claude desktop app: **+** next to the prompt box, **Plugins**, **Add marketplace** `tdebooij/agent-tools`, then **Add plugin**.

**Codex**

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add standup@agent-tools
```

Finalize asks permission to call `standup_finalize`. To allow it once and for all in Claude Code, add it to `~/.claude/settings.json`:

```json
{ "permissions": { "allow": ["mcp__plugin_standup_standup-card__standup_finalize"] } }
```

## Slack

Finalize sends the standup to you on Slack in one of two ways, set in `~/.config/standup/slack.json`. With neither, it asks the agent to send it with its own Slack tools.

**Workflow Builder webhook (no app, no admin needed)**

1. In Slack: **Tools → Workflow Builder → New Workflow → Build Workflow**.
2. Start the workflow **From a webhook**. Add one variable: key `standup`, type **Text**.
3. Add a step: **Messages → Send a message to a person**, pick yourself. In the message, insert the `standup` variable with the variable picker (`{}`), don't type it.
4. **Publish**, then copy the webhook URL from the trigger.
5. Save it, and keep the file private:

   ```json
   { "webhook": "https://hooks.slack.com/triggers/…", "variable": "standup" }
   ```

   ```sh
   chmod 600 ~/.config/standup/slack.json
   ```

Workflow Builder shows the variable as plain text, so this version has no bold and shows link labels (`#521`) without their URLs.

**Slack app user token** (if you may install apps)

1. <https://api.slack.com/apps> → **Create New App**, pick your workspace.
2. **OAuth & Permissions** → **User Token Scopes**: `chat:write` and `im:write`. **Install to Workspace**.
3. Save the **User OAuth Token**: `{ "token": "xoxp-…" }`.

This posts to your own DM (**you** in the sidebar) with bold and links. Messages you send to yourself don't push a notification.

`STANDUP_SLACK_WEBHOOK`, `STANDUP_SLACK_VARIABLE` and `STANDUP_SLACK_TOKEN` override the file. When both a webhook and a token are set, the webhook is used.

## Develop

```sh
node --test plugins/standup/test.mjs
```

`STANDUP_DIR` points the server at another standups folder; `STANDUP_SLACK_API` at another Slack API base (the tests use a local fake).
