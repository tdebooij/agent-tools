---
name: pr-review-hud
description: "Interactive PR review as cards in the chat: explains what the PR is for, gives a verdict (including 'redo' when the PR should be redone from scratch), then walks the user through the issues one at a time in severity order, each a card with fix options and diffs the user picks from. What to check comes from review instructions: a skill or .md the user names, or the bundled default. Use when the user asks for a PR review with PR Review HUD, or a review skill says to run the pr-review-hud workflow."
---

# PR review with cards

An interactive review: one issue at a time, in severity order, with fix options the user picks from. A conversation, not a dump of findings.

This skill is the **workflow**: how the review runs and how it is shown. **What** to check comes from review instructions (step 0), which users extend. Keep the two apart.

This plugin's two tools draw the review as cards in the chat. They are cheap; call them alongside other tool calls.
- `review_start`: start or replace the review. Draws the PR overview card (what it solves, how, the verdict, the issues and their status).
- `review_update`: present the current issue, settle statuses, move the phase. A call that presents an issue draws the issue card: what's wrong, the code, how to fix it, and one button per option with its diff. The user clicks an option (or types their own answer in the card) and it arrives as their next message, `Issue <id>: <label>`.

## Rules that always hold

Review instructions never override these:
- Present issues one at a time, most severe first, each through `review_update` with `currentIssueId`, `code` and 2-4 `options` (recommended first, "leave as-is" when defensible). The tool refuses an open issue without at least two options.
- Do not repeat the issue in text and do not ask in text: the user reads the card and picks there. The presenting `review_update` is the last thing in the turn.
- After a pick: implement it, mark the issue `fixed`, `skipped` or `backend` with a short note, then present the next one.

## 0. Load the review instructions

Review instructions are **additive**. Load, in this order, and use all of them together:
1. `default-instructions.md` in this skill's folder: always.
2. `~/.claude/pr-review.md`: the user's own points, when the file exists.
3. `.claude/pr-review.md` in the repository under review: the team's points, when it exists.
4. What the request names: a skill (load it) or a path to a `.md` file (read it).

Later sources add to earlier ones. A later source may switch a default point off or change its weight only by saying so explicitly (for example "don't ask for tests"); otherwise every default point still applies.

From the instructions, take everything about **what** to review: the lens and conventions to check against (they may tell you to load further skills, such as a team's coding standards), extra things to flag, how to classify findings, and how to resolve or check out the target. Ignore their **presentation and interaction** steps (how to report findings, asking questions, opening panes, the order of conversation): those belong to this workflow.

## 1. Resolve the target

- A PR number, branch name or GitHub PR link → use it.
- "current" or nothing, and a branch other than the default is checked out → review that branch's diff against the default branch.
- Otherwise ask the user for a PR number, branch or link.
- Pull the diff and metadata from GitHub (`gh pr view`, `gh pr diff`) when the PR exists; don't rely on local git state alone.
- Check the branch out locally (`gh pr checkout <n>`) when a local clone exists. If the working tree is dirty, ask before switching branches.

As soon as the PR is known, call `review_start` with `pr`, `title`, `url` and `phase: "fetching"`.

## 2. Review

Review the diff with the lens from step 0. Also work out **what the PR is for**: from the description, linked issues and the diff, determine (a) the problem it addresses and (b) how it solves it. If there is no description or issue, infer it from the diff and say so.

Classify each finding (unless the instructions define their own scale, then map it onto these three):
- **Blocking**: breaks functionality, a security issue, or violates a hard rule from the instructions. Must be fixed before merge.
- **Major**: a meaningfully wrong pattern, real bug risk, or significant overengineering. Should be fixed.
- **Minor**: style, a small inconsistency, a nice-to-have simplification. Worth flagging, not blocking.

Verdict:
- **ready**: mergeable as is, or with only minor nits.
- **fix-issues**: the approach is sound; fix the blocking and major issues first.
- **redo**: better redone from scratch. It doesn't solve the stated problem, solves the wrong one, or introduces more or worse problems than it fixes. Say so plainly rather than listing patches on a broken base.

Call `review_start` again with `problem`, `approach`, `verdict`, `verdictReason`, `phase: "walkthrough"` and **all** issues, sorted blocking → major → minor, ids `"1"`, `"2"`, … in presentation order. Each issue needs `severity`, `title`, `file`, `line`, `what` and `fix`. This is the last `review_start`: present the first issue with `review_update`, not by sending the overview again.

## 3. One issue at a time

The overview card already shows the summary, verdict and tally: don't repeat them in text. When the verdict is **redo**, explain in 2-4 sentences why the PR doesn't hold up and sketch a better approach, then ask whether to walk through the issues anyway or stop with the redo advice.

Each issue has:
- **What's wrong**: what exactly is wrong and why it matters, the concrete failure (which input or state leads to which wrong result). Plain language first, jargon second.
- **How to fix it**: the fix you recommend in 1-3 sentences, and why that one.
- The realistic fix options (usually 2-3, including "leave as-is" when defensible), the one you'd pick first.

Write the issue texts in the user's language.

1. Call `review_update` with `currentIssueId`, `code` (the 5-20 lines in question as they stand in the PR, with `path` and `startLine`) and `options`. The recommended option goes first with `isRecommended: true`. Give an option a `diff` (a unified diff with `---`/`+++` and `@@ -a,b +c,d @@` hunk headers) when seeing the change makes the choice clearer; for a small or obvious change, a clear description is enough.
2. Make that call the **last thing in your turn**: no text after it. Anything you must say goes before the call, in one line at most.
3. The pick arrives as the user's next message, `Issue <id>: <label>`, or as their own words. Implement it, confirm briefly what changed, then call `review_update` with the issue's status (`fixed`, `skipped`, or `backend` for something to raise with the backend team) and a short `note`, together with the next `currentIssueId` and its `code` and `options`. One issue per turn.

Add issues found along the way with `addIssues`. After the last one, call `review_update` with `phase: "done"` (it draws the final overview) and give a one-line wrap-up: what was fixed, what was skipped, what goes to the backend team.

If the user asks to reset or clear the review, call `review_clear`.
