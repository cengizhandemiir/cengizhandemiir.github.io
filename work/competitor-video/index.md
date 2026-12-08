# Competitor video ads that play

Source: https://cengizhandemiir.github.io/work/competitor-video/

Measuring the video links first made the feature about ten lines. Three weeks later a CDN header stopped the videos in the browser, and a stalled nightly crawl let other links expire.

- **Shipped**: November 2026
- **Stack**: Python, MongoDB, Meta Ad Library, Chrome
- **My part**: Measurement, crawler and API, testing

## Context

Heybooster shows marketers their competitors’ ads. A nightly crawler reads each tracked competitor page from the Meta Ad Library, an AI step tags the ads, and the app shows them as creative cards. Cards had a preview image only. The ask was to play the video ads.

## Measuring first

The alternative to linking was a copy of every video in our own storage, roughly 60 GB. Before building anything, I checked what the Ad Library links actually are:

- The crawler already received HD and SD video links and kept only the preview image.
- The links are direct MP4 files. They answer range requests with `206` and send `Access-Control-Allow-Origin: *`.
- Each link carries an expiry 4.3–4.5 days ahead. Every tracked page was crawled within 0.4 days, and the cards show only active ads or ones stopped in the last 24 hours, so a card never needs an old link.
- A link fetched on the crawler machine played on my laptop, so the links are not bound to the IP that fetched them.
- In a real `<video>` on our app’s origin, a 720p video started in 0.6 s, seeking to 60 s worked and the audio decoded.

> Embedding the Ad Library page instead was not possible: it answers with `X-Frame-Options: DENY`.

So there was nothing to copy. The links could go straight to the browser.

## What I built

The crawler stores one video link per ad, HD when there is one and SD otherwise, and the API adds it to the creative analysis response the cards already load. That is about ten lines across the two repositories, with no migration: the nightly crawl fills in the link for every active ad.

On real competitor data, 130 of 130 videos played, with a median of 205 ms to the first frame and 0 errors.

A teammate built the player on the frontend. I tested it on real data: all 142 play buttons appeared across 32 pages, a vertical 720×1280 video played with sound, and Escape, the backdrop and the close button each closed the player and returned focus to the play button. I found no bug.

## What broke: a header curl cannot see

Three weeks later, videos stopped opening. More and more Ad Library links carried a new query parameter: about 1–10% until 24 November, 48% the next day and 53% the day after. At that point a third of active competitor videos were affected.

For those links, the CDN’s regional host answered with a `302` that carried `Cross-Origin-Resource-Policy: same-origin`. Chrome blocked it (`ERR_BLOCKED_BY_RESPONSE.NotSameOrigin`), and the `<video>` element reported error code 4, which reads like a format problem.

> The mechanism is in a separate note: [curl does not send Sec-Fetch headers](https://cengizhandemiir.github.io/notes/curl-sec-fetch/).

The same link fetched with curl returned `206`. curl sends no `Sec-Fetch` headers and does not enforce the policy, so a curl test could not catch this.

The redirect only swapped the host; path and query stayed the same. The target host answers `Cross-Origin-Resource-Policy: cross-origin` and `Access-Control-Allow-Origin: *`. So the fix is one line in the API: serve each stored link from that host directly. It applied to every stored link on deploy, with no re-crawl and no frontend change.

**Figure 1. Competitor videos that played in Chrome** One dot per video link, filled when it played. Before: the stored link. After: the same link on the rewritten host.

- Links with the new parameter Before0/56 After56/56
- Links without it Before28/28 After28/28

*Real Chrome on our production app, production API, GET requests only, 26 November 2026. After the deploy, 693 of 693 valid video links were served from the working host.*

## What broke next: a crawl that never finished

Some cards had stopped looking like videos at all. The frontend hides a video link once its expiry has passed, and those pages had not been crawled for days. The nightly crawl had not finished in two weeks.

It walked the pages alphabetically under a 3-hour timeout. Then a very large page was added, which alone took 68 minutes. On the last night before the fix the job reached 37% of the pages before it was killed, and 59% were more than two days stale. The AI tagging runs only after the crawl, so it had stopped as well, and untagged ads were piling up.

| Nightly crawl | Before | After |
|---|---|---|
| Order | By page name | Oldest crawl first |
| Time limit | 3 h timeout, killed mid-list | 2 h budget — a page whose last run will not fit in the time left is skipped |
| Pages covered | 37% on the last night | All within 3 nights — simulation on production run times |

Before opening the pull request I ran the real nightly job against a local database and the live Ad Library, with storage and the AI tagger stubbed: a stale page was crawled before a fresh one, a fake page with a 9,000 s last run was skipped, and the tagging step ran after the crawl.

## Where I held back

- **No storage copy**, on the measurements above.
- **No `crossorigin="anonymous"`** on the player. It turns the request into a CORS request, and the `302` carries no `Access-Control-Allow-Origin`, so it would have broken the links that still worked.
- **Two fixes, kept apart.** The host rewrite and the crawl order were separate problems, so they went out as separate changes.
- **Checked the neighbors.** Our customers’ own ad previews come from a different CDN that does not send the header. In a random sample of 54 video ads, 53 had a file link, and all 53 played.

## What I would do differently

In October, after shipping a “crawl now” button in our admin panel, I noted that its queue had no ordering, so one large page delayed the pages behind it. I wrote it down as a note. A month later the nightly job stalled behind the same kind of ordering. When I find an ordering problem like that in one job, I now check every job that walks the same list of pages.

[All write-ups](https://cengizhandemiir.github.io/work/)
