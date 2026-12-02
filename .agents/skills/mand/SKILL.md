---
name: mand
description: "Rewrite your previous answer as one short paragraph (two at most) that keeps the whole message and is easy for anyone to read, using ASD-STE100 Simplified Technical English rules. Use when the user types /mand, or says the answer is too long, asks for a TL;DR, or asks to say it shorter or simpler."
---

# Mand

Too long? Shorter. Even shorter. **Mand!** The name comes from VPRO's *Omroep Maxim* sketch "Meneer Mandje".

## What to rewrite

- By default, rewrite **your own previous answer** in this conversation.
- If the user passes text or points at something else (`/mand <text>`, "mand the PR description"), rewrite that.
- Do not do new work, run tools or add new facts. Only reformulate what is already there.

## Output

- Write **one paragraph**. Use a second paragraph only if the content has two separate parts that one paragraph cannot hold, for example a result and an action the user must take.
- Use prose only: no headings, bullets, tables or code blocks. Short inline `code` is fine for a name, a path or a command that the user must use.
- Use the language of the original answer.
- End with exactly two newlines and then `**...MAND!**`. Write nothing after it.

## What to keep

Keep the parts the reader needs. Drop the rest.

1. **The answer or result.** Put it in the first sentence.
2. **What the user must do or decide**, if anything.
3. **Warnings and failures** that change what the user does next. Never drop these to make the text shorter.
4. **Important names and numbers**: files, PRs, versions, counts, dates.

Drop narration ("first I checked…"), repeated points, examples when the point is clear without them, hedges, praise, small caveats and offers of more help.

If you cannot keep a required fact in two paragraphs, keep the fact and make the text longer. Being correct is more important than being short.

## How to write (ASD-STE100)

Apply these rules from ASD-STE100 Simplified Technical English. They make text easy to read for everyone, also for people who read English as a second language.

- **Short sentences.** Use 20 words or fewer for each sentence that tells the reader to do something. Use 25 words or fewer for each sentence that describes something.
- **One idea in each sentence.**
- **Active voice.** Write "The test failed", not "A failure was observed".
- **Simple tenses.** Use the present, simple past and simple future. Do not use "would have been" or similar.
- **Common words with one meaning.** Use "use", not "leverage" or "utilize". Use "start", not "kick off". Use one name for one thing, and do not change it.
- **No phrasal verbs** when a single verb exists. Write "find", not "figure out". Write "remove", not "get rid of".
- **Write out the noun.** Do not use "it" or "this" when the reader cannot see what the word refers to.
- **Concrete, not abstract.** Name the thing, the number or the action.
- Technical names (APIs, commands, product names) are always allowed. Explain one only if the reader of the original answer would not know it.

## Check before you send

- Does a person who reads only this text know the result and the next step?
- Is every warning from the original still there?
- Is each sentence 25 words or fewer?
- Do the last two lines look exactly like the example?

## Example

Original: a 400-word answer with headings about a failed deploy, three log excerpts, the cause and two fix options.

```
The deploy to staging failed because the `DATABASE_URL` secret is missing in the new GitHub environment. The app starts, but it stops at the first database query. Add the secret in the repository settings under Environments → staging, then run the workflow again. I did not change any code.

**...MAND!**
```
