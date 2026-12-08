# How I work with coding agents

Source: https://cengizhandemiir.github.io/ai/

A coding agent now writes much of my code at Heybooster. This page is how I keep that honest: what I hand over, how I check what comes back, and what stays with me.

## The brief comes first

An agent works from what it is told, so I write that down before it starts. For a read-only audit of every live insight definition, the brief ran to 317 lines: 57 failure patterns I already knew, the rules that kept every call read-only, and how to back off when an API answered 429. Every brief says what is already ruled out and what “done” looks like.

Long tasks end with a hand-off file: the decisions taken, the facts found in the data and the branches left open. The next session starts from that file instead of from zero.

## Many agents, one question each

The audit ran in rounds of two to six agents at a time. Each had its own set of test accounts, so their API quotas never collided. Three more agents then took the raw output in turn: one extracted the findings, one checked each finding against the source documents, and one checked coverage: every unique insight in the sheet, about 85% of its rows. Sixteen raw batches became ten verified ones, with about 1.8 problems per insight.

> The findings went to the team that owns the insights in batches, starting with the 3.6% of insights that never returned a result.

## Replays before the merge

A change to the chat is tested on real questions, not on a demo. A harness runs the chat loop in-process against production data, with every write blocked, and builds exactly the system prompt the service builds. With a fake model and the real tools the checks are deterministic; with the real model they are live. Real conversations are replayed on main and on the branch before the pull request leaves draft, not after the deploy.

A small pytest plugin points the test suite at a local MongoDB and Redis, so runs of 169 to 1,881 tests need no Docker.

## A number the system did not produce

A 200 is not a test. Every number a user would see gets checked against one I computed another way: paginated API queries with no cap, an independent query at campaign level, or pandas over a sheet. That is how I found that my own retry was splitting each product into one row per campaign: a “top 10 products” answer shared 3 of its 10 products with the truth. After the fix, the same question matched my own sum over 64,510 rows.

The whole story is in [Agent answers that match the account](https://cengizhandemiir.github.io/work/google-ads-ground-truth/).

## Grading, then reading

Some answers are not one number. For those, a stronger model grades each answer on five points: are the numbers right; are the metric, scope and dates right; does it warn where it should; does it say what it could not do; does it do the job. Cheap checks run beside it: a token leaked into the answer, rows from another account, raw field names, a reply in the wrong language. I read every flagged answer myself.

In one round on a chat over live ad APIs, with seven marketer personas drawn from real customer questions, cases passing every check went from 3 of 15 to 6 of 15, and failed checks from 25 to 10. One of the fixes was money shown 100 times too high: [Testing a live-data chat, one fix per finding](https://cengizhandemiir.github.io/work/expert-test-round/).

## Small samples, fixed limits

Zero errors in about 40 samples sounds clean. At 95% confidence it still allows an error rate near 9%, so I did not write “under 1%”; the claim waited for a larger evaluation of 6,720 calls.

Live model runs cost money. Each experiment starts with an estimate and a fixed cap, runs only after I agree to it, and has a guard in the script that stops it below the cap. A run stops early once the answer is already clear.

## Stopping when the numbers say no

Measurements stopped four ideas:

- **A thinking-level picker:** 16.5, 19.9 and 23.3 s per answer, with no difference a user could see.
- **Follow-up suggestions:** 1.0–1.9 s more on every turn.
- **Code-mode tool calling:** right on 28 of 28 runs, but slower on easy questions.
- **A newer chat model** that sent its whole answer in one burst at the end, so it felt slower even when it was not.

The longest of these is [Choosing the model by measurement](https://cengizhandemiir.github.io/work/choosing-the-model/).

## What stays with me

- Commits, pushes, pull requests and ticket changes happen only when I say so.
- I read every diff myself, in the editor’s diff view, before it is committed.
- Access to production databases and servers stays with me. When an agent proposed reading production settings from a service’s environment file, I said no.
- Data an agent creates in production for a test is deleted only on my word, and the deletion is checked.
- I write the replies to my colleagues’ review comments myself.

## Small diffs, written tests

The agent works to my rules: the smallest change that fixes the problem, with tests counted in that size, and a test scenario in every pull request that says exactly what was run and what came back. Of my 384 merged pull requests since June 2026, 311 have one, 126 include a ready-to-run curl, and 58 list what was found on the way.

## When the agent is wrong

The agent keeps short notes across sessions, one fact each, about 130 of them since August. Its mistakes go in them too. Once a branch that was missing a check created three test chats in production. They were deleted on my word, and the deletion was verified.

Every write-up on this site went through this loop. [Read the write-ups](https://cengizhandemiir.github.io/work/).
