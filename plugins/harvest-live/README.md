# Harvest Timesheep for Codex

![The cat inspects three time cards with identical biscuit prints. The crowned lamb holds the evidence.](../../docs/images/timesheep.jpg)

**“What did you spend the last hour on?” The lamb would like to bill it to biscuits.**

Your first work message gives Codex enough context to suggest a Harvest project, task and description. The card sits beside the conversation. You can correct all three fields before starting the timer. If another entry is running, **Switch timer** starts a fresh one and preserves the time and description on the previous entry.

<img src="screenshots/timer-proposal.png" width="700" alt="Harvest Live proposes Royal Pantry’s Biscuit inventory project, Quality control, and a recount of the biscuits. The Start timer button is ready.">

After you press **Start timer**, the proposal folds down to two lines. Click the summary to read the full description or reopen the controls.

<img src="screenshots/running-timer.png" width="700" alt="The collapsed Biscuit inventory timer shows the recount description and Running · 17m in dark mode.">

*Both screenshots use fictional Royal Pantry data. Seventeen minutes and the count is still short.*

## Install

You need Codex desktop and Node.js 18 or newer on the Codex PATH. Each person connects their own Harvest account. If you use Claude Code, see the [prompt-band edition](../../mods/harvest-live/README.md).

```sh
codex plugin marketplace add tdebooij/agent-tools
codex plugin add harvest-live@agent-tools
```

The card and hook appear in Codex as **Harvest Live**. To enable automatic cards, open `/hooks` in the Codex CLI and trust its `UserPromptSubmit` hook. In a new desktop chat, ask **“Open Harvest Live”** to connect your account.

## Connect your Harvest account

1. Expand **Harvest account** and select **Create a personal access token on Harvest**. Paste the token into the card's password field and press **Connect account**.
2. Choose a Harvest workspace if you have several. The card shows the verified user and workspace. If you arrived from a work request, it keeps the proposed description and any project and task it can match.
3. Use **Replace token** to rotate credentials or **Disconnect** to remove the local copy. To revoke the token itself, use Harvest's developer page.

The card encrypts the pasted token for the local plugin process before sending it across the MCP Apps bridge. The plugin uses macOS Keychain or Windows current-user DPAPI. On Linux it stores the token unencrypted in an owner-only file (mode `0600`) in the plugin’s config directory. People sharing an OS login share the configuration. The credential store is designed for a local desktop installation.

## Working hours

The first in-hours message in each chat each local day can open a fresh card, including a chat you resume tomorrow. The default is Monday through Friday from 09:00 up to 18:00. An early message leaves the check available for later.

- **Change the schedule.** Expand **Working hours** or ask “Open Harvest Live working hours”. Pick weekdays, Monday to Saturday, every day, or never. The end time can be 24:00. Settings live in `$XDG_CONFIG_HOME/harvest-live/schedule.json` (usually `~/.config/harvest-live/schedule.json`).
- **Skip one card.** **Dismiss** collapses it without changing your timer. The card remembers dismissal when local storage is available.
- **Skip a chat.** Include the standalone flag `--no-harvest` in the opening prompt. You can still ask to open or refresh the timer yourself.
- **Change the theme.** Open **Appearance → Theme** and choose **Dark**, **Light**, or **Follow Codex**.

<img src="screenshots/working-hours.png" width="700" alt="The working-hours controls show Monday through Friday, starting at 09:00 and ending at 18:00.">

## How the card works

Codex reads your assignments to suggest a project and task. The card fetches current data and handles Start, Switch and Refresh directly. Before switching it rechecks the account, assignment and running entry. If a proposal is stale, you review the new state. While visible, the summary checks the entry every minute. A stopped entry shows its recorded duration.

Concurrent writes from different chats share a per-user lock. If the server exits mid-operation, check the timer in Harvest and verify that the process ID in `account-operation.lock` has stopped before removing the file from the plugin’s config directory.

## Test

Run the self-check from the repository root. It uses synthetic data.

```sh
node --test plugins/harvest-live/account.test.mjs plugins/harvest-live/test.mjs
```

[Back to Agent Tools](../../README.md)
