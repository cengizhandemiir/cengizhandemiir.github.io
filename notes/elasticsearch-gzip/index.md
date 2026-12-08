# Elasticsearch ignored our gzip

Source: https://cengizhandemiir.github.io/notes/elasticsearch-gzip/

Note · 17 November 2026

One of our AI assistant’s tools lists the insights in a report package, with each table’s name, type and row count. To get those three values it asked Elasticsearch for the document’s `dashboards` field, which holds every table as one JSON string. The writer caps a table at about 20,000 rows, so that field ran 1–7.7 MB per insight.

For one package over 7 days, 18 insights, the response was 24.8 MB. From my laptop the call took 10.5–20 s, at about 2 MB/s.

## What I measured

Before blaming the query, I put the server’s numbers next to the client’s:

| Same package, 18 insights | Time |
|---|---|
| Elasticsearch `took` | 0.02–0.06 s |
| Time to first byte | ≤ 0.26 s |
| Wall time, 24.8 MB body | 10.5–20 s |
| Wall time without `dashboards` | 0.07 s |

The cluster answered in milliseconds. The rest of the time went to moving bytes.

## The gzip part

Compression looked like the cheap fix. Sending `Accept-Encoding: gzip` changed nothing: the endpoint, nginx in front of Elasticsearch, returned the body uncompressed. It would not have been enough anyway. The body compresses only 2.9–3.5×, so a call would still have carried megabytes of tables the tool did not need.

Production calls were faster than my laptop: 15 recorded calls took 0.05–5.3 s, median 0.27 s, and none reached the 10 s client timeout. Big packages still paid 1–5 s every time.

## What replaced the payload

The tool needs three values per table, not the tables. The query now drops `dashboards` from `_source` and computes the summary inside the cluster with a Painless script field:

```
body["_source"] = {"includes": _LATEST_SOURCE_FIELDS, "excludes": ["dashboards"]}
body["script_fields"] = {"dashboards": {"script": {"source": _TABLE_SUMMARY_SCRIPT}}}
```

The script walks the stored JSON string and returns `[name, type, rows]` for each table. It splits tables on `}, {"` and counts `], [` between `"data": [` and the closing `]]`, so it does not depend on key order. Names come back still JSON-escaped, and the Python side decodes them with `json.loads`.

- As a read-only probe, before any code: it matched Python’s counts on 463 tables, in 0.05–0.29 s against up to 14 s.
- After the change, through the real code: 220 insights and 389 tables, 0 mismatches. The tool took 0.13–0.22 s and its answers were 1.3–11.7 KB.

The other options were a summary field written by the service that stores the reports, a longer timeout, which would only hide the cost, and gzip at the infrastructure level.

The habit I kept from this: when a search tool is slow, compare `took` and time to first byte with the wall time and the response size before touching the query. The rest of that week’s search work is in [Report search in 300 ms](https://cengizhandemiir.github.io/work/report-search/).

[All notes](https://cengizhandemiir.github.io/notes/)
