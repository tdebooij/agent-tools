# The Daily Bleêêht · Claude Code

![The crowned lamb stands on the brick pavement and nibbles the checklist the postal cat holds out through the kiosk window.](../../docs/images/daily-bleeeht.jpg)

**The same standup, now in a pane the lamb can't reach.**

The Claude Code edition of [The Daily Bleêêht](../../plugins/standup/README.md). When the `standup` skill saves your checklist, a **Standup** pane opens beside the chat in Claude Code desktop and the terminal. Tick items, add or remove them, then press **Finalize** to save the file and send it to your own Slack DM.

## Install in Claude

```sh
npx skills add tdebooij/agent-tools@standup -g
claude plugin marketplace add tdebooij/agent-tools
claude plugin install standup@agent-tools
```

In Claude desktop, you can also use **+ → Plugins → Add marketplace**, enter `tdebooij/agent-tools`, then choose **Add plugin**. In a Claude Code chat, use `/plugin install standup --marketplace tdebooij/agent-tools`.

Start a new chat and ask “Make my standup”. Slack delivery uses the same `~/.config/standup/slack.json` as the card: [connect Slack](../../plugins/standup/README.md#connect-slack). Without it, Finalize saves the file and asks Claude to send the DM with its own Slack tools.

## In the pane

| What you want | What to do |
| --- | --- |
| Tick or untick an item | Click it, or Tab to it and press Enter. Ticked items move to the top of their project. |
| Add a forgotten item | Type in **+ Add item** under its project and press Enter. Under **Blockers** it becomes a plain bullet. |
| Remove an item | Press **✕** after it. |
| Save and send | Press **Finalize**. The pane says whether it went to Slack. |

Edits stay in the pane until you finalize, also across a reload of the mod. Showing the same file again keeps them.

## In T3 Code

Claude in T3 Code draws [the standup card](../../plugins/standup/README.md) in the chat instead of the pane. The mod bundles the card's server in `t3-card/` and only offers the card when `CLAUDE_CODE_ENTRYPOINT` is `t3-code`.

## Under the wool

The pane is drawn by the mod; reading, writing and the Slack delivery stay in the bundled `standup-card` server. The mod calls it through the engine (`$.mcp.call`), which also works in the Claude desktop app, where an MCP App card can't call its server ("IPC not available for MCP tool call").

`t3-card/` is a copy of `plugins/standup`. Change the files there, then run `node plugins/standup/sync.mjs`. Run the tests with `claude plugin test mods/standup` and `node --test plugins/standup/test.mjs`.
