# Meta reports, from minutes to seconds

Source: https://cengizhandemiir.github.io/work/meta-reports/

Every Meta query in our insight worker ran as an asynchronous report job, and paid Meta’s queue twice per report. Most of them did not need to.

- **Shipped**: October 2026
- **Stack**: Python, Meta Marketing API, AWS Lambda
- **My part**: Profiling, design, code, rollout

## Context

Heybooster runs scheduled “insights” over a customer’s ad and analytics accounts. Each insight definition says which APIs to query, how to merge the results and what to compute. A Python worker on AWS Lambda does the fetching, and the same worker serves on-demand runs.

In October 2026 we added custom date ranges: a user picks a range in the app and waits while the report is built. Waiting made slowness visible. A custom-range report took about 25 seconds, and the heaviest Meta queries on large accounts took two minutes or more.

## Measuring first

> Report jobs exist for queries Meta considers too heavy to answer inline. The worker used them for everything because earlier synchronous attempts had hit Meta’s “too heavy” errors on large accounts.

I wrapped the Meta SDK’s API calls and the HTTP layer in a profiler and ran real insight definitions read-only against production accounts. Three things came out of it:

- Rate limits were not the cause. The app used 0.04% of its allowance.
- Every Meta query ran as an asynchronous report job, polled every half second. Meta’s queue took 16–23 s per job before the result was ready.
- The current and the comparison period ran one after the other, so every report paid that queue twice.

The same query run synchronously took 5–8 s and returned the same table. I checked that by comparing the md5 of both outputs, not by eye.

## What I built

- **Synchronous first, report job as fallback.** The worker now asks for 500-row pages synchronously and falls back to a report job when Meta returns one of its “too heavy” error codes, or when the synchronous query runs past a 45-second budget.
- **Both periods in parallel**, on two threads.
- **An action-type filter**, so Meta returns only the conversion types the insight asks for instead of every action on the account.
- **An early exit on failed jobs.** When Meta marked a report job as failed, the worker used to keep polling for up to 500 s.

> Asset breakdowns stay on report jobs: in synchronous responses Meta orders the fields of each asset differently, and I did not want a table that differs only in key order.

None of this changes what an insight definition looks like. The change sits in one module of the worker, so every scheduled run got it too, not only custom ranges.

## Proving the tables did not change

A faster query that returns different numbers is a regression, not a speed-up. Before merging, I ran every query shape the insights use through the old and the new path on a set of production accounts and compared the tables row by row.

The median time per query shape went from 17–28 s to 1.1–4.3 s. Every difference between the two runs had an explanation I could write down: results with zero rows, live data changing between the two runs, old runs that had failed, and a column order that the change fixed. The action-type filter had one known edge effect, a handful of conversions on accounts with hundreds of thousands; I accepted it and wrote it down in the pull request.

**Figure 1. Query time, before and after** Seconds, log scale. before after. A bar is a range across query shapes or accounts.

- Median per query shape 17–28 s → 1.1–4.3 s · parity run
- Heavy ad × age × gender query 113–142 s → about 25 s
- Heaviest query, largest account 226 s → 29 s
- Reading one report job, 16,609 rows 236.6 s → 24.2 s · the page-size fix
- Custom-range report in the app about 25 s → 12 s · test account

*Measured on production accounts, read-only, October 2026. The custom-range figure is end to end in the app; the others are single worker queries.*

## What I got wrong

On the day of the deploy, a heavy product query took 268 s. I found that the Meta session had no HTTP timeout, added one, and wrote in the pull request that synchronous pages could hang.

That explanation was wrong. The long waits were on the fallback path: `get_result()` read report-job results in the SDK’s default pages of 25 rows. On a 16,609-row table that is 665 requests and 236.6 s of reading. With 500-row pages it is 34 requests and 24.2 s.

I fixed the page size in a second pull request. Then I edited the first pull request’s description and the ticket, with a visible correction note, so nobody reading them later would trust the wrong cause. The timeout stayed; it was harmless and still useful.

## Where I held back

GA4 had the same pattern of sequential periods. Before copying the fix, I checked the logs: scheduled runs already hit GA4’s limit on concurrent requests. So the periods run in parallel only for on-demand runs, where a person is waiting, and scheduled runs stay sequential.

## Across the fleet

| Worker, all scheduled runs | 4 days before | 2 days after |
|---|---|---|
| Lambda duration, median | 6.9–7.3 s | 5.8–6.1 s |
| Lambda duration, p95 | 85–92 s | about 61 s |
| “async get result” errors per day | about 250 | about 122 |

## Afterwards: a lookup that failed every night

> Meta’s error subcodes carry the real reason. Our log lines kept only the message, so the two failures looked like one vague error.

Later that month, a lookup of paused ads was failing about 190 times a day on large accounts with two opaque messages, “Invalid parameter” and “Service temporarily unavailable”. A read-only probe across the accounts that run those insights showed they were Meta’s “too many rows” and “synchronous timeout” subcodes, and that the number of paused ads did not predict which accounts failed.

The fix retries the lookup as a report job, fetches a single page sorted by spend, reads the results on ten threads, and puts Meta’s subcode into every error message. Lookup failures went to zero from the day it shipped, and the slowest accounts went from 98 to 40 s, 56 to 7.5 s and 87 to 37 s.

## What I would do differently

Profile every leg of the path, including reading results. I had measured the queue and the synchronous call carefully, and the 25-row pages hid behind an explanation that sounded right.

[All write-ups](https://cengizhandemiir.github.io/work/)
