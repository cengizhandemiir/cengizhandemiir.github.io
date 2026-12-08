# CV

Source: https://cengizhandemiir.github.io/cv/

Software engineer in Istanbul. Python services, LLM agents and how to check their answers, and the ad-platform APIs underneath.

## Experience

- **2024–now**: Backend developer, Heybooster The LLM agent that answers questions from live ad accounts and its tools; the worker that runs scheduled insights over Google Ads, Meta and GA4; the competitor-ad crawler; integrations and the move of older endpoints to FastAPI. Remote.
- **2023–24**: QA engineer, Heybooster End-to-end suites in Selenium and Playwright for the app and the insight engine; bug reports on the engine’s results.
- **2023**: Junior Python backend developer, forward2me Flask services. Remote, February to June.
- **2022**: Intern at two CNC machining shops Milling and CNC.
- **2021–22**: Mechanical team member, BAU Century Electromobile Team A university electric-vehicle team.
- **2017–21**: Owner and operator of a denim-washing workshop While studying.

## Education

- **2017–22**: B.Eng. Mechatronics Engineering, Bahçeşehir University, Istanbul

## How I work

- Measure before changing, on real data and read-only. The [Meta work](https://cengizhandemiir.github.io/work/meta-reports/) started with a profiler, which ruled out rate limits at 0.04% of the allowance.
- Check answers against an independent count, not against the model’s own output. A “top 10 products” answer was checked against my own sum of 64,510 rows ([write-up](https://cengizhandemiir.github.io/work/google-ads-ground-truth/)).
- Replay real conversations before merging, not after deploying, and prove that a faster path returns the same tables.
- Keep the diff small, tests included. The fix for empty answers was two lines changed and one test.
- Keep contracts backward compatible: optional fields and a new status field instead of a changed meaning.
- Write down the trade-off, and correct my own mistakes in the open. When a merged pull request named the wrong cause, I edited it and the ticket with a visible correction.
- Park work when the numbers say no, as with a switch to newer models that the measurements did not support ([write-up](https://cengizhandemiir.github.io/work/choosing-the-model/)).

## Skills

- **Languages**: Python, SQL, GAQL, JavaScript, TypeScript, Vue. SQL on SQLite and BigQuery. JavaScript, TypeScript and Vue for reading code and small frontend changes.
- **Backend**: FastAPI, Celery, Flask, Django admin, Server-sent events, REST API design.
- **Data**: MongoDB, Elasticsearch, Redis. MongoDB aggregations, indexes and optimistic locking; Elasticsearch query cost, script fields and aliases.
- **Cloud**: AWS Lambda, SQS, ECS, CloudWatch Logs Insights, Azure Container Apps, Google BigQuery, Docker, GitHub Actions.
- **LLM systems**: Tool-using agents, Model Context Protocol, Structured output, `tool_choice` control, Step limits, Tool-result trimming, Evaluation against ground truth, Replay tests for prompt changes.
- **Ad APIs**: Google Ads API, Meta Marketing API, GA4 Data API, Google Sheets API, Merchant Center, Search Console.
- **Testing**: pytest, testcontainers, `mypy --strict`, ruff, import-linter, Playwright, Selenium.

[LinkedIn →](https://www.linkedin.com/in/cengizhandemir/) [GitHub](https://github.com/cengizhandemiir)
