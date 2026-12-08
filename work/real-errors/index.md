# Which of a day’s errors were real

Source: https://cengizhandemiir.github.io/work/real-errors/

One day of our insight worker’s failure log, sorted by who could fix each error: over half were the customer’s, a quarter were noise, some hid real breakage, and one guard had never fired.

- **Shipped**: October 2026
- **Stack**: Python, AWS Lambda, Redis, Google Ads and Meta APIs
- **My part**: Log analysis, fixes, replays, release checks

## Context

Heybooster runs scheduled “insights” over a customer’s ad and analytics accounts. An insight is built from variables: each one queries an API, can pass the rows through custom functions such as a median, and ends in a table function, SQL run in SQLite. Merge variables join other variables. A Python worker on AWS Lambda runs them and logs every variable that fails.

On 30 September 2026 an expired token, a bug in the worker and a query with no rows all looked alike in that log.

## Sorting a day by marker

I read that day read-only, from the log, the reports and the database. Each class of error got a marker, a piece of its message, and an owner: who can fix it. One broken connection logs an event for every variable it touches, so I counted broken insight runs instead.

**Figure 1. Broken insight runs on 30 September, by who can fix them** Share of all broken runs that day.

- customer side54%
- empty merge23%
- worker or code18%
- transient, other5%

*A broken run is an insight a task could not produce because an error was not swallowed. Customer side means a revoked token, a removed permission or an expired link. Most empty merges were chained from other failures.*

Each class got its own pull request, proven by replaying production data before and after. Eight of the nine added 1–9 lines.

## Noise that looked like failure

**Empty merges.** A merge that ran and found no rows was logged like a real abort: 13% of the day. I added “empty dataframe” to the log’s ignore list and replayed the whole day: it dropped exactly those events and none of the aborts.

**SQL errors that meant “no data”.** 82% of SQL error messages named a column a custom function should have added. That step passes header-only input through unchanged, so the column never appears and the table function fails. When it fails on data with no rows, the worker now raises the usual empty-result error. A replay moved 95 of 95 affected variables to an empty result, and none raised anything else. This corrects the label, not the data: those insights still stop.

**Merges that threw away good rows.** A failed merge falls back to an empty table, but about a quarter of merge definitions keep their columns in the table function, so their fallback was `[]` and the outer merge dropped the other side too. Taking the columns from the table function, one line, brought back 440 days of Google Ads data for an account without Meta.

## Errors nobody could read

The worker wrapped every Google Ads exception in a plain `Exception`, whose text is the gRPC call’s repr: `INVALID_ARGUMENT`, “Request contains an invalid argument.” That hid 0.7% of the day’s events. With Google’s own messages in the text, four lines, they named two fields removed in Google Ads API v24 and a manager account connected as an ad account. A scan of every Ads variable definition found 1.6% using removed fields. Definitions are data, so I handed those fixes to the team that owns them.

Meta failures all read “Failed to retrieve Meta access token”. About three quarters of the accounts behind it had no Meta connection at all, and nearly all the rest had a Graph code 190 that a catch-all threw away. The worker now checks the connection first and keeps Graph’s text. Revoked Google tokens and lost Ads permissions were reported as worker bugs, `FAILURE`; they now read `STOPPED`, the customer-side status.

## The same rejection, all day

Labels did not stop the calls. Every datasource with an auth error was still marked as connected, so every insight of every run asks the API again until the user reconnects. On 4 October each broken account and source was rejected about 185 times a day. Each insight runs in its own Lambda invocation, so none knew that another had already been rejected.

The worker now stores an account-wide auth failure in Redis, keyed by report and module, for 3 h. Later variables of that module in that report raise the same error without calling the API. Only markers I could show apply to the whole account are cached, such as `invalid_grant`; a GA4 403 for a blocked metric fails only some variables, so it is not. Re-runs after a reconnect never read the key.

The upper bound was 93% fewer of those calls. Before merging, 21 of 21 logic cases passed; on the live APIs the second variable made 0 calls in 0 ms; and on 4 October data, none of the day’s report-and-module pairs mixed a cached failure with a success. This was the one large diff, 53 lines.

## A guard that never fired

The task runner that feeds the worker was meant to skip accounts without an active datasource. It checked the list after encoding it as JSON, and the string `"[]"` is truthy, so the guard never fired. Those accounts produced 5.3% of all daily reports, and 99.98% of their results failed. The trap itself has [its own note](https://cengizhandemiir.github.io/notes/empty-list-is-truthy/).

Changing only the condition would have been worse. The guard used `return` inside the task loop, so the first such account would have ended the whole run, as a test with two real tasks showed. And it ran after the task was marked in progress, a state the scheduler never picks up again. The fix checks the list before both and uses `continue`: five lines.

## What I got wrong

My first version of the cache leaked between accounts. It read the report id from module-level state that the preview path never reset, so in a warm Lambda one account’s preview got another account’s cached error without calling its own API. A test caught it before merge; the id now comes from the event being processed.

My first marker list was also too wide. It cached every GA4 permission error, which on 4 October data would have dropped healthy variables in 4 runs. Narrowing the marker took that to 0.

## After the release

The last worker changes went live on 15 October. I compared the same 16-hour window on three days: before any fix, with the first fixes live, and after the release.

| Same 16-hour window, 4 Oct = 100 | 4 Oct | 14 Oct | 15 Oct |
|---|---|---|---|
| Broken insight runs | 100 | 92 | 65 |
| Auth errors that reached the API — calls of 50 ms or more | 100 | 70 | 17 |
| Variable time spent on auth errors | 100 | 68 | 21 |

Broken runs fell 35% and auth calls 83%, short of the 93% bound because insights that start in parallel call the API before the first key is written. The Meta token message and the empty-merge events went to 0, and reports marked `FAILURE` fell 68%.

The task runner did not move. Its fix had merged, but its Lambda had not changed since 1 October. After a manual build on 16 October, reports for accounts without a datasource went to 0 in the hour after.

## Where I held back

- Merges aborted because one input came back empty stay in the log: on 30 September, some of them had real rows on the other side. The fallback fix recovers two thirds of those.
- I did not skip calls on the stored token expiry: 39% of tokens that passed a live check had an expiry date in the past.
- The worker cannot fix a revoked token. More than half of the broken runs keep failing until the customer reconnects; they are now reported as the customer’s.

[All write-ups](https://cengizhandemiir.github.io/work/)
