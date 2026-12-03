# Looks good to meow · PR Review

![The cat nudges one marked-up review card off the desk while the lamb watches.](../../docs/images/pr-review.jpg)

**The lamb approved its own pull request. The cat has one comment on line 12.**

With the diff in one pane and the fix buttons above your prompt, you can answer the question a review usually leaves hanging. *Which change do we actually want?* Claude explains the PR, gives a verdict, then walks through the findings in severity order. You choose a fix before Claude edits.

<img src="screenshots/side-pane.png" width="680" alt="Claude desktop review pane with an open finding, the affected code, and three proposed fixes with diffs.">

The desktop pane gives the code room. The bar above the prompt keeps the choices in reach. You can also type your own answer.

<img src="screenshots/prompt-bar.png" width="570" alt="Above the Claude prompt, the review bar offers one button per fix for the current finding.">

## Install in Claude

```sh
claude plugin marketplace add tdebooij/agent-tools
claude plugin install pr-review-hud@agent-tools
```

Or in a Claude Code chat, run `/plugin install pr-review-hud --marketplace tdebooij/agent-tools`. In Claude desktop, open **+ → Plugins → Add marketplace**, enter `tdebooij/agent-tools`, then choose **Add plugin**.

## Install in Codex

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add pr-review-hud@agent-tools
```

You need Node.js 18 or newer on the Codex PATH and a host that renders MCP App cards. In a new chat, ask “Review PR 123 with the pr-review-hud plugin.” [Using the review cards](../../plugins/pr-review-hud/README.md#review-your-first-pr)

## Usage

```text
/pr-review-hud 123                    # review PR 123
/pr-review-hud                        # review the current branch
/pr-review-hud :my-review 123         # include a review skill
/pr-review-hud ./review-rules.md 123  # include a Markdown file
/pr-review-hud open                   # reopen the review
/pr-review-hud clear                  # reset the review
```

A PR number, branch name or GitHub PR URL all work. The overview says what the change solves and whether it is ready to merge, needs fixes or deserves a fresh approach. Each finding has the affected code and two to four options. Pick one to apply it and move on. Desktop supports side-by-side and stacked diffs. In the terminal, the current finding appears in the chat.

## In T3 Code

Claude in T3 Code presents the review as [the same interactive cards you see in Codex](../../plugins/pr-review-hud/README.md). Each issue card accepts a click, a number key or a written answer. Choose **Full screen** for a long diff. Earlier cards record your choice and whether the issue was fixed, skipped or referred to the backend team.

The mod exposes the bundled `review-card` MCP server when `CLAUDE_CODE_ENTRYPOINT` is `t3-code`. It keeps reviews per working folder in `~/.local/state/pr-review-hud/reviews/`, so the next turn can pick up where you left off.

A click saves your choice locally with `review_pick` before sending it to the conversation. T3 and Claude Code can each prompt for that call. To allow it on the Claude side, add this entry to your existing `~/.claude/settings.json` permissions.

```json
{ "permissions": { "allow": ["mcp__plugin_pr-review-hud_review-card__review_pick"] } }
```

## Use your own review points

The [default checklist](skills/review/default-instructions.md) covers repository rules, correctness, security, whether the change solves the stated problem, simplicity, fit with existing code, tests and missing backend support. For docs, it asks the reviewer to check claims against the implementation. Findings are blocking, major or minor.

| Put your points in | When Claude applies them |
| --- | --- |
| `~/.claude/pr-review.md` | Every review you run |
| `.claude/pr-review.md` in a repository | Reviews for that project |
| A skill or a Markdown file | Reviews where you name it in the command |

For example, add “Every user-facing string goes through i18n. Flag a hard-coded string as major.” Your points extend the defaults. To switch off a check, say so explicitly in the review instructions. A skill can also load team conventions, as [Tim’s 9to5 PR checklist](../../.agents/skills/tim-pr-review/README.md) does. The reviewer handles the verdict, diffs and choices.

[Back to Agent Tools](../../README.md)
