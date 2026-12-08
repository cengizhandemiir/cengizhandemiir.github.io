# `tool_choice: none` is not an answer

Source: https://cengizhandemiir.github.io/notes/tool-choice-none/

Note · 17 November 2026

Our AI assistant answers in a loop: the model calls a tool, reads the result, calls another, and stops when it has an answer. The loop has a step limit, 8 in production. When a turn hit the limit, the loop ended with an error and no text, and the user saw “Stopped after 8 tool steps”.

One of the first customers on the new assistant got two empty answers that way. The main cause was a separate bug that dropped every table from a tool result, so the model kept retrying. But a turn that runs out of steps should still end with an answer.

## The obvious fix produced nothing

On the last step, tell the API that no tool may be called: `tool_choice` set to `none`. I replayed a real chat locally against production data with only that change. The model ran 8 steps and 11 tool calls, then ended its turn with 0 characters of text.

Forbidding tools took one option away. It did not ask for an answer.

## One sentence more

The fix also appends a text block to the last message, after the tool results:

```
if steps >= max_steps:
    stream_kwargs["tool_choice"] = {"type": "none"}
    messages[-1]["content"].append(
        {"type": "text", "text": "No tool calls left. Answer now from the results above."}
    )
```

On the same replay, after 8 steps, the model wrote a 1,339-character answer.

The old error branch stayed, for the case where the API returns a tool call anyway. The production change was 7 lines added and 1 removed, plus one test that fails without it.

## Does it make things up?

An instruction to answer now could just as well produce invented numbers. So I lowered the limit to 2 steps and replayed three real chats. All three ended with text, of 1,330, 1,086 and 1,647 characters. With that little room, the model said plainly that it could not open the tables, and it did not invent figures.

Two more cases behaved the same way. An alert run with a structured output schema and a question I wrote, at 2 steps, still returned JSON that validated against the schema. A chat at a 1-step limit answered with an 883-character text suggestion.

## What production can show

The step limit in production is fixed at 8, and saved turns do not record how many steps they took, so I could not force this path live. It runs only when a real chat needs more than 8 steps. The evidence is the replays.

[All notes](https://cengizhandemiir.github.io/notes/)
