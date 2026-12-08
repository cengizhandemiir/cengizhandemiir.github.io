# Python’s casefold and the Turkish İ

Source: https://cengizhandemiir.github.io/notes/turkish-dotted-i/

Note · 26 November 2026

Our AI assistant can filter a report table by column rules before it reads the rows. One rule is `not_contains`: drop every row whose text contains a term. Both sides were compared after `str.casefold()`, so case should not have mattered.

In a read-only test of these filters on live accounts, a brand term written with a capital İ removed 0 rows. The same term typed in plain lowercase removed 106.

## What casefold does with İ

This is Python 3.14 on my machine:

```
>>> "İ".casefold()
'i̇'
>>> len("İ"), len("İ".casefold())
(1, 2)
>>> [unicodedata.name(c) for c in "İ"]
['LATIN CAPITAL LETTER I WITH DOT ABOVE']
>>> [unicodedata.name(c) for c in "İ".casefold()]
['LATIN SMALL LETTER I', 'COMBINING DOT ABOVE']
>>> "İ".lower() == "İ".casefold()
True
```

The capital dotted İ (U+0130) does not fold to the plain `i` a Turkish reader expects. It folds to two code points: `i` followed by U+0307, a combining dot. `lower()` gives the same result.

In the table, the brand appeared in lowercase with a plain `i`, never as `i` plus U+0307. The folded term matched no row, and a “does not contain” rule that matches nothing removes nothing. It fails the other way round too:

```
>>> "istanbul" in "İstanbul otel".casefold()
False
```

The dotless ı has the mirror problem. The capital I folds to the dotted `i`, and ı stays ı:

```
>>> "I".casefold(), "ı".casefold()
('i', 'ı')
>>> "kapı" == "KAPI".casefold()
False
```

Setting the process locale to `tr_TR.UTF-8` changed none of these results. Python’s case mapping does not read the locale.

## The fix

Fold both sides the same way before comparing: casefold, drop the combining dot, and map ı to i.

```
def _fold(text: Any) -> str:
    return str(text).casefold().replace("\u0307", "").replace("\u0131", "i")
```

```
>>> _fold("İstanbul") in _fold("istanbul otel")
True
>>> _fold("KAPI") == _fold("kapı")
True
```

The trade-off is that ı and i become one letter inside this filter, so `_fold("ılık") == _fold("ilik")` is also `True`. Two Turkish words that differ only in that letter can no longer be told apart by a `not_contains` rule.

[All notes](https://cengizhandemiir.github.io/notes/)
