# The Meta SDK reads report results 25 rows at a time

Source: https://cengizhandemiir.github.io/notes/meta-sdk-25-rows/

Note · 9 October 2026

Our insight worker queries Meta through Meta’s Python SDK for the Marketing API. Heavy queries run as asynchronous report jobs: start the job, poll until it is done, then read the rows with `get_result()`.

`get_result()` returns a cursor that fetches pages as you iterate. Called without a `limit`, it reads 25 rows per request. On a 16,609-row product table, forced through a report job, that cost:

| 16,609 rows from one report job | Default | limit 500 |
|---|---|---|
| Pages, one request each | 665 | 34 |
| Reading the result | 236.6 s | 24.2 s |
| Whole query | 258 s | 39.9 s |

The fix is one parameter:

```
- insights.get_result()
+ insights.get_result(params={"limit": 500})
```

The synchronous path in the same worker already asked for 500-row pages. There, a 2,437-row table took 98 requests and 163 s at 25 rows, and 5 requests and 15 s at 500. The report-job read had simply never been given a limit, and it predated my change.

On the report-job path I compared the new read with the old one: a landing-page table and a demographic table came back identical, and on the product table the only differences were Meta’s own drift between runs, spend at the sixth decimal and three renamed products.

## The first diagnosis was wrong

I found this on my second try. After the first deploy, a heavy product query took 268 s, and once more than 14 minutes in a local run. The Meta session had no HTTP timeout, so I added one, and wrote in that pull request that synchronous pages could hang.

That was not what happened. The long waits were on the fallback path, reading report results 25 rows at a time. I edited the first pull request’s description and the ticket comment with a visible correction note, so nobody would trust the wrong cause later, and fixed the page size in a second pull request. The timeout stayed; it was harmless.

The full story of that week, with the queue times and the fleet numbers, is in [Meta reports, from minutes to seconds](https://cengizhandemiir.github.io/work/meta-reports/).

[All notes](https://cengizhandemiir.github.io/notes/)
