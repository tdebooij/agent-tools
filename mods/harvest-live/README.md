# Harvest Timesheep

![The cat inspects three time cards with identical biscuit prints. The crowned lamb holds the evidence.](../../docs/images/timesheep.jpg)

**At 09:00 the cat starts the biscuit audit. At 17:00 the lamb calls it “lunch”.**

Put the timer where the work starts. On the first in-hours prompt in a chat each day, Harvest Timesheep opens a band above the prompt. Claude fills in a Harvest project, task and description in the background while you get on with your request. Click any field to correct it, then press **Start**. Your edits take precedence if a suggestion arrives late.

<img src="screenshots/band.png" width="700" alt="The Claude Code band suggests Website relaunch, Development and a checkout redirect fix, with a Start button beside the proposal.">

*The native Claude Code band in demo mode. You can try it with made-up projects before connecting an account.*

## Install in Claude

Requires Claude Code 2.1.325 or newer. Run `claude update` if needed.

```sh
claude plugin marketplace add tdebooij/agent-tools
claude plugin install harvest-live@agent-tools
```

From a Claude Code chat, use `/plugin install harvest-live --marketplace tdebooij/agent-tools` and choose a scope. In Claude desktop, open **+ → Plugins → Add marketplace**, enter `tdebooij/agent-tools`, then choose **Add plugin**.

## Install in Codex

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add harvest-live@agent-tools
```

You need Codex desktop and Node.js 18 or newer on its PATH. Trust the Harvest Live hook in `/hooks` for automatic cards, then open a new chat. [Connect your account in the Codex card](../../plugins/harvest-live/README.md#connect-your-harvest-account)

## Demo mode

The native band has a practice account with pretend projects and timers. To try it from the shell, enable demo mode and open the band with `/harvest`.

```sh
echo '{"demo": true}' | claude plugin configure harvest-live@agent-tools --values-stdin
```

Set `demo` back to `false` when you want to track real time.

## Connect your Harvest account

The band talks directly to the Harvest API. Open **Connect Harvest → Open Harvest's token page**, create a personal access token and paste it into the band. Press Enter. The mod checks the token and asks you to choose a workspace if you have several.

The band saves the token in Claude Code's secure storage via `claude plugin configure`. If the `claude` executable is unavailable on your PATH, the connection lasts for the current session. On macOS you can also configure it from the clipboard with `jq`.

```sh
pbpaste | jq -Rc '{harvestToken: .}' | claude plugin configure harvest-live@agent-tools --values-stdin
```

Use `claude plugin configure harvest-live@agent-tools` to see the settings. Leave the account ID empty to discover it from the token.

## At the prompt

| What you want | What to do |
| --- | --- |
| Start tracking this request | Check the suggestion and press **Start**. If an entry is running, **Switch** stops it and starts the next one. |
| Open the band on demand | Type `/harvest` or `/harvest recount the biscuits`. If another command already owns that name, use `/harvest-live`. |
| Pick up new assignments | Run `/harvest refresh`. The usual project and task cache lasts a day. |
| Skip today's automatic band in this chat | Include the standalone flag `--no-harvest` in a prompt. A later working day is eligible again. |

Claude can refine the suggestion after reading a linked ticket or issue.

## Working hours

Open `/config` and find the **harvest-live** settings. The default is Monday through Friday, 09:00 to 18:00. You can choose Monday to Saturday, every day, or **Never** for manual use. Times use 24-hour `HH:MM`, with `24:00` available for the end of the day. The manual command works outside the schedule too.

```sh
echo '{"workStart":"08:00","workEnd":"17:00"}' | claude plugin configure harvest-live@agent-tools --values-stdin
```

## In T3 Code

Claude in T3 Code uses the [Harvest Timesheep card](../../plugins/harvest-live/README.md). The mod opens it on the day's first in-hours prompt, and `/harvest` can open it on demand. The mod's configured hours control when Claude suggests it.

Connect your account once **in the card**. The card shares credential storage and configuration with the Codex plugin. The native Claude band uses its own `harvestToken`. Editing the working hours inside the card changes the Codex schedule.

## Privacy

The native band sends the prompt, working folder path and Harvest project and task names to Claude to make suggestions. The personal access token carries your Harvest user's permissions. The band uses it to read assignments and your running timer and to start or stop your own entries. This is an independent project.

## Develop

From the repository root, validate and test the mod. To update the T3 card, edit the Codex version and run `node mods/harvest-live/t3-card/sync.mjs`. Its `--check` option reports whether the copy matches.

```sh
claude plugin validate mods/harvest-live
claude plugin test mods/harvest-live
```

[Back to Agent Tools](../../README.md)
