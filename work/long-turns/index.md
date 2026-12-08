# Answers that survive a four-minute turn

Source: https://cengizhandemiir.github.io/work/long-turns/

A customer’s answer finished on our server after 269 seconds and never reached the browser. The stream had been silent for too long, and only the browser could save the turn.

- **Shipped**: November 2026
- **Stack**: Python, FastAPI, SSE, MongoDB
- **My part**: Diagnosis, fix, replays, recovery

## Context

Part of our AI assistant answers questions by querying a customer’s ad account live. It streams to the browser over server-sent events (SSE): text as the model writes it, an event for each tool call and result, then `done` with the full response. After `done`, the browser saved the conversation.

Some turns are long. The model calls tools, reads what comes back, calls more, and then writes a table. A turn can take minutes.

## How I found it

In November a customer’s turn ran for 269 s. The server logged it as complete, with no error and an answer of about 15,700 characters. The browser never received a single event and showed its thinking state for more than 26 minutes. In the database, the conversation ended at the previous turn.

Four things lined up:

- The stream sent no bytes until the first tool call. Text the model wrote before that was buffered, and its thinking was never streamed.
- There was no heartbeat. Something between the customer and us dropped the idle connection without closing it. It was not on our side: our nginx allowed 450 s.
- The browser did not notice. Its read loop had no timeout.
- Only the browser saved the conversation, and only after `done`. No `done`, no save.

> The usage log records every model call with its response and conversation id. That is where the lost answer was still sitting.

The answer itself was not gone. I found it in the usage log and wrote the lost turn back into the customer’s conversation.

Then I checked how exposed we were. Of all turns in the previous 7 days, this was the only answer a customer lost. But 6% had run over 120 s and 2% over 240 s, so it was likely to happen again.

## What I built

- **A ping.** When 15 s pass without an event, the stream sends `: ping`. In SSE a line that starts with a colon is a comment: it puts bytes on the wire, and clients skip it. The frontend needed no change.
- **A server-side save.** When a turn belongs to an existing conversation, the server writes the finished turn before it sends `done`. The browser’s own save after `done` writes the same content, so the two writers agree and the save is idempotent.

The ping is a timeout on the event queue:

```
async def frames():
    while True:
        try:
            name, data = await asyncio.wait_for(events.get(), _PING_SECONDS)
        except TimeoutError:
            yield ": ping\n\n"
            continue
        yield f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"
        if name in ("done", "error"):
            return
```

## Proving it

I replayed the customer’s exact message against the fixed branch, running locally on production data, on test copies of the conversation that I deleted afterwards. I read the stream with a client that timestamps every frame.

- **Client stays connected.** The turn took 216.8 s. The first event arrived at 54.7 s, the same kind of opening silence that had killed the original connection, and three pings filled it.
- **Connection cut mid-turn.** I dropped the connection at 29.8 s. The server kept working, and 242 s later the turn was in the database.
- **A new chat.** No server-side create, and 0 duplicate turns.

**Figure 1. The replayed turn, frame by frame** Seconds since the request. new : ping comments events the stream already sent. Before the fix, the first byte would have come with the first tool call at 54.7 s.

- : ping17.7 s
- : ping32.7 s
- : ping47.7 s
- tool calls54.7 s
- : ping107.8 s
- done216.8 s

*Local replay of the lost message on production data, 19 November 2026. Tool calls and results ran from 54.7 to 92.8 s. After the ping at 107.8 s the model streamed text until `done`, so no further ping was needed.*

| Replay | Before the fix | After |
|---|---|---|
| 54.7 s with no event at the start of a turn | 0 bytes | 3 pings |
| Connection cut at 29.8 s | Turn lost | Turn saved — in the database 242 s later |
| First turn of a new chat | Saved by the browser | Saved by the browser — 0 duplicate turns |

## Where I held back

The first turn of a new chat is still saved only by the browser. A server-side create would duplicate the browser’s own save, which has no conversation id yet. Sending the new id in `done` would change the contract with the frontend, so I left it out of this fix.

> An SSE comment produces no event in the client, so a timer that counts events would fire in the middle of a healthy, pinging stream.

A teammate added the other half on the frontend: a stall timeout of about 60 s. It counts bytes, not events, because a ping produces no event.

The change went to production the same day. At that point the evidence was the replays: I had not seen a ping or a server-side save on a live production turn.

[All write-ups](https://cengizhandemiir.github.io/work/)
