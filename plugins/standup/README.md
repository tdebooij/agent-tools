# The Daily Bleêêht

![The crowned lamb stands on the brick pavement and nibbles the checklist the postal cat holds out through the kiosk window.](../../docs/images/daily-bleeeht.jpg)

**Your standup, delivered by a cat, half-eaten by a lamb, on your phone before coffee.**

Ask “Make my standup” on Monday and the postal cat goes looking for the last day you actually worked. The [`standup` skill](../../.agents/skills/standup/SKILL.md) pieces it together from Harvest entries, GitHub activity and your Claude Code and Codex chats. It saves the draft in `~/standups/`. The plugin gives you a checklist you can edit over coffee.

- **Tick what's done.** Merged PRs, closed issues and submitted reviews can arrive pre-ticked. Checking a parent checks its sub-items. Completed items move to the top of their project.
- **Fix the copy.** Add a forgotten item, edit with ✎ or remove one with ×. Blockers stay plain bullets.
- **Press Finalize.** Save the edited checklist and deliver it to your own Slack DM. The sample below shows both ends of the delivery.
- **Leave a box open.** It comes back in the next standup under **Still open**. The lamb remembers.

<table><tr>
<td valign="top" width="48%"><img src="screenshots/card.png" alt="The standup card for the lamb's Friday: Paperwork with 'Ate the sprint backlog' and 'Chewed through the Jira import' ticked, Pasture, Internal, Still open with 'Give the cat its hat back' and 'Stop eating the standup', a new item 'Do not eat the retro notes' being added, a blocker 'The cat wants the checklist back, in one piece', and a Finalize button"><br><sub><b>In the chat.</b> The lamb reviews its Friday. Progress: 5 of 10, mostly by eating things.</sub></td>
<td valign="top" width="52%"><img src="screenshots/slack.png" alt="The same standup as a Slack message from The Daily Bleêêht workflow, with ballot-box ticks and black square buttons, a blank line between projects, and reactions: a sheep, a mailbox and a grumpy cat"><br><sub><b>In Slack, a second later.</b> Delivered by The Daily Bleêêht. The cat reacted. The cat is not amused.</sub></td>
</tr></table>

<sub>Example data. No sprint backlogs were harmed, but one was eaten.</sub>

### Under the wool

Until you finalize, your edits live in the card (and survive the card being redrawn), so ticking never asks for permission. Finalize is the card's only call to its server.

The card is an [MCP App](https://modelcontextprotocol.io/extensions/apps/overview): one server (`server.mjs`) and one page (`card.html`) for hosts that draw MCP App cards (T3 Code, Codex). Claude Code uses the [standup mod](../../mods/standup/README.md) instead, which bundles this server and draws a native pane. Hosts that draw neither show the standup as Markdown.

This folder is where the card and server are made. After changing `server.mjs`, `standup.mjs`, `slack.mjs` or `card.html`, run `node plugins/standup/sync.mjs` to copy them into the mod; `--check` fails when the copies are stale.

## Setup

For the full checklist, the skill uses Python 3, a signed-in GitHub CLI (`gh`), local chat history and access to your Harvest entries. Its date calculations use Europe/Amsterdam. The optional card needs Node.js 18 or newer on the host’s PATH.

### Install in Codex

Install the skill globally and select Codex when prompted. The skill creates the Markdown checklist. For the interactive card, also run the two plugin commands.

```sh
npx skills add tdebooij/agent-tools@standup -g
codex plugin marketplace add tdebooij/agent-tools
codex plugin add standup@agent-tools
```

Start a new chat and ask “Make my standup”. To deliver it to your DMs, [connect Slack](#connect-slack).

### Install in Claude

Install the skill globally and select Claude Code when prompted. The skill creates the Markdown checklist. For the interactive checklist, also run the two plugin commands. In Claude Code this installs the [standup mod](../../mods/standup/README.md), which shows the checklist in a **Standup** pane; Claude in T3 Code gets this card.

```sh
npx skills add tdebooij/agent-tools@standup -g
claude plugin marketplace add tdebooij/agent-tools
claude plugin install standup@agent-tools
```

In Claude desktop, you can also use **+ → Plugins → Add marketplace**, enter `tdebooij/agent-tools`, then choose **Add plugin**. In a Claude Code chat, use `/plugin install standup --marketplace tdebooij/agent-tools`.

Start a new chat and ask “Make my standup”. To deliver it to your DMs, [connect Slack](#connect-slack).

### Allow Finalize without asking (optional)

Claude Code (in T3 Code) asks before the card calls `standup_finalize`. To allow it for good, add it to `permissions.allow` in `~/.claude/settings.json`:

```json
{ "permissions": { "allow": ["mcp__plugin_standup_standup-card__standup_finalize"] } }
```

T3 Code may still ask once itself.

A host that draws the card but can't let it call its server (an older install of this plugin in the Claude desktop app says "IPC not available for MCP tool call") gets a fallback: Finalize posts the checklist into the chat and Claude calls `standup_finalize` for you, so the same permission applies. The Claude Code mod's pane never needs it.

### Connect Slack

Finalize sends the standup in one of three ways. The first one set up wins:

| Way | Needs | Message looks like |
| --- | --- | --- |
| [Workflow Builder webhook](#workflow-builder-webhook-recommended-this-is-how-you-hire-the-cat) | a paid Slack plan; members can build one by default, no app install | plain text: ☑️/🔲 and projects, no PR links |
| [Slack app user token](#slack-app-user-token) | permission to install apps | bold and clickable PR links |
| Nothing set up | a Slack tool in the agent (e.g. the Claude Slack connector) | the card asks the agent to send it |

Both settings live in `$XDG_CONFIG_HOME/standup/slack.json`, normally `~/.config/standup/slack.json`.

#### Workflow Builder webhook (recommended: this is how you hire the cat)

<img src="assets/the-daily-bleeeht.png" width="64" align="left" alt="">

The uniform: name the workflow **The Daily Bleêêht** and use [this avatar](assets/the-daily-bleeeht.png) (512×512 PNG) as its icon. Slack shows the workflow's name on the messages it sends, so your standup arrives from a lamb that has already eaten half of it.

<br clear="left">

Webhook workflows need a paid Slack plan, and your workspace admins can turn off webhooks in workflows for members. Any member can build one by default. You don't need an app or an install approval. These steps are for the Slack desktop app, and Slack moves its menus around now and then, so the wording on your screen may differ a little.

**Create the workflow**

1. In the sidebar, click **Agents & tools**. In older versions it's **Tools**, sometimes under **More**.
2. Under **Workflows**, click **New** (top right), then **Build Workflow**.

**Start it from a webhook, with one variable**

3. Under **Start the workflow**, click **Choose an event** → **From a webhook**.
4. Add a variable: key `standup`, data type **Text**. Leave out the other variables: every variable must be in each request, or the workflow fails. Slack shows a preview of the HTTP body: one `standup` key with a text value.
5. Click **Done**, then **Continue**.

**Send the variable to yourself**

6. Click **Add Step**, open **Messages**, and pick **Send a message to a person**. You can also type "message" in the step search.
7. As the recipient, select yourself (your own name, not **Person who used this workflow**: a webhook has no person who used it).
8. In the message box, click **Insert a variable** (in some places a `{}` button) and choose `standup`. Don't type `{{standup}}` or anything else: the variable is the whole message.
9. Click **Save**.

**Name, icon and publish**

10. Click the workflow's icon in the top-left corner of Workflow Builder. Set the name to **The Daily Bleêêht**, and an optional description such as "My standup, slightly chewed". Click **Upload** and choose [`assets/the-daily-bleeeht.png`](assets/the-daily-bleeeht.png). Click **Save**.
11. Click **Finish Up** (top right), check the details and permissions, and click **Publish**.

**Copy the webhook URL**

12. In the workflow, click the pencil icon next to **From a webhook**. Copy the web request URL. It starts with `https://hooks.slack.com/triggers/`.
13. Save it, readable only by you:

   ```sh
   mkdir -p ~/.config/standup
   cat > ~/.config/standup/slack.json <<'EOF'
   { "webhook": "https://hooks.slack.com/triggers/…", "variable": "standup" }
   EOF
   chmod 600 ~/.config/standup/slack.json
   ```

The webhook URL is a secret: anyone with it can post the workflow's message to you. Don't commit it. If it leaks, **Regenerate URL** in the same place gives you a new one; the old one stops working.

Good to know:

- **Plain text only.** Workflow Builder shows the variable as plain text, so the standup uses ☑️/🔲 and leaves out PR and issue links. Slack formatting like `*bold*` would show the asterisks.
- **One request per second** per webhook workflow. Finalize sends one.
- **Changing it later:** open **Agents & tools** → **Workflows** → **Managed by you**, then click the pencil icon next to the workflow. Click the workflow's name (top left) to change the name or icon. Publish again afterwards. You can't change the trigger of a published workflow: to start over, make a copy with a new trigger.
- **To change the icon of an existing workflow,** the help pages only say "custom image" under the workflow's details. If **Upload** doesn't appear there, set the icon while building, as in step 10.

#### Slack app user token

Only if your workspace lets you install apps (otherwise **Install** becomes **Request to Install** and waits for an admin).

1. <https://api.slack.com/apps> → **Create New App** → **From scratch**, pick your workspace.
2. **OAuth & Permissions** → **User Token Scopes**: add `chat:write` and `im:write`.
3. **Install to Workspace** → **Allow**.
4. Copy the **User OAuth Token** (`xoxp-…`) into `~/.config/standup/slack.json` as `{ "token": "xoxp-…" }` and `chmod 600` it.

This posts to your own DM (**you** in the sidebar). Messages you send yourself don't push a notification; the standup is waiting when you open Slack.

`STANDUP_SLACK_WEBHOOK`, `STANDUP_SLACK_VARIABLE` and `STANDUP_SLACK_TOKEN` in the host's environment override the file.

### Test it

Send a test message with the same code Finalize uses, from a clone of this repo:

```sh
node -e "import('./plugins/standup/slack.mjs').then(async m => console.log(await m.send({ mrkdwn: 'Standup test', plain: 'Standup test' })))"
```

`{ sent: true }` and a message in Slack means it works. Then run `/standup` (or "make my standup") in a new chat.

## Use

1. Ask for your standup. The skill gathers Harvest, GitHub and your chats, saves `~/standups/<today>.md`, and shows the card.
2. Tick, add, edit (✎) and remove (×) items in the card.
3. Press **Finalize**. The card says where it went: "sent to Slack", or "asked the agent to send it" when Slack isn't set up.

Unticked items carry over to the next standup.

## Troubleshooting

- **No card, only Markdown.** The plugin isn't loaded (install it and start a new chat), or the host doesn't draw MCP App cards.
- **"Asked the agent to send it on Slack".** No webhook or token was found, or Slack refused it; the card shows the reason. Check `~/.config/standup/slack.json` and run the test above.
- **The Slack message is empty or shows `{{standup}}`.** The variable was typed into the workflow message instead of inserted with **{}**. Edit the step, insert it with the picker, and publish again.
- **`webhook: HTTP 4xx`.** The workflow isn't published, the URL is wrong or was regenerated, or the variable key isn't exactly `standup` (it must match `"variable"` in `slack.json`).
- **Finalize says "sent", but nothing arrives.** Open the workflow from **Managed by you** and check that the message step sends to you (not **Person who used this workflow**), and that it's published.
- **`auth.test: invalid_auth` / `not_authed`.** The token is wrong or revoked; reinstall the app and copy a new one.
- **"… is not in ~/standups".** The card only writes files in `~/standups/` (or `STANDUP_DIR`).

## Develop

```sh
node --test plugins/standup/test.mjs
```

`STANDUP_DIR` points the server at another standups folder; `STANDUP_SLACK_API` at another Slack API base (the tests use a local fake). This folder is the Codex plugin (`.codex-plugin/plugin.json` + `mcp.json`). The Claude marketplace installs the [mod](../../mods/standup/README.md), which carries copies of the card and server; `node plugins/standup/sync.mjs` refreshes them. `.claude-plugin/plugin.json` here is only for trying the bare card with `claude --plugin-dir plugins/standup`.

[Back to Agent Tools](../../README.md)
