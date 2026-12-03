# Tim’s 9to5 PR checklist

![The cat checks the inventory sheet while the lamb proudly presents its biscuit count.](../../../docs/images/pr-checklist.jpg)

**The lamb built a biscuit counter in every browser. The cat has one question. “Doesn't the pantry already know?”**

Use this optional checklist with **Looks good to meow** when you want Tim’s take on a web pull request. It starts with the `9to5-web-dev` conventions, checks for correctness and security issues, and flags extra complexity. When the client is guessing at data the server should provide, the review raises the missing backend change.

## Review a PR

Install the skill for Claude Code or Codex. You'll also need access to the **9to5-web-dev** skill for the team-specific checks and a GitHub pull request to review.

```sh
npx skills add tdebooij/agent-tools@tim-pr-review
```

Ask **“Review PR #123”** or type `/tim-pr-review 123`. You can also give it a branch name or the PR URL. The skill reads the diff and checks out the PR locally, asking before switching a dirty working tree.

For the interactive walkthrough, install **Looks good to meow** for [Claude Code](../../../mods/pr-review-hud/README.md) or [Codex](../../../plugins/pr-review-hud/README.md). Both agents can show the cards in T3 Code. You get a verdict, then one finding and its fix options at a time. Without the HUD, the skill walks through the findings in chat and waits for your choice.

[Read the full rubric](SKILL.md) · [Back to Agent Tools](../../../README.md)
