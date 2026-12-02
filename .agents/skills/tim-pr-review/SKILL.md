---
name: tim-pr-review
description: "Review a pull request with Tim's 9to5-web-dev conventions and PR Review HUD. Use by default for plain requests such as 'Review PR #123', for /tim-pr-review, or to check a PR or branch against 9to5-web-dev. Present the verdict and walk through findings one at a time in the HUD."
---

# Tim's PR review points

These are **review points**: what to check in a pull request. How the review is run and shown (verdict, one issue at a time, fix options with diffs, the HUD or the cards) belongs to the `pr-review-hud` plugin.

## How to run

Use this skill as the review rubric for PR Review HUD. In T3 Code, Claude and Codex (ChatGPT) use the same HUD cards. Discover both tools from the same HUD server by their names `review_start` and `review_update`. The host can add a namespace or replace hyphens with underscores.

- **Codex, including T3** — use the `pr-review-hud` plugin's card tools and load its `pr-review-hud` workflow skill.
- **Claude in T3** — use the `review-card` server from `pr-review-hud` and load `pr-review-hud:review`. In Claude Code with the native HUD, follow that same skill using the mod's tools.
- **When the HUD tools are unavailable** — say so and give the verdict and findings in chat, one issue at a time, most severe first. Include the location, impact and fix options, and wait for Tim's choice. Review Desk's `open_briefing` and **Start findings** belong to a separate workflow. Use Review Desk only when Tim requests it.

In the HUD workflow, inspect the diff, publish the verdict and issues with `review_start`, then present the first issue with `review_update` in the same turn (subject to the workflow's redo decision). With zero issues, finish the review. An incoming `Issue <id>: <choice>` continues the active issue. Apply the selected action and advance with `review_update`. Use the issue card itself for the decision.

## Target

- A PR number, branch name or GitHub PR link → use it. "current" or nothing → the checked-out branch against main. Otherwise ask.
- The PR must already exist on GitHub: read its metadata and diff through the host's pull request tools, or use `gh pr view` and `gh pr diff` when those tools are unavailable.
- Check the PR branch out locally (`gh pr checkout <n>`). If the working tree is dirty, ask before switching branches.

## What to check

Load the `9to5-web-dev` skill and check the diff against it first: that's the primary lens. On top of that, also flag:

- General correctness and security bugs (same bar as `/code-review`).
- Overengineering: prefer the simpler solution; flag unrequested abstractions, premature generalization, or complexity that isn't earning its place.
- Missing backend support: if the frontend works around something the backend should provide (an endpoint, a field, a computed value), flag it as an issue to raise with the backend team. Don't suggest the workaround itself as the fix.

## Severity

- **Blocking**: breaks functionality, a security issue, or violates a hard 9to5-web-dev rule. Must be fixed before merge.
- **Major**: a meaningfully wrong pattern, real bug risk, or significant overengineering. Should be fixed.
- **Minor**: style, a small inconsistency, a nice-to-have simplification. Worth flagging, not blocking.
