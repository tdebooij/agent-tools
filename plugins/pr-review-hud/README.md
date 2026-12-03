# Looks good to meow · PR Review

![The cat nudges one marked-up review card off the desk while the lamb watches.](../../docs/images/pr-review.jpg)

**The lamb approved its own pull request. The cat has one comment on line 12.**

Line 12 opens the biscuit tin even when the count is zero. Compare the fixes below and pick the one you want Codex to make. First you get the purpose of the pull request and a verdict. Then Codex brings up one finding at a time, most severe first.

<img src="screenshots/biscuit-review.png" width="760" alt="A review card flags an empty biscuit tin. A side-by-side diff changes the condition from greater than or equal to zero to greater than zero. A second option offers a refill message.">

*Example review from the Royal Pantry. The lamb reported this one.*

## Install in Codex

Look for **PR Review HUD** in the Codex marketplace. You need Node.js 18 or newer on the Codex PATH and a host that draws MCP App cards.

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add pr-review-hud@agent-tools
```

## Install in Claude

```sh
claude plugin marketplace add tdebooij/agent-tools
claude plugin install pr-review-hud@agent-tools
```

Start a new chat and run `/pr-review-hud 123` with your PR number. The [Claude guide](../../mods/pr-review-hud/README.md#usage) covers the desktop pane, terminal and T3 Code.

## Review your first PR

In a new Codex chat, ask **“Review PR 123 with the pr-review-hud plugin”** or **“Review the current branch with the pr-review-hud plugin.”**

- **Read the verdict.** The overview explains what the change solves, how it works, and whether to merge it, fix issues first or rethink the approach.
- **Pick a fix.** Read the code and compare the options. Click one, press its number or type your own answer. A choice goes to the chat as your message. Codex applies your choice before moving on.
- **Follow the tally.** The overview tracks findings by severity. Earlier cards show which fixes you chose and how each finding ended.

## Bring your own review points

The [default checks](skills/pr-review-hud/default-instructions.md) cover correctness, security, simplicity and fit with the repository. Add personal points in `~/.claude/pr-review.md`, project rules in `.claude/pr-review.md`, or name a skill or Markdown file in your request. [Tim’s 9to5 PR checklist](../../.agents/skills/tim-pr-review/README.md) is a ready-made example for teams using the 9to5 web conventions.

## Where the cards live

The [Claude Code edition](../../mods/pr-review-hud/README.md) has a native HUD and shows this same card under T3 Code. The two card implementations share review state per working folder in `~/.local/state/pr-review-hud/reviews/`.

The card source lives in [the mod's t3-card directory](../../mods/pr-review-hud/t3-card). From the repository root, copy changes over with `node plugins/pr-review-hud/sync.mjs`, then check the copy and run its tests.

```sh
node plugins/pr-review-hud/sync.mjs --check
node --test plugins/pr-review-hud/test.mjs
```

[Back to Agent Tools](../../README.md)
