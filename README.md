# Agent Tools

![A ginger desk clerk guards a time clock while a tiny crowned lamb quietly eats the timesheet.](docs/images/the-front-desk.jpg)

The cat runs the front desk. The lamb has eaten Friday. Luckily, your agent still has the receipts.

These are the tools I use to remember what I worked on, keep a timer beside the work, get through a code review and celebrate when a release actually reaches people. Pick a tool and follow the link for your agent.

## Pick a tool

| Tool | What you get | Where it works |
| --- | --- | --- |
| **The Daily Bleêêht** ([Codex](https://github.com/tdebooij/agent-tools/blob/main/plugins/standup/README.md#install-in-codex), [Claude](https://github.com/tdebooij/agent-tools/blob/main/plugins/standup/README.md#install-in-claude)) | Turn your last working day into a checklist from Harvest, GitHub and agent chats. Tick what's done, carry the rest forward and send the finished edition to your own Slack DM. | Claude Code, Codex, T3 Code |
| **Harvest Timesheep** ([Codex](https://github.com/tdebooij/agent-tools/blob/main/plugins/harvest-live/README.md#install-in-codex), [Claude](https://github.com/tdebooij/agent-tools/blob/main/mods/harvest-live/README.md#install-in-claude)) | Your first work message can fill in a Harvest project, task and description. Adjust the suggestion, then press Start or Switch. Particularly handy at 16:59. | Claude Code, Codex desktop, T3 Code |
| **Looks good to meow · PR Review** ([Codex](https://github.com/tdebooij/agent-tools/blob/main/plugins/pr-review-hud/README.md#install-in-codex), [Claude](https://github.com/tdebooij/agent-tools/blob/main/mods/pr-review-hud/README.md#install-in-claude)) | Get a verdict on a pull request, then tackle one issue at a time. Compare the proposed diffs and choose which fix your agent should make. | Claude Code, Codex, T3 Code |
| ↳ **Tim’s 9to5 PR checklist** ([Codex](https://github.com/tdebooij/agent-tools/blob/main/.agents/skills/tim-pr-review/README.md#install-in-codex), [Claude](https://github.com/tdebooij/agent-tools/blob/main/.agents/skills/tim-pr-review/README.md#install-in-claude)) | Optional rules for the reviewer. Check the diff against the 9to5 web conventions and flag things like counting biscuits in three browsers when the pantry already knows the answer. The checklist also works on its own in chat. | Claude Code, Codex, T3 Code |
| **Deploy Confetti** ([Codex](https://github.com/tdebooij/agent-tools/blob/main/plugins/deploy-confetti/README.md#install-in-codex)) | Follow the merged commit all the way to production. When the live revision checks out, your agent picks emoji for what shipped and celebrates once. | Codex desktop |
| **Mand!** ([Codex](https://github.com/tdebooij/agent-tools/blob/main/.agents/skills/mand/README.md#install-in-codex), [Claude](https://github.com/tdebooij/agent-tools/blob/main/.agents/skills/mand/README.md#install-in-claude)) | Got six paragraphs back when you needed two sentences? Type `/mand` to keep the result, the next action and the warning buried near the end. | Claude Code, Codex, other skill-aware agents |

Codex plugins also work in **T3 Code** when you run Codex there. Deploy Confetti’s celebration requires the Codex desktop app.

## Take one for a spin

**Try a skill in your current project.** This one needs only a long answer. Once installed, type `/mand` after the next one.

```sh
npx skills add tdebooij/agent-tools@mand
```

Append `-g` to make a skill available across projects. To install into a project's shared skills directory, append `--agent universal --yes`. Use `npx skills check` to check for updates and `npx skills update` to apply them.

**Try a plugin.** To review a pull request with **Looks good to meow**, run the pair for your host, start a new chat, then ask “Review the current branch with the pr-review-hud plugin.”

| From your terminal | Add the marketplace | Install the tool |
| --- | --- | --- |
| Codex | `codex plugin marketplace add tdebooij/agent-tools` | `codex plugin add pr-review-hud@agent-tools` |
| Claude Code | `claude plugin marketplace add tdebooij/agent-tools` | `claude plugin install pr-review-hud@agent-tools` |

In Claude desktop, open **+ → Plugins → Add marketplace**, enter `tdebooij/agent-tools`, then choose **Add plugin**. In T3 Code, install for the agent you run there. Each tool's guide covers its own prerequisites, account setup and hooks.

To refresh a Claude plugin, run `claude plugin marketplace update agent-tools`, then `claude plugin update pr-review-hud@agent-tools` with your plugin's name.

## Inside the workshop

Standalone skills live in [`.agents/skills/`](.agents/skills). Each has a `SKILL.md` whose frontmatter names the skill and describes when to use it. Claude Code mods live in [`mods/`](mods). Codex plugins and the shared standup plugin live in [`plugins/`](plugins).

Adding a tool? Give it a guide and a row in the table above. For a plugin, register its source in the [Claude marketplace](.claude-plugin/marketplace.json), the [Codex marketplace](.agents/plugins/marketplace.json), or both if the same package supports both.

[MIT license](LICENSE)
