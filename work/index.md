# Write-ups

Source: https://cengizhandemiir.github.io/work/

What I built at Heybooster, with the number I measured before and after each change.

Heybooster is a marketing-analytics product. It connects to a customer’s ad and analytics accounts, runs scheduled “insights” over them, and lets people ask an LLM agent about their own data. I work on the backend: the agent and its tools, the worker that fetches the data, and the crawler that collects competitors’ ads.

## 2026

9 write-ups

- Nov: [The agent proposes, the human applies](https://cengizhandemiir.github.io/work/propose-then-apply/)
- Nov: [Answers that survive a four-minute turn](https://cengizhandemiir.github.io/work/long-turns/)
- Nov: [Report search in 300 ms](https://cengizhandemiir.github.io/work/report-search/)
- Nov: [Testing a live-data chat, one fix per finding](https://cengizhandemiir.github.io/work/expert-test-round/)
- Nov: [Agent answers that match the account](https://cengizhandemiir.github.io/work/google-ads-ground-truth/)
- Nov: [Competitor video ads that play](https://cengizhandemiir.github.io/work/competitor-video/)
- Oct: [Which of a day’s errors were real](https://cengizhandemiir.github.io/work/real-errors/)
- Oct: [Meta reports, from minutes to seconds](https://cengizhandemiir.github.io/work/meta-reports/)
- Oct: [Choosing the model by measurement](https://cengizhandemiir.github.io/work/choosing-the-model/)

## Shorter pieces

### Empty answers on creative reports

**88% → 0%**

The agent’s tool-result trimmer drops tables until a result fits 12,000 characters. A creative row is about 765 characters, 540 of them a signed CDN link, so fifteen rows left no table at all, and almost nine in ten accounts got an empty result. The trimmer now always keeps the first table: two lines changed and one test. Then the model kept calling tools until the step limit and ended with no text, which is [a note of its own](https://cengizhandemiir.github.io/notes/tool-choice-none/).

November 2026 · LLM tool results

### Testing the agent’s memory

**3 tests → 178 scenarios**

Memory shipped with three backend tests. I wrote a 178-scenario plan in three layers: API, live model and UI. The 95 API tests on a local MongoDB gave 72 passes and 23 failures, which grouped into 12 findings. The worst was a lost update: two tabs saving memory erased each other’s notes. A version field, a 409 on a stale save and a unique-index upsert fixed it; of 8 parallel first saves, exactly one returns 200 and seven return 409. Live turns showed the model saying “noted” when memory was full or switched off, in 3 of 4 cases, so it is now told the memory state.

November 2026 · MongoDB, optimistic locking

### A status flag that said “run” when nothing had

**58.3% wrong**

A “package has run” flag was true whenever the newest report had any result item, failed ones included. On production data, 58.3% of what it marked as run had not one successful insight. Three screens relied on the old meaning, so I added a separate `lastRunStatus` field instead of changing it. I then audited every live insight definition read-only, running the real worker for each and backing every claim with a run or a query. The audit found about 1.8 problems per insight, handed over in batches, starting with the 3.6% that never returned results.

Autumn 2026 · MongoDB, audit

### Cold report queries

**9.2 s → 0.16 s**

A report-window query read every report of an account, about 15,000 documents, and took 9 s cold. To prove that a lower bound on `_id` was safe, I measured the lag between creation time and timestamp on 29,649 reports: at most 1,728 s. Cold seven-day queries went from 9.2 s to 0.16 s.

October 2026 · MongoDB

### Google Sheets in the agent

**3/5 → 5/5**

On report-style sheets the model failed on navigation, not arithmetic. A layout-outline mode took a five-question test from 3/5 to 5/5. Tabs load only when the chat reads them: a metadata read takes 39 ms, the whole sheet 172 ms.

November 2026 · Google Sheets API

## 2026, month by month

What I shipped each month, newest first; December 2025 to June 2026 has fewer numbers because my records from those months are thinner.

- **Dec 2026**: Ended campaigns left out of “active” answers in the live-API chat: 15 of 50 “enabled” Google Ads campaigns had ended The same for Meta ad sets marked “ACTIVE” but past their end time: 37 of 284
- **Nov 2026**: [A test round on the live-API chat with seven marketer personas](https://cengizhandemiir.github.io/work/expert-test-round/), then [its Google Ads answers against counts I made myself](https://cengizhandemiir.github.io/work/google-ads-ground-truth/): clean answers 3/15 → 6/15, failing queries 15% → about 8% [Report search for the AI assistant](https://cengizhandemiir.github.io/work/report-search/), by prefix match: 10.1–11.1 s → 298 ms in production [Long answers that reach the browser](https://cengizhandemiir.github.io/work/long-turns/): a ping every 15 s and a server-side save; a turn cut at 29.8 s was still saved [Negative keywords the AI assistant proposes and a card applies](https://cengizhandemiir.github.io/work/propose-then-apply/): 98 rows → 12 for the same 14 terms, a dry-run apply of 463 operations 50 s → 6.9 s [Google tokens refreshed with the OAuth client that issued them](https://cengizhandemiir.github.io/notes/refresh-token-client/): Search Console showed “not connected” for 56% of users, against 17% for other sources
- **Oct 2026**: [Meta report queries, synchronous first](https://cengizhandemiir.github.io/work/meta-reports/): the heaviest query 226 s → 29 s; the SDK had been reading results [25 rows at a time](https://cengizhandemiir.github.io/notes/meta-sdk-25-rows/) [The insight worker’s errors, sorted into real ones and noise](https://cengizhandemiir.github.io/work/real-errors/): account-wide auth failures cached, so 83% fewer rejected calls reached the API, and a guard that never fired [because `"[]"` is truthy](https://cengizhandemiir.github.io/notes/empty-list-is-truthy/) [Scheduled AI alerts moved to a reasoning model](https://cengizhandemiir.github.io/work/choosing-the-model/) after strict replays of real alerts: a threshold alert 0/5 → 5/5 [A read-only audit of every live insight definition](https://cengizhandemiir.github.io/ai/), run with parallel coding agents: about 1.8 problems per insight [18-digit Meta ad ids kept as text in merged tables](https://cengizhandemiir.github.io/notes/large-ids-in-javascript/), after JavaScript rounded them and the API answered “ad not found”: 45/45 and 17/17 values intact
- **Sep 2026**: A model migration for AI notifications, chosen by A/B replays of real payloads: p50 latency 82 s → 29 s, long-context recall 3/3 A crawler for competitors’ ads, first version: images 79 MB → 1.5 MB per page, and a crawl counts as complete only at 80% of the page’s own ad count A creative analysis API with AI tags, combinations and competitor gaps: the full grid of 482 rows instead of a 101-row trim, chips equal to their source 24/24 The product segmentation page: 159 → 622 of 622 products, then rebuilt on the report’s own tables, +163/−1,245 lines Three ways an email vanished in the messaging pipeline, one of them hidden behind a malformed log call
- **Aug 2026**: Per-campaign Meta requests that lost rows without an error: 7-day rows 6,367 → 22,668, rate-limit errors 17 → 0 Answer length for AI notifications set from real usage records: default answers 4,504 → 2,302 characters Long model calls cut by an idle network hop at about 250 s: TCP keepalive, and a 550 s timeout that covers 99.9% of batches Dashboard tables that kept disappearing, rewritten in 236 lines instead of 462 and proven byte-identical on 60/60 reports
- **Jul 2026**: Scheduled AI alerts that run less often when nothing changes: a one-day dry run avoided 212 model calls out of 285 candidates Columns picked from the question before the table is loaded: 15 → 7 columns, 39 s against about 82 s, the same figures Onboarding reports that no new connection had created for ten months, because of one missing `await`: tasks on connect 0 → 4 Real failure reasons stored for AI notifications: 19 had failed every morning for over 16 days without anyone noticing
- **Jun 2026**: 16 older Django endpoints moved to FastAPI, among them bookmarks, insight states, GA account lists and KPI edits Negative keywords and placements straight from an AI answer: a “Negate” button fills the list from the chat, and it returned the 4 YouTube placements the chat named Shopify’s GraphQL Admin API in the insight worker, running queries written by analysts
- **May 2026**: [Streaming measured before building it](https://cengizhandemiir.github.io/notes/streaming-big-prompt/): on a 412k-token prompt the first byte came after 23–53 s and every chunk at the end, so no streaming endpoint A “last week” range for every datasource: the last full Monday to Sunday Custom agents per account, set up from the admin panel
- **Apr 2026**: Agents pin the report snapshot their answer was based on, daily and weekly A test setup for the AI assistant: a plan, the docs and a script that copies reports into staging Premium features for invited users follow the account owner’s plan
- **Mar 2026**: A data limiter for the AI assistant, since report data could pass 1M input tokens: the data is now trimmed to fit Reports picked by the question: the question is embedded and matched against insight descriptions Custom agents: a second agent type with its own CRUD, permissions and base prompts
- **Feb 2026**: A fixed severity rule for smart alerts, which had rarely sent email: above 20% High, 5–20% Medium, below 5% Low, at temperature 0 A reliability pass on AI notifications and agents: one broken task no longer spoils a multi-task run, and a customer gets at most one email Multilingual email templates, and the activation-email resend moved to FastAPI
- **Jan 2026**: Onboarding endpoints batched and moved to FastAPI: the integrations check about 12 s → about 3.5 s Agents as a product feature: a list endpoint and agent notifications on a schedule One AI run across several reports, such as weekly, campaign and product, with the answers combined
- **Dec 2025**: AI agents: scheduled prompts that read a report and email the answer, starting with daily performance and a GA4-against-Google-Ads year-over-year agent Chart requests recognised by embedding similarity, so chart instructions stay out of other answers: +4 s on chart questions, 0 s on the rest Merchant Center rows per report about 3,000 → about 15,000 on a test account

## Before the agent

- **2025**: LLM-written notifications: the CRUD API, the prompt runner and the email sender.
- **2025**: Insight engine functions for k-means clustering and product scoring, BigQuery in the engine, and the back office’s authentication.
- **2024**: Criteo, RTB House and BigQuery integrations; moving endpoints to FastAPI; the onboarding API; exporting insight results to Google Sheets.
- **2023–24**: End-to-end suites in Selenium and Playwright for the app and the insight engine.
