# Agent answers that match the account

Source: https://cengizhandemiir.github.io/work/google-ads-ground-truth/

The AI assistant writes its own Google Ads queries. 15% of them failed, and some of the ones that worked answered a different question. I checked both against counts I made myself.

- **Shipped**: November 2026
- **Stack**: Python, Google Ads API, GAQL, httpx
- **My part**: Log analysis, ground truth, code, replays

## Context

Heybooster’s assistant can answer questions about one Google Ads account by querying it live. The model writes a GAQL query, our server sends it to the Google Ads API, and the rows go back to the model. A wrong query either fails or returns rows that answer a different question.

## How I found it

In November 2026 I swept 14 days of the assistant’s logs. 30 of 199 Google Ads tool calls (15%) had failed with “Request contains an invalid argument”: queries the model wrote and Google rejected. The most common reason was a field used in WHERE but missing from SELECT.

Google’s full error message reached the model, and it repeated the mistake anyway, on one day eight times in a row. A prompt rule I had added a week earlier, “select `campaign.status` whenever you filter on it”, had not stopped it: 15% of calls after it still failed.

## What I built

A retry below the model. When Google answers that fields “must be present in SELECT clause”, the server takes the quoted names from the error, adds them after SELECT and sends the query once more. Nothing else changes.

I re-ran the 30 failed queries through the new code: 14 succeeded, which takes failures from about 15% to about 8%. With a request counter on the 169 previously successful queries, every one still made exactly one request. It went live on 17 November.

## What the retry broke

To check it live, I asked the agent for a product query on `shopping_performance_view` that filters `campaign.status != 'REMOVED'` without selecting it. The server added the field, retried once and returned ten rows. The mechanism worked.

Then I checked the answer itself against Google, read-only. I pulled all 65,841 product × campaign rows for that week and summed them per product. The agent’s top 10 shared only 3 products with the true top 10.

> It was not new. Before the retry, the model had added `campaign.status` itself in 9 of 15 such failures, following my own prompt rule, and 11 of 18 successful product queries in 21 days already had it in SELECT.

On that view, any campaign field in SELECT splits each product into one row per campaign, and 7,458 of 8,221 products ran in more than one campaign. The agent was ranking per-campaign slices. Adding `campaign.status` made the query valid and the answer wrong.

All 38 status filters on that view in the previous 30 days were `campaign.status != 'REMOVED'`, and in the week I summed, removed campaigns had no spend. The retry now drops that one condition instead of selecting the field, and still adds any other field Google names. I replaced my prompt rule with its opposite: in `shopping_performance_view`, select and filter no campaign field unless the question is per campaign. Re-run, 14 of the 31 queries that had failed before the deploy succeeded, 9 of them by dropping the filter, and the test query returned the true top 10.

## Proving it before the merge

This time I tested before merging. I took 60 real Google Ads turns from the previous 30 days, rebuilt each conversation’s history, and ran them on main and on the branch. On product questions not asked per campaign, main split rows in 6 of 7; the branch split none in 14 runs. Questions asked per campaign kept their campaign filter in all 6 runs. On the other questions failures stayed flat, 2 of 23 on main and 3 of 30 on the branch, the extra one unrelated.

After the deploy I asked a natural question in the app: the top 10 products by spend in the last 7 days. The query had no campaign field, and the answer matched my own sum of 64,510 rows exactly.

## Negative keywords and counting

Six days later a real conversation showed a different failure. Asked which campaign names did not match their keywords, the agent queried `keyword_view` without looking at `ad_group_criterion.negative` and listed negative keywords as targeted ones; in one ad group, 115 of 119 rows were negatives. The user corrected it, and it insisted four times. The same answer claimed to cover every campaign after a `LIMIT 500` query returned exactly 500 rows, because our truncation flag checked `>` instead of `>=`.

The fix was three prompt rules (on negatives, on “active” meaning enabled at every level, and on re-querying when the user contradicts an answer), `ad_group.status` added to SELECT automatically on ad and keyword queries, because the prompt alone missed it on 2 of 9 ad queries, and `>=` for the flag. A replay harness of 8 scenarios, with ground truth from paginated GAQL, went from 0/8 on main to 15/16.

Its live test found the next problem. The model counted rows itself and miscounted: 118 negatives became “109”. Under pushback it said “you’re right, I mixed them up” even when its query had excluded negatives. I turned on `returnTotalResultsCount`, so every result carries a `rowCount` from Google that ignores LIMIT: a `LIMIT 5` query over 118 negatives reports 118, for 0–150 ms more.

> My first wording, “your earlier queries”, failed: the conversation history is text only, so the model never sees its earlier tool calls.

The prompt now takes counts only from the `rowCount` of a query filtered to exactly the counted set, and admits a mistake only when new rows contradict a name or number in the earlier answer.

That live test found one more: shared negative lists were counted through campaign links whose own status was REMOVED, 15 lists instead of 12. I measured a one-sentence prompt fix before choosing it over a code filter: filter on `campaign_shared_set.status`, not the list’s status. The right list count went from 1/6 runs to 6/6.

**Figure 1. Replays against ground truth** One dot per run. Filled: matches the independent count. Before is main, after is the branch.

- Product questions with no per-campaign split Before1/7 After14/14
- Negative-keyword scenarios answered right Before0/8 After15/16
- Exact totals on counting questions Before0/6 After10/12
- Re-query when the user pushes back Before0/2 After9/9
- Shared negative lists counted right Before1/6 After6/6

*Real questions replayed with their original history on production data, November 2026. Ground truth is paginated GAQL or my own sums. Exact totals cover three counting questions: 0/2 each on main, and 3/3, 3/3 and 4/6 on the branch.*

| Measure | Before | After |
|---|---|---|
| Google Ads calls failing on invalid GAQL — 14 days of real queries, re-run offline | 30/199 (15%) | 16/199 (about 8%) |
| Products shared with the true top 10 — one test question, after the first retry | 3/10 | 10/10 |
| Replies wrongly admitting a mix-up under pushback | 3/4 | 3/18 |

## What I would do differently

Check the numbers, not only the query, before the merge. The first version of the retry passed every check I ran, because those checks counted queries that succeeded. Only a sum I made myself showed that a valid query was answering a different question, and the prompt rule that caused it was mine.

[All write-ups](https://cengizhandemiir.github.io/work/)
