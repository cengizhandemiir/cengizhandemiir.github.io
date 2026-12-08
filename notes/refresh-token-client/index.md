# A Google refresh token refreshes only with the client that issued it

Source: https://cengizhandemiir.github.io/notes/refresh-token-client/

Note · 24 November 2026

Heybooster customers connect Search Console through Google OAuth. The ticket said it showed as not connected for accounts that had connected it, and had for a long time.

## The number

Of the users holding a token for each Google source, this share had a stored status other than “connected”:

| Source | Status not connected |
|---|---|
| Search Console | 56% |
| GA4 | 17% |
| Merchant Center | 17% |
| BigQuery | 25% |

That gap was a hint, not proof. Two services write the flag, one false on a failed check and the other true again, so it flips back and forth.

## The cause

When a user connects Search Console, the tokens are issued with the Google OAuth client assigned to that user. Our integration check refreshed an expired token with our one static client ID and secret instead, and Google refuses a refresh from a client other than the one that issued the token. So an hour after connecting, when the first access token expired, the check answered “not connected”, stored it, and the page asked the customer to connect again.

The other Google sources already refreshed with the issuing client. This path had been carried over faithfully from the older service the code replaced.

## Reproducing it without reading the token

Tokens are encrypted at rest, so instead of decrypting one I watched the first 12 hex characters of the SHA-256 of the stored ciphertext. A changed hash means something refreshed the token and saved it.

| Step, on one internal account | Search Console | Stored token |
|---|---|---|
| Left untouched for 88 min, access token expired | — | unchanged |
| Our check, static client | not connected | unchanged: refresh failed |
| Refresh with the issuing client, a minute later | connected | changed |
| Our check again, cache bypassed | connected | unchanged |

The same refresh token failed with one client and worked with the other. Once the token was valid, the old check accepted it, so the client was the only problem.

One trap on the way: the check caches its result for 180 s, and two calls within three minutes returned the cached failure.

## The fix

Search Console now refreshes through the same path as the other Google sources, +5/−22 lines outside the tests. After the deploy, the same check on the same account changed the hash and came back connected in 785 ms.

This is OAuth 2.0 itself, not a Google quirk: section 6 of RFC 6749 tells the server to check that a refresh token was issued to the client that presents it. If a system has more than one OAuth client, store which one issued each token next to the token, and refresh with that one. A hard-coded client ID in refresh code breaks the day a second client exists.

[All notes](https://cengizhandemiir.github.io/notes/)
