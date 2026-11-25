# PR Review HUD for Codex

An interactive pull request review as cards in the Codex chat. Codex explains what the PR is for and gives a verdict (ready, fix the issues first, or better redone), then walks you through the issues one at a time:

- **The PR overview**: what it solves, how, the verdict, the issues per severity and how many are handled.
- **One card per issue**: what's wrong, the code, how to fix it, and each fix option with its diff, side by side when the card is wide. Click an option (or press its number, or type your own answer) and it goes to the chat as your message; Codex implements it and presents the next issue.

It is the same card the [`pr-review-hud`](../../mods/pr-review-hud) Claude Code mod shows in T3 Code. The card's files are made there: after changing them, run `node plugins/pr-review-hud/sync.mjs` (`--check` reports a stale copy).

## Install

Requires Node.js 18 or newer on the Codex PATH.

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add pr-review-hud@agent-tools
```

## Usage

Ask for it: "Review PR 123 with PR Review HUD", or "review the current branch with PR Review HUD". A review skill can also say to run the `pr-review-hud` workflow, as [`tim-pr-review`](../../.agents/skills/tim-pr-review) does.

What is checked comes from [`default-instructions.md`](skills/pr-review-hud/default-instructions.md), plus `~/.claude/pr-review.md`, a repository's `.claude/pr-review.md`, and any skill or `.md` file you name. See the [mod's README](../../mods/pr-review-hud#use-your-own-review-points) for writing your own review points.

The review is kept per working folder in `~/.local/state/pr-review-hud/reviews/`, shared with T3 Code.

## Develop

```sh
node --test plugins/pr-review-hud/test.mjs
node plugins/pr-review-hud/sync.mjs --check
```
