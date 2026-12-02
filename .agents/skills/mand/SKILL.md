---
name: mand
description: "Rewrite your previous answer as one or two small paragraphs that keep the whole message and are easy for anyone to read, using ASD-STE100 Simplified Technical English rules. Use when the user types /mand, or says the answer is too long, asks for a TL;DR, or asks to say it shorter or simpler."
---

# Mand

Too long? Shorter. Even shorter. **Mand!** The name comes from VPRO's *Omroep Maxim* sketch "Meneer Mandje".

## What to rewrite

- By default, rewrite **your own previous answer** in this conversation.
- If the user passes text or points at something else (`/mand <text>`, "mand the PR description"), rewrite that.
- Do not do new work, run tools or add new facts. Only reformulate what is already there.

## Output

- Keep each paragraph **small: 3 sentences or fewer, about 50 words at most.** A reader must take in a paragraph at one glance.
- Use **one paragraph** when the message fits in that size. Do not split a short message only to have two paragraphs.
- Use **two paragraphs** when the message does not fit in one small paragraph. Split at the natural seam: first what happened (the result and why), then what the user must do or know next. Two small paragraphs are always better than one long paragraph.
- Never use more than two paragraphs. If the text still does not fit, cut more (see "What to keep").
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
- Does each paragraph have 3 sentences or fewer? If not, split into two paragraphs or cut.
- Is there a second paragraph that the first paragraph can easily hold? Then join them.
- Do the last two lines look exactly like the example?

## Examples

Original: a 150-word answer that explains where a config value comes from. The message fits in one small paragraph:

```
The timeout comes from `api.timeout` in `config/default.json`. The value is 30 seconds. The `API_TIMEOUT` environment variable overrides it.

**...MAND!**
```

Original: a 400-word answer with headings about a failed deploy, three log excerpts, the cause and two fix options. The message does not fit in one small paragraph, so it has two:

```
The deploy to staging failed because the `DATABASE_URL` secret is missing in the new GitHub environment. The app starts, but it stops at the first database query.

Add the secret in the repository settings under Environments → staging. Then run the workflow again. I did not change any code.

**...MAND!**
```
