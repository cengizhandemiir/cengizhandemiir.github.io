# curl does not send Sec-Fetch headers

Source: https://cengizhandemiir.github.io/notes/curl-sec-fetch/

Note · 25 November 2026

Competitor video ads in our app stopped opening. The `<video>` element reported error code 4, `MEDIA_ERR_SRC_NOT_SUPPORTED`, which reads like a broken file. The same link fetched with curl returned `206 Partial Content`. The file was fine.

## What the browser did

Chrome’s network log had the real error, on the first hop: `net::ERR_BLOCKED_BY_RESPONSE.NotSameOrigin`. The stored link pointed at the CDN’s regional host, which answered with a `302` carrying this header:

```
Cross-Origin-Resource-Policy: same-origin
```

A `<video src>` without a `crossorigin` attribute makes a no-cors request. Our page and the CDN are different origins, so every response is cross-origin. On a no-cors request the browser checks each response’s `Cross-Origin-Resource-Policy`, and `same-origin` allows only pages on the CDN’s own origin. The browser turns that response into a network error. The redirect is never followed, no bytes reach the player, and the element only learns that its source failed.

The browser also describes the request to the server with fetch metadata headers. A `<video>` on our page loading a file from the CDN sends:

```
Sec-Fetch-Site: cross-site
Sec-Fetch-Mode: no-cors
Sec-Fetch-Dest: video
```

## Why curl could not see it

- The policy is enforced by the browser, not the server. To curl, `Cross-Origin-Resource-Policy` is one more header line, and it carries on.
- curl sends none of the `Sec-Fetch-*` headers, so its request does not describe itself the way the browser’s does. A curl test is a test of a different request.

A `206` from curl proved the bytes were reachable. It said nothing about whether a page on another origin may use them. The test that found the problem was a real `<video>` element on our own origin, in Chrome.

## Why `crossorigin="anonymous"` does not help

The attribute turns the load into a CORS request. Then every response in the chain, the `302` included, must carry `Access-Control-Allow-Origin`. The `302` carried none, so the attribute would have broken the links that still worked.

## What worked

The redirect only swapped the host; path and query stayed the same. The target host answers with:

```
Cross-Origin-Resource-Policy: cross-origin
Access-Control-Allow-Origin: *
```

So the API now serves each stored link from that host directly. In real Chrome, links with the new query parameter went from 0/56 to 56/56 playing, and links without it played 28/28 before and after. The share of links with that parameter had been about 1–10% until 24 November, then 48% on the 25th and 53% the day after.

The whole story, including a nightly crawl that had stopped finishing, is in [Competitor video ads that play](https://cengizhandemiir.github.io/work/competitor-video/).

[All notes](https://cengizhandemiir.github.io/notes/)
