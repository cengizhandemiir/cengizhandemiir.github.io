# Choosing the model by measurement

Source: https://cengizhandemiir.github.io/work/choosing-the-model/

After a provider migration, our scheduled AI alerts ran on a non-reasoning model and missed the rows they were written to find. Prompt tweaks reached 2/5. A reasoning model reached 5/5.

- **Shipped**: October 2026
- **Stack**: Python, LLM structured outputs, replay scoring
- **My part**: Replays, scoring, model choice, rollout

## Context

Heybooster customers can set up scheduled AI notifications: a prompt that runs over one of their reports and emails them when a condition is met. AI agents work the same way and email a written analysis. For notifications, only answers rated HIGH severity send an email, so a wrong answer either reaches a customer or silences an alert they asked for.

In October 2026 I moved every LLM call of this service to a new provider. The notifications then ran on its non-reasoning model.

## Measuring

I replayed real notifications read-only and scored each run strictly against the report data.

- **A threshold alert scored 0/5.** It drifted between brand and generic campaign scopes, counted values of 0.93–0.96 as below a 0.92 threshold, and wrote a title and severity that contradicted its own answer.
- **A “conversions up, cost not up” alert had 33 true rows**, and the model answered “none”. A column-selection step had also dropped the change-percentage columns in production; with them put back, the answer was still “none”. The same alert had scored 2/2 on the model we used before the migration.
- **A backtest of 106 historical runs** of one alert was right 97 times. Every run after a silent model switch was wrong.
- **In AI agents**, small KPI comparisons were fine, 12/12 on both models. Ranking and filtering over long tables scored 3/11, against 12/12 on the earlier model: it skipped the true ranks 3–6, made up ranks and drew claims the data did not support.

> The output schema put `title` before `answer`, so the model wrote the title and severity first, and its answer then contradicted them.

Before changing the model, I tried to fix the threshold alert with settings and prompt changes:

| Threshold alert, strict replay | Score |
|---|---|
| Old model, as in production | 0/5 |
| Temperature 0 | 0/5 |
| Full table instead of selected columns | 1/5 |
| Answer field first in the output schema | 1/5 |
| Temperature 0 and answer first | 2/5 |
| Plus “check every row literally” | 2/5 |
| Reasoning model | 5/5 |

The best tweak reached 2/5. The failure was general for prompts that filter or compare rows, not for prompts that list the biggest items, so I stopped tuning the old model.

## What I shipped

The new provider’s catalog had reasoning models with structured outputs. I deployed one and routed notifications, agents and the report chat to it through configuration. The deployment name comes from the environment, so changing the model is a configuration change, not a code change.

The new model accepts only the default temperature, so the runner stopped sending one. I also raised the run timeout from 170 s to 480 s. A higher reasoning effort gave no gain on these cases.

## Proving it

On the same replays, the threshold alert scored 5/5 and the 33-row alert found 31 of 33 rows with no false rows. The new model fixed 4 of 4 replayed agent failures.

The report chat had the same failure: the old model dropped rows and invented search terms in filters. On real chat prompts scored strictly, the new model was right on 8 of 9 against 2 of 9, with a median of 6.9 s per answer against 4.6 s. The change went live on 23 October.

**Figure 1. Strict replays, old model and new model** One dot per run, row or prompt. Filled: correct.

- Threshold alert, strict score per run Old0/5 New5/5
- “Conversions up, cost not up” alert, true rows found Old0/33 New31/33
- Agent ranking and filtering failures, replayed Old0/4 New4/4
- Report chat, real prompts Old2/9 New8/9

*Real notifications, agent tasks and chat prompts replayed read-only on production data, 22–23 October 2026. The new model reported no false rows on the 33-row alert.*

## What broke

The first correct answer broke the email. On the threshold alert, the new model rated severity LOW (the affected spend was 2.75%), and only HIGH sends an email. A correct answer would have silenced the alert the customer set up. I added one bullet on explicit alert conditions to the severity rubric. The alert went to HIGH in 5 of 5 runs, and the open-ended audits did not change.

## Where I held back

I did not make the email fire on any detected change. 177 of the 200 email-gated notifications are open-ended “is there any…” audits, and they detect a change about 80% of the time; emailing on that alone would flood inboxes.

Two risks stayed open and written down: prompts over 272,000 tokens, which carry 51% of chat input tokens, were not tested on the new model, and aggregation charts over 1,000-row tables could not be plotted on it.

## A switch I did not make

The same week, I benchmarked two newer models for our tool-using chat agent, which runs on a different model, on 3 questions with one run each. The better of the two was 0–5 s faster in total, with close quality.

Both newer models sent the whole final answer in one burst at the end of the request, in all 9 final requests. The current model starts streaming about a second in. On the first question, text appeared after 3.6 s on the current model, and after 7–8 s and 13 s on the newer ones. Tool calls took at most 1.2 s per turn; the final-answer request, 5–12 s, set the pace. So the newer models felt slower even when the total time was equal or lower.

Lowering the reasoning effort barely changed latency. With no clear win until the burst is fixed, I parked the switch.

[All write-ups](https://cengizhandemiir.github.io/work/)
