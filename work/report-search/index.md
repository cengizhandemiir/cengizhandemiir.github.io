# Report search in 300 ms

Source: https://cengizhandemiir.github.io/work/report-search/

The AI assistant’s search tool waited ten seconds on every call, then quietly searched report titles instead. Searching inside report tables had never worked in production.

- **Shipped**: November 2026
- **Stack**: Python, Elasticsearch, Painless, MongoDB
- **My part**: Diagnosis, code, live checks

## Context

Heybooster’s second-generation AI assistant answers questions from a customer’s own reports. Its first step is usually a search for the reports and tables that mention a word. The reports live in Elasticsearch, and each document carries its tables as one JSON string of 1–7.7 MB per insight.

The day after the new assistant went live, I read the saved tool calls. Every report-search call since launch had taken 10.1–11.1 s.

## How I found it

Ten seconds is the Python Elasticsearch client’s default timeout. The search timed out, the code logged it, and a fallback searched report titles in MongoDB. The answer still arrived, slower and thinner, so nothing looked broken.

I ran the same request read-only against the production cluster and took it apart:

- The full search body: 17.5 s of server time (`took`), with or without highlighting.
- A `multi_match` on all four search fields: 89 ms.
- The leading-wildcard `query_string` (`*word*`) on the three small fields only: 5 ms.
- A plain count from the same laptop: 0.2 s, so not the network.

The cost was one clause: a leading wildcard over the field that holds the tables, which makes Elasticsearch scan every term of a field built from megabyte-sized strings. The query needed 17.5 s and the client gave up at 10, so table-row search had never worked in production.

## What I built

### A prefix instead of a wildcard

`*word*` became `word*`. Turkish adds suffixes to the end of a word, so a prefix still finds the inflected forms. On 6 real searches the server time went from 17–33 s to 0.15–1.1 s, with the same reports at the top. The change was nine lines in and nine out, plus one test that fails without it.

### A table summary computed in the cluster

> In production this tool took 0.05–5.3 s, median 0.27 s; big packages paid 1–5 s per call. The 10 s timeout showed up only in my replays from a laptop.

A second tool lists a report’s tables by name, type and row count. To get those three values it pulled the whole tables field: 24.8 MB for one report package of 18 insights. The cluster answered in 0.02–0.06 s, the first byte arrived within 0.26 s, and everything after that was transfer. Our Elasticsearch endpoint [ignored `Accept-Encoding: gzip`](https://cengizhandemiir.github.io/notes/elasticsearch-gzip/), and the tables compress only 2.9–3.5× anyway.

I replaced the field with a Painless `script_fields` script that returns `[name, type, rows]` per table, computed inside the cluster. It splits the JSON string on table boundaries and counts rows by their delimiters, so key order does not matter. In a read-only probe it returned in 0.05–0.29 s, where the full documents took up to 14 s. Run through the real code on live data, it matched the Python row counts on 220 insights and 389 tables with 0 mismatches.

### Turkish letters

About 51% of documents stored their tables with Turkish letters as JSON escapes. `Kişisel` was written as `Ki\u015fisel`, which the analyzer splits into `ki` and `u015fisel`, so no table word with ş, ı, ğ, ü, ö or ç could match. The cause was Python’s `json.dumps` default, `ensure_ascii=True`, in three writers; nobody had chosen it. I set `ensure_ascii=False` in all three ([a short note on it, in Turkish](https://cengizhandemiir.github.io/notes/ensure-ascii/)). Nothing depended on the escaped form: every reader parses the JSON, and the MongoDB copy already held raw Unicode. Before shipping, I replayed a real document through the edited writer and checked that its rows were equal after parsing.

## Proving it

A replay of one real chat on the old and the new code took 60.8 s with three 11-second fallbacks, against 30.4 s with 20 table hits, and gave the same figures.

**Figure 1. Search and listing time, before and after** Seconds, log scale. before after. A bar is a range across cases.

- Search query, server time 17–33 s → 0.15–1.1 s · 6 real searches
- Search tool in production 10.1–11.1 s → 298 ms · test chat after deploy
- Table listing, one call up to 14 s → 0.05–0.29 s · read-only probe

*Measured read-only against the production cluster, 17 November 2026. The production row is the tool’s wall time in saved conversations; the other two rows are single requests.*

The search fix went live on 17 November. In a test chat on production right after the deploy, the search took 298 ms and returned table-row hits. I also made every saved tool call record which store it read, so a silent fallback now shows up in the data. In the first 32 tool calls after that, across 7 conversations, every insight tool read Elasticsearch, and searches took 9–545 ms.

Of 300 documents written after the encoding fix, 0 had escapes and 105 had raw Turkish letters; of 280 written just before it, 76 were escaped. On one account the word *mağaza* (“store”) had matched 0 table documents in 30 days, and matched 25 afterwards. Older documents keep their escapes until the index’s retention of about three weeks ages them out.

## What I got wrong

My first comparison said the prefix query returned the same reports on all 6 cases. That held only for the top 10 the tool returns. Over full match sets, 7 of 10 real words were identical. The losses were words inside a longer token, such as an underscored campaign name or a URL, and mid-word searches lost 3–46% of their matches.

Production found no table rows at all at the time, so a prefix that misses some mid-word hits was still a net gain. I decided on those numbers and kept the prefix.

## Where I held back

Real substring search needs an analyzer on the index side, such as n-grams or word-delimiter splitting. That changes the index, not the query, so I offered it as separate work.

For the listing, a longer client timeout was a one-line option, but it would only have hidden the cost. Gzip, at 2.9–3.5×, would still have left megabytes.

## The check I run first now

In my replays the listing tool also hit the ten-second timeout and looked like the search problem. One was query cost, the other payload. Before I blame Elasticsearch now, I put four numbers side by side: the engine’s `took`, the time to first byte, the wall time and the response bytes. If `took` is small and the bytes are large, the engine is not the problem.

[All write-ups](https://cengizhandemiir.github.io/work/)
