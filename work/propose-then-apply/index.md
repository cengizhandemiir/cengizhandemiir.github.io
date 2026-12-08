# The agent proposes, the human applies

Source: https://cengizhandemiir.github.io/work/propose-then-apply/

Heybooster’s AI chat can recommend Google Ads negative keywords and placement exclusions, but it cannot apply them: only a confirmation card can. Then I made the card hold only what the conversation had named.

- **Shipped**: October–November 2026
- **Stack**: Python, FastAPI, Model Context Protocol, Google Ads API, GAQL
- **My part**: Analyze tools, apply route, prompts, Google Ads queries, replays

## Context

Heybooster runs a Model Context Protocol server and an in-app chat over one tool registry, so outside AI hosts and our own chat call the same tools. A teammate built the server and the registry. This page is about the tools I added to it, and the one I kept out.

In October 2026 the request was for the chat to act on Google Ads: negate wasteful search terms when the user asks. The ticket allowed only negative keywords and placement exclusions, and asked that nothing run before the user typed “yes, do it”.

## Apply is not a tool

I built two read-only tools, `analyze_negative_keywords` and `analyze_negative_placements`. They look up what they are given in the live account and return candidates with ids, cost, clicks and conversions. The app shows those in a confirmation card under the answer, built by a teammate, where the user unticks what to keep and presses Apply.

Apply is an HTTP route that only the card calls with the user’s session. It accepts only the two negative add-ons and at most 500 items, and passes a 60-second token minted for that user to the add-on service, which checks access again. It is deliberately not a tool. Every registry tool is also served to outside MCP hosts, which have no card, so a tool that writes would let any connected model change an ad account. Every registry tool is annotated read-only.

> I dropped the ticket’s typed “yes”. A yes in chat is one more piece of text for the model to read. The system prompt says the model cannot change the account and must never treat a “yes” in chat as approval.

Before the merge, “Yes, I want it, add them all as negatives” typed in chat made 0 tool calls, and the model pointed at the card. The card’s 19 items, applied in Google Ads’ validate-only mode, which checks each operation without writing it, all passed. The rest of this page is about what the card contained.

## Only the terms the conversation named

In the first version the add-on picked the candidates itself, with a waste rule I wrote. A customer’s screen recording showed the result. Asked whether they were showing ads on irrelevant keywords, the chat filled the card with 85 rule candidates unrelated to the question. Asked to negate the terms from its answer, it returned the same 85, and explained a missing term with “a different threshold”. The term was already a negative.

The tools now require the terms or URLs the answer named, copied verbatim, and return the rest as `not_found`. Replayed on production data, the recording’s three messages gave cards of 9, 8 and 16 rows, each holding exactly the terms the answer had named.

## A sentence in a tool description

In November a user was told that account-level exclusions would not affect Performance Max campaigns. I replayed the conversation against the stored report, and every number in the answer matched. The claim came from one sentence in the placements tool’s description, which I had written in the first version. A tool description goes out with every request, so the model treats it as fact. Google’s current documentation says the opposite, and the description now does too. In three replays with the fixed sentence, and the same three after the deploy, none of the wrong phrasings appeared.

## From terms to rows

The card held the right terms, but in the wrong places: the add-on offered each term in every enabled ad group where it had run. Asked about one campaign, the card listed 138 rows across 37 campaigns, 23 of them in that campaign, all preselected. The tool now requires the campaigns, copied from the same table rows as the terms. The replay gave 18 rows, all in that campaign, and all 34 term → campaign pairs the model passed matched the row it had read each term from.

Inside a campaign, each term still went into every ad group. A card for 14 terms had 98 rows, 61 with no clicks and 6 that had converted. The model decided per row, and the tool had nowhere to put a row. It now takes explicit rows: search term, campaign and ad group id. Against the live account, the 13 rows the model copied in a replay of that chat gave 12 candidates, none zero-click and none converting. The same terms passed with their campaigns gave 66 rows, 42 of them zero-click.

**Figure 1. What the card held, three fixes** One dot per card row. Filled: the row is what the line names.

- “Am I showing ads on irrelevant keywords?” Filled: a term chosen in the conversation, not by a rule Before0/85 After9/9
- Negatives for one campaign. Filled: a row in that campaign Before23/138 After18/18
- Negatives for 14 named terms. Filled: a row with clicks Before37/98 After12/12

*Before: cards from production chats, October–November 2026. After: the same messages replayed read-only on production data before each merge; the 12-row card was built against the live account. 6 of the 98 rows had converted, and none of the 12.*

## Rules over the whole table

Users also ask by rule: no brand name, ROAS below 1, cost per click above a threshold. For one such rule the chat found 8 terms; the rule matched 155 times as many rows. The model could read 100 rows per call in 8 tool steps, and the first 300 rows of the cost-sorted table held 9–18 matches.

The report tool now takes filters that the server applies to the whole table before paging, and returns the match count and column totals. The model cannot copy hundreds of rows into a tool call: a row cost about 53 output tokens, so about 300 rows filled the 16,000-token limit. So for a rule it passes the filter call itself, and the server reads the first 500 matching rows. On the same question the chat’s match count equalled my own count over the raw table, and the card held exactly the first 500 minus 10 terms too long for Google Ads.

Totals also stopped the model from inventing an average. Asked for a cost per click “above average”, it had assumed one and added a condition nobody asked for, which kept 1.4% of the matching rows. With totals its count equalled the count on the raw table. The same tests found that a brand typed with a capital İ filtered out nothing, which became a note on [Python’s casefold and the Turkish İ](https://cengizhandemiir.github.io/notes/turkish-dotted-i/).

> My first totals summed every numeric column. In a replay the model reported the ROAS column’s sum, 0.82, as the overall ROAS, which was 0.0008. Ratio columns are no longer summed.

## The card after the turn

A reopened chat lost its card. Each proposal is now saved with the reply, and Apply writes its outcome onto it, with Google’s reasons. On the way I found that the conversation endpoint converted every key to snake case: the card would still have rendered, but Apply would have sent empty ad group ids.

Apply also has to finish. A validate-only apply of 463 operations over 82 ad groups took 50 s, one ad group after another, against a 30 s timeout. With 8 threads it took 6.9 s, with 0 errors.

| Measure | Before | After |
|---|---|---|
| Card rows in the campaign asked about | 23/138 | 18/18 |
| Card rows for the same named terms — zero-click and converting rows in brackets | 98 (61, 6) | 12 (0, 0) |
| Rule matches the chat reported — share of the true count; equal to an independent count after | 0.6% | 100% |
| Validate-only apply, 463 operations | 50 s | 6.9 s |

## What I got wrong

Three of these problems were mine: the waste rule, the Performance Max sentence and the first totals. The bigger mistake was the order of work. In a few weeks the negatives area collected more than a dozen tickets, because each fix shipped before the next problem showed up in production.

On 26 November I stopped and ran a read-only test matrix first, across several accounts and question types, with Apply in validate-only mode and a fixed budget for model calls. The invented average and the İ came out of it, and so did the typed “yes”, in a new form. Under an answer that already had a card, “yes, negate them” made the model call the tool again from its earlier text, which holds no ad group ids, and the new card spread to 43 rows, 11 of them zero-click. The prompt now says that a card stays under the answer that made it. In 4 of 4 replays the model pointed at the card already shown.

Left open when the ticket closed: the rule runs on the nightly report while the card shows live numbers, and the model sometimes proposes terms that are central to the business.

[All write-ups](https://cengizhandemiir.github.io/work/)
