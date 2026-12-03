# Deploy Confetti

<img src="assets/after-the-rollout.jpg" width="184" align="right" alt="The crowned lamb admires a square of pink confetti stuck to the cat’s nose.">

**The lamb has a party popper. The cat wants a commit SHA.**

You merge the fix for the biscuit dispenser. CI goes green. Somewhere, a lamb is still pressing a button and getting zero biscuits. Deploy Confetti gives Codex the job of finding out when the fix actually reaches production. Once it confirms the live revision, the open Codex desktop app celebrates once. For this release, 🍪 would be a reasonable artistic choice.

<br clear="right">

## Invite the lamb

You need Codex desktop with the built-in confetti tool and Python 3 on your PATH. For GitHub.com Actions, sign in to the GitHub CLI with read access to the pull request and workflow run.

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add deploy-confetti@agent-tools
```

1. Open `/hooks` in the Codex CLI. Review and trust **Deploy Confetti**. If you have the older standalone hook, enable just one copy.
2. Give Codex your celebration preference in your personal instructions. For example, “When a release you merge or follow is confirmed live in production, fire confetti once. Pick emoji for what shipped.”
3. Start a new desktop chat. Ask “Follow this release through production and tell me when it's live.”

<img src="screenshots/hook-list.png" width="590" alt="The CLI hook list shows Deploy Confetti under UserPromptSubmit with deploy-confetti@agent-tools as its source.">

## What counts as live?

Codex follows a current release it merges into `main` or `master`, or one you ask it to follow. On GitHub.com Actions, the verifier matches the merged PR's SHA to the production workflow run and checks that the named publish job and step succeeded. If publishing starts a separate rollout, Codex waits for the provider to confirm which revision is serving. Other CI providers can supply equivalent evidence.

The hook works in the active chat using read-only checks. If the rollout stalls, you hear what's outstanding. When it lands, Codex picks one to three fitting emoji or uses the app's default confetti. The app respects reduced motion.

[Back to Agent Tools](../../README.md)
