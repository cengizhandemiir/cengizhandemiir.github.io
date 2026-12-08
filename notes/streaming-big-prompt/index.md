# Streaming does not help when the prompt is the bottleneck

Source: https://cengizhandemiir.github.io/notes/streaming-big-prompt/

Note · 21 May 2026

Our AI assistant could interpret a report dashboard on request. The dashboard’s data went into the prompt, about 412k tokens for the one I tested, and the answer appeared all at once after close to a minute. The ticket asked me to research streaming the answer, so the wait would feel shorter.

Before building an endpoint, I measured the stream itself: the time to the first chunk, and how far apart the chunks arrived.

## What I measured

| Prompt and setup | First chunk | Chunks |
|---|---|---|
| About 412k tokens, default thinking | 53 s | All within < 1 ms |
| About 412k tokens, thinking budget of 128 tokens | 33 s | All within < 1 ms |
| About 412k tokens, a faster model, no thinking | 23 s | 21, all within < 1 ms |
| 24 tokens, sent straight to the provider | 0.81 s | 11, 186 ms apart on average |

With the big prompt, nothing came for 23–53 s, and then the whole answer arrived in one burst. The 24-token control, a request to count from 1 to 100, streamed the way streaming should: a first chunk after 0.81 s, then a chunk every 186 ms on average, at most 400 ms apart.

## Where the time went

The control shows that the streaming itself worked. With 412k tokens in, the time went into processing the input before any output, and the last chunk arrived with the first. A streamed answer would have appeared no sooner than a whole one.

I ruled out three other explanations. A faster model burst the same way. A smaller thinking budget cut the wait by 20 s but did not change the pattern. And our own Flask server was not buffering the stream: with it bypassed, the pattern was the same.

## What we did instead

We did not build a streaming endpoint. It would have added code and changed nothing a user could see. Turning thinking down shortened the wait on its own. The real lever is the size of the prompt, and that is a separate question with its own trade-off between speed and the quality of the analysis.

The check I would run again before any streaming work: on a real prompt, log the time to the first chunk and the gaps between chunks, next to a tiny control prompt. If the chunks arrive together at the end, the time is going into reading the input, and only a smaller prompt will help.

[All notes](https://cengizhandemiir.github.io/notes/)
