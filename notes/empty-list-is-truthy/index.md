# The string `"[]"` is truthy

Source: https://cengizhandemiir.github.io/notes/empty-list-is-truthy/

Note · 15 October 2026

A scheduled runner starts each day’s report tasks. It was meant to skip accounts with no active data source, since every insight for them fails. The check came after the list of data sources had been encoded to JSON:

```
datasource = JSONEncoder().encode(datasource)
...
runner.in_progress_task(task_id=task_id)
...
if not datasource:
    ...
    return "Datasource Not Found"
```

## What the guard saw

This is Python 3.14 on my machine:

```
>>> datasource = []
>>> bool(datasource)
False
>>> encoded = json.JSONEncoder().encode(datasource)
>>> encoded, bool(encoded)
('[]', True)
>>> [json.dumps(x) for x in ([], {}, None, "", 0)]
['[]', '{}', 'null', '""', '0']
```

An empty list is falsy. Its JSON encoding is a two-character string, and a non-empty string is truthy. No value encodes to an empty string, so `if not encoded` can never be true, and the guard never fired.

## The number that gave it away

I found it while working out why our insight worker logged so many failures; [the rest of that clean-up](https://cengizhandemiir.github.io/work/real-errors/) is a longer story. On 1 October 2026, accounts without an active data source produced 5.3% of all the reports that day. All but 0.02% of their insight results failed, and the few that passed were the same table with a zero in every cell.

## Fixing the condition was not enough

The obvious patch, `if datasource == "[]"`, would have made things worse. The branch ends in `return` inside the loop over that minute’s tasks, so the first account without a data source would have ended the run and skipped every later task. It also sat after the task was marked in progress, and the runner never picks such a task up again; 21 were already stuck that way.

I ran three versions of the runner on two real tasks, one account with a data source and one without, reading production and recording every write instead of making it:

| Version | Task without a data source | Task with one |
|---|---|---|
| Before | Marked in progress, report created, sent | Report created, sent |
| Condition only | Marked in progress, then `return` | Never processed |
| Fix | Skipped, left untouched | Report created, sent |

## The fix

```
datasource = runner.get_datasource_for_user(client_id=client_id)
if not datasource:
    logger.info(f"Datasource Not Found -> {task_id}")
    continue
datasource = JSONEncoder().encode(datasource)
```

The check now runs on the list, before it is encoded and before the task is marked in progress, and it moves on with `continue`. A skipped task stays waiting and runs by itself once the account connects a data source.

Two habits I kept. Test emptiness on the value, never on its serialised form. And when a guard has never fired, read what it does when it fires before you fix its condition.

[All notes](https://cengizhandemiir.github.io/notes/)
