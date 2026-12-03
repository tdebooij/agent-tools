# Mand!

![A ginger cat holds the red microphone as the crowned lamb presents a Delft basket. The caption reads MAND!](mand.png)

“Could you describe the basket in fewer words?” The lamb leans into the cat’s microphone. **“MAND!”**

**Type `/mand`.** Your agent rewrites its last answer in one or two short paragraphs. You get the result first, followed by anything you need to do, important names and numbers, and warnings that still matter.

## What comes back

> The biscuits shipped in release 2.4. Keep the tin closed until 15:00 so the icing can set.
>
> **...MAND!**

It keeps the language of the original and uses the short sentences, active voice and common words of Simplified Technical English. For text of your own, type `/mand` followed by the passage. [ASD-STE100](https://www.asd-ste100.org/)

## Install in Codex

```sh
npx skills add tdebooij/agent-tools@mand --agent codex
```

Append `-g` to use Mand! across projects. After a long answer in Codex, type `/mand`.

## Install in Claude

```sh
npx skills add tdebooij/agent-tools@mand --agent claude-code
```

Append `-g` to use Mand! across projects. After a long answer in Claude Code, type `/mand`.

Mand! also works in other agents that load skills. Run `npx skills add tdebooij/agent-tools@mand` to choose an agent.

## Why “mand”?

In the Dutch VPRO sketch, Meneer Mandje tries to describe a basket from Makkum. Every take has to be shorter. Eventually all that's left is the Dutch word for basket. [Watch Meneer Mandje](https://www.youtube.com/watch?v=ypSKDY4Jp3g)

[Back to Agent Tools](../../../README.md)
