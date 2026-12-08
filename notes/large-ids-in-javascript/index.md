# 18-digit ids do not survive JavaScript

Source: https://cengizhandemiir.github.io/notes/large-ids-in-javascript/

Note · 27 October 2026

Meta ad ids are 18 digits long now, for example `120202435595790598`, a made-up one. The Graph API sends them as strings. Our insight worker ran `pd.to_numeric` over the text columns of its tables, so the ids became int64 and were stored in reports as JSON numbers.

Python kept them exact. The browser did not. A report card that should play an ad’s video asked our API for Meta’s preview of that ad and got `ad_not_found`, because the id it sent ended in `…600`, not `…598`.

## The arithmetic

A JavaScript number is a 64-bit float. Every integer up to 253 − 1 is exact; above that the gaps between representable numbers grow, and near 1.2 × 1017 they are 16 apart. Node 20 on my machine:

```
> Number.MAX_SAFE_INTEGER
9007199254740991
> 2 ** 53 === 2 ** 53 + 1
true
> JSON.parse('{"id": 120202435595790598}')
{ id: 120202435595790600 }
> BigInt(JSON.parse('120202435595790598'))
120202435595790592n
> 120202435595790598 === 120202435595790600
true
> Number.isSafeInteger(120202435595790598)
false
```

The id is about 13 times `Number.MAX_SAFE_INTEGER`. `JSON.parse` stores the nearest float, …592, and prints the shortest decimal that maps back to it, …600. There is no error and no warning, only a valid-looking id for an ad that does not exist.

## Where the ids became numbers

It happened twice. In August, the worker’s table stage got a guard with two halves. A text column is not converted if any value would exceed the limit, and an integer column that arrives already numeric from an earlier step is turned back into exact strings. Without the second half, a live run still returned all 71 ids as bare integers; with it, 71 of 71 were strings.

In October, the rounding came back on cards fed by a merge of several queries with no table stage after it, because the merge ran its own `pd.to_numeric`. In the report I checked, two of those tables held 45 and 17 ids as integers. I copied the guard into the merge, +5/−1 lines. After the deploy, 45 of 45 and 17 of 17 were strings, and the video cards played.

## The rule

```
converted = pd.to_numeric(data[col])
if converted.abs().max() > JS_MAX_SAFE_INTEGER:
    continue
data[col] = converted
```

```
for col in data.select_dtypes(include='integer').columns:
    if data[col].abs().max() > configs.JS_MAX_SAFE_INTEGER:
        data[col] = data[col].astype(str)
```

Above 253 − 1, a column stays text. Metrics and shorter ids convert as before. The side effect is that any number above the limit now reaches the report as a string, and those values were already wrong in the browser.

An id is a label made of digits, not a number. A 64-bit id that JavaScript will read should travel as a string, and a numeric conversion over whole tables needs the limit check everywhere it runs.

[All notes](https://cengizhandemiir.github.io/notes/)
