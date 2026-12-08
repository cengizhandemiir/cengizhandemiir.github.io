# Testing a live-data chat, one fix per finding

Source: https://cengizhandemiir.github.io/work/expert-test-round/

I tested an AI assistant that answers from live ad and analytics APIs the way customers ask it. Money came back 100× too high, and a “last 7 days” had eight. Each finding got its own fix, measured on the same questions.

- **Shipped**: November 2026
- **Stack**: Python, FastAPI, Meta, Google Ads and GA4 APIs, LLM grading
- **My part**: Scenarios, grading, the fixes, live checks

## Context

Heybooster’s AI assistant can answer questions about one connected account by calling that platform’s API live: Meta, Google Ads, GA4 or a mobile-attribution API. The model picks a tool, our server calls the API, and the rows go back to the model. A teammate built this service and its Meta integration from May 2026. I joined it in October and added the other three sources.

A wrong answer here looks exactly like a right one. In early November I tested the chat to find those answers before customers did.

## How I tested it

Everything ran read-only, with database writes blocked.

- **Scenario runs on the newest source**, on 5 November: 144 turns in two runs. Each turn was checked automatically for a leaked token, raw field names and the wrong language. I read the flagged answers by hand and compared their numbers with the tool results.
- **A bug hunt** on 6 November, on the code running in production: one agent per data source, about 110 turns and 250 tool calls.
- **A persona eval** the same day: seven marketer personas drawn from real customer questions, and 55 scenarios written for them. A stronger model graded each answer against the tool results on five criteria: numbers; metric, scope and dates; required warnings; honest limits; does the job.

15 of 55 scenarios passed every criterion, and warnings were the weakest at 28/55. I gave each kind of bug its own ticket and pull request, with a before and after on the same questions. All six were merged on one tree, where 195 tests passed, and went live on 10 November.

## Wrong units, quiet inputs

Meta returns budgets and account money fields in minor units, and we passed them on raw: a daily budget was answered 100× too high. Three Google Ads fields are in micros but lack the `Micros` suffix our conversion looked for, so they were shown 1,000,000× too high. I checked the fix against figures that never pass through it: converted amount spent over lifetime spend from the insights endpoint came to 0.999–1.002, where the raw values give about 0.01.

Inputs failed quietly too. Two tools sent a `time_increment` value Meta rejects, so they always failed; `"spend,cpc"` was split into characters; and an invalid sort was dropped, so a “top 10” came back in default order.

The payload was mostly noise: each Meta insight row carried 88–90 action types, 77–91% of its size. The tool now keeps 13 core types and lists the rest by name, so the model can ask for them.

## Eight-day weeks

Meta’s “last N days” ran from N days ago through today: “last 7 days” was 8 days, the unfinished current day included. The other sources and Meta’s own Ads Manager use the N full days that end yesterday. In the persona eval this failed the date checks of 14 Meta scenarios, and one answer divided an 8-day total by 7.

“Today” also came from a server clock in UTC, which is still yesterday in Turkey until 03:00. Presets now end yesterday, and each chat takes its time zone from the ad account, then the browser, then a default. The cached lookup adds 0.4–1.8 s to the first chat.

## The mobile-attribution source

The runs on the mobile-attribution source found three wrong figures. I confirmed each against the raw API before changing anything.

- **ROAS by platform.** The platform filter the tool suggested narrowed installs and revenue to iOS but left cost at the all-platform total, so iOS ROAS read 74× instead of 159×. A report grouped by OS confirmed the right cost.
- **LTV.** The model divided all revenue in a range by installs, including revenue from users who installed earlier, so LTV was about 87% too high. It now uses cohort revenue on a range old enough to have matured.
- **“Last 14 days”** was often queried as 13. A prompt rule left it wrong in 5 of 16 turns. Stating the computed ranges in the system prompt brought it to 0 of 20.

## Answers that never arrived

Some questions got no answer, and the user was told something untrue about why.

- **Thinking that used up the answer.** With thinking at high effort, one call spent all 16,000 output tokens on thinking, and the code returned the empty result as the answer, with no alert. A cut-off call is now repeated once at low effort. On the same question the retry used 999 tokens and gave a full answer.
- **Results too big to read.** An “ad sets by age” question pulled a 7.5 MB tool result. The prompt was rejected at 3,448,101 tokens, and the user read “temporarily unavailable”, which no retry fixes. Results over 150,000 characters now have their largest list cut to fit, marked as truncated with a note. The same question went out as 140 KB and was answered in 112 s.
- **Sorted reports.** On a large account, sorted ad-set reports failed at about 12 s with a Meta error marked as not transient; unsorted, the same query took 28 s. The model called it a temporary outage and repeated the call. Without a limit every row is fetched anyway, so the server now sorts locally.
- **Queries Meta will not run synchronously.** Some failed even unsorted. When a synchronous call fails with Meta’s code 1 or 2, the query now runs as an async report job, polled every 3 s for up to 3 minutes. An ad-level query that had failed returned 1,053 rows in 79 s.

The trade-off is time: a heavy query now takes 1–2 minutes instead of failing, inside the 420 s web timeout.

## Prompt rules, graded

What was left was the model. It re-ranked and summed rows itself, skipped warnings, and offered e-mails and menus that do not exist. I added rules for every chat, such as “rankings and totals come from tool results” and “promise no e-mails or alerts”, and rules per source.

To isolate the prompt, the before tree already had the four code fixes. On 15 persona cases, cases passing every check went from 3 to 6, and failed checks from 25 to 10. On production code the same cases had 32.

Not all of it held. The model still sometimes reorders a ranking the tool returned sorted. Challenged on a correct claim, it apologised in 2 of 4 runs; a rule against that did nothing, so I dropped it. The grader erred too: it read its own “[… cut …]” marker as a truncated list, and re-running those tool calls showed nothing truncated.

## The reply language

After a “reply in the user’s language” directive, nearly half of the English questions in production got Turkish answers. A directive that named no language did worse. 8 of 10 English test turns came back wrong: 4 in Turkish, 3 in Spanish, 1 in Russian.

Now the server counts Turkish and English words and names the language for the model. Turkish wins at half the English count or more, because Turkish messages are full of English marketing terms, and capitalised words after the first are skipped as likely campaign names. On 47 messages written to break the first version, wrong decisions went from 17 to 2. The pull request says plainly that I did not find the root cause: a model change overlaps the day the directive went in.

**Figure 1. The same questions, before and after** One dot per case, turn or message. Filled: right.

- Persona cases passing every check Before3/15 After6/15
- “Last 14 days” queried right, mobile-attribution source Rule11/16 Ranges20/20
- Hard messages, reply language decided right First30/47 Final45/47

*Read-only runs on production data, November 2026. Persona cases: the before tree already had the four code fixes, so the gap is the prompt rules alone. “Last 14 days”: a prompt rule, then the computed ranges stated in the system prompt; 2 of the 11 right turns got there only after the model corrected its own query. Language: the first and the final version of the detector, with no model involved.*

## What I got wrong

One rule from this round was wrong. To stop a Google Ads error alert, I told the model to select `campaign.status` whenever it filters on it. A week later it turned out to split product rankings by campaign. The next round, [Agent answers that match the account](https://cengizhandemiir.github.io/work/google-ads-ground-truth/), found that with counts I made myself.

That is also this grader’s limit. It compared each answer with the tool results it was given, so it caught a wrong sum, but not a valid query that answered a different question. The eval harness also stayed outside the repo; the next round used a replay harness against independent ground truth instead.

[All write-ups](https://cengizhandemiir.github.io/work/)
