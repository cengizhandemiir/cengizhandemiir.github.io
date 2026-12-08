# Cengizhan Demir.

Source: https://cengizhandemiir.github.io/

Software engineer at [heybooster](https://www.heybooster.ai/). I build the LLM agent that answers marketers’ questions from their live ad accounts, the pipelines behind it, and a crawler for competitors’ ads. Then I check the agent against counts I make myself.

1. Denim workshop
2. Mechatronics
3. QA
4. Python backend
5. LLM agents

[Read the write-ups →](https://cengizhandemiir.github.io/work/) · [About me](https://cengizhandemiir.github.io/about/)

- **[The workshop](https://cengizhandemiir.github.io/about/)** (2017–22): Ran a denim-washing workshop while studying mechatronics; CNC shops and a university electric-vehicle team on the side.
- **[Test bench](https://cengizhandemiir.github.io/cv/)** (2023–24): QA engineer: end-to-end suites in Playwright and Selenium. Never trust the happy path.
- **[Server room](https://cengizhandemiir.github.io/work/)** (2023–now): Python services, scheduled pipelines over ad-platform APIs, a nightly crawler.
- **[Agent console](#trace)** (now): An LLM agent that answers questions over live ad accounts, checked against an independent count.

## Measured before and after.

Each write-up starts from a number in production and ends with the same number after the change.

- [Answers that survive a four-minute turn](https://cengizhandemiir.github.io/work/long-turns/): lost at 269 s → saved (Nov 2026)
- [Report search in 300 ms](https://cengizhandemiir.github.io/work/report-search/): 10.1 s → 298 ms (Nov 2026)
- [Agent answers that match the account](https://cengizhandemiir.github.io/work/google-ads-ground-truth/): 15% failed → 8% (Nov 2026)
- [Competitor video ads that play](https://cengizhandemiir.github.io/work/competitor-video/): 53% broken → 130/130 play (Nov 2026)
- [Meta reports, from minutes to seconds](https://cengizhandemiir.github.io/work/meta-reports/): 226 s → 29 s (Oct 2026)
- [Choosing the model by measurement](https://cengizhandemiir.github.io/work/choosing-the-model/): 2/5 → 5/5 (Oct 2026)

[All write-ups →](https://cengizhandemiir.github.io/work/)

## One question, twelve steps.

What happens between a marketer’s question and the answer: the agent plans and writes a query, the API rejects it, a retry below the model fixes it, and the count is checked.

**Which active campaigns spent money last week and converted nothing?**

- 0.0 s · You → Agent: Which active campaigns spent money last week and converted nothing?
- 0.6 s · Agent: “Active” means enabled at every level. It needs cost and conversions for the last 7 days.
- 1.3 s · Agent → Tools: `SELECT campaign.name, metrics.cost_micros, metrics.conversions FROM campaign WHERE … DURING LAST_7_DAYS`
- 1.5 s · Tools → Ad API: The query goes to the ad platform as the model wrote it.
- 3.2 s · Ad API → Tools: Request contains an invalid argument: a field in WHERE “must be present in SELECT clause”.
- 3.4 s · Tools: A retry below the model: the quoted field goes after SELECT, nothing else changes.
- 3.6 s · Tools → Ad API: The same query, sent once more.
- 5.5 s · Ad API → Tools: 6 rows. The rowCount comes from the API and ignores LIMIT.
- 5.7 s · Tools → Agent: 6 campaigns with cost and zero conversions.
- 6.2 s · Agent → Check: The same filter, paginated and counted outside the model.
- 7.9 s · Check → Agent: 6 of 6 match, names and spend included.
- 8.5 s · Agent → You: Six campaigns with spend and clicks. The count is quoted from rowCount, not counted by the model.

*A representative run, rebuilt from a replay. Names are masked and the timings are illustrative. The check lane is the replay harness I run before a change ships, not a step of every turn.*

## From a denim workshop to agents.

While I studied mechatronics, I ran a denim-washing workshop. After CNC shops and a university electric-vehicle team, I came to software through QA, where the job was finding where things break. Now I build an LLM agent, and I treat its answers the way I treated test results: checked against something I counted myself.

[The longer story →](https://cengizhandemiir.github.io/about/)

## Short notes, one bug each.

- 26 Nov 2026: [Python’s casefold and the Turkish İ](https://cengizhandemiir.github.io/notes/turkish-dotted-i/)
- 25 Nov 2026: [curl does not send Sec-Fetch headers](https://cengizhandemiir.github.io/notes/curl-sec-fetch/)
- 24 Nov 2026: [A Google refresh token refreshes only with the client that issued it](https://cengizhandemiir.github.io/notes/refresh-token-client/)
- 17 Nov 2026: [Elasticsearch ignored our gzip](https://cengizhandemiir.github.io/notes/elasticsearch-gzip/)
- 17 Nov 2026: [Türkçe karakterler ve ensure_ascii](https://cengizhandemiir.github.io/notes/ensure-ascii/) TR
- 17 Nov 2026: [`tool_choice: none` is not an answer](https://cengizhandemiir.github.io/notes/tool-choice-none/)

[All notes →](https://cengizhandemiir.github.io/notes/)
