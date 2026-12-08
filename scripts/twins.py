"""Regenerate the Markdown copies, llms.txt, feed.xml and sitemap.xml from the HTML pages.

Run from the repository root after editing a page: python3 scripts/twins.py
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from email.utils import format_datetime
from html import escape
from html.parser import HTMLParser
from pathlib import Path

SITE = "https://cengizhandemiir.github.io"
ROOT = Path(__file__).resolve().parent.parent
VOID = {"meta", "link", "img", "br", "hr", "input", "source"}
SKIP = ("_drafts", "scripts", "node_modules")


class Node:
    def __init__(self, tag: str, attrs: dict[str, str], parent: Node | None) -> None:
        self.tag = tag
        self.attrs = attrs
        self.parent = parent
        self.children: list[Node | str] = []

    @property
    def classes(self) -> set[str]:
        return set(self.attrs.get("class", "").split())

    def find_all(self, pred) -> list[Node]:
        out = []
        for c in self.children:
            if isinstance(c, Node):
                if pred(c):
                    out.append(c)
                out.extend(c.find_all(pred))
        return out

    def find(self, pred) -> Node | None:
        found = self.find_all(pred)
        return found[0] if found else None


class Tree(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.root = Node("root", {}, None)
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, {k: v or "" for k, v in attrs}, self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.children.append(data)


def parse(path: Path) -> Node:
    t = Tree()
    t.feed(path.read_text(encoding="utf-8"))
    return t.root


def url(href: str) -> str:
    return SITE + href if href.startswith("/") else href


def squash(s: str) -> str:
    return re.sub(r"[ \t\r\n]+", " ", s).strip()


def text(n: Node | str) -> str:
    if isinstance(n, str):
        return n
    if n.tag == "details":
        return ""
    sep = " " if n.tag in {"div", "small", "dt", "dd", "li", "p"} else ""
    return sep + "".join(text(c) for c in n.children) + sep


def inline(n: Node | str) -> str:
    if isinstance(n, str):
        return n
    inner = "".join(inline(c) for c in n.children)
    if n.tag == "a":
        return f"[{squash(inner)}]({url(n.attrs.get('href', ''))})"
    if n.tag == "code":
        return f"`{text(n)}`"
    if n.tag in {"strong", "b"}:
        return f"**{inner.strip()}**"
    if n.tag in {"em"}:
        return f"*{inner.strip()}*"
    if n.tag == "small":
        return " " + inner
    if n.tag == "span" and "d" in n.classes:
        return " — " + inner
    if n.tag == "br":
        return "\n"
    if n.tag == "ul" and "pills" in n.classes:
        return ", ".join(squash(inline(c)) for c in n.children if isinstance(c, Node)) + "."
    return inner


def md_table(table: Node) -> str:
    rows = []
    for tr in table.find_all(lambda x: x.tag == "tr"):
        cells = [squash(inline(c)).replace("|", "\\|") for c in tr.children if isinstance(c, Node) and c.tag in {"td", "th"}]
        rows.append(cells)
    if not rows:
        return ""
    out = ["| " + " | ".join(rows[0]) + " |", "|" + "---|" * len(rows[0])]
    out += ["| " + " | ".join(r) + " |" for r in rows[1:]]
    return "\n".join(out)


def md_figure(fig: Node) -> str:
    out = []
    head = fig.find(lambda x: "fig-head" in x.classes)
    if head:
        n = fig.find(lambda x: "fig-n" in x.classes)
        title = fig.find(lambda x: "fig-title" in x.classes)
        sub = fig.find(lambda x: "fig-sub" in x.classes)
        line = f"**{squash(text(n)) + '. ' if n else ''}{squash(text(title)) if title else ''}**"
        out.append(line + (f" {squash(text(sub))}" if sub else ""))
    rows = fig.find_all(lambda x: x.classes & {"dp-row", "u-row", "wf-row"})
    if rows:
        out.append("\n".join(f"- {squash(text(r))}" for r in rows))
    for t in fig.find_all(lambda x: x.tag == "table"):
        out.append(md_table(t))
    foot = fig.find(lambda x: "fig-foot" in x.classes)
    if foot:
        out.append(f"*{squash(inline(foot))}*")
    return "\n\n".join(out)


def md_trace(fig: Node) -> str:
    get = lambda n, c: squash(inline(n.find(lambda x: c in x.classes) or ""))
    steps = fig.find(lambda x: "trace-steps" in x.classes)
    out = ["**" + get(fig, "trace-q") + "**"]
    out.append("\n".join(f"- {get(li, 't')} · {get(li, 'who')}: {get(li, 'what')}" for li in steps.children if isinstance(li, Node)))
    out.append(f"*{get(fig, 'trace-foot')}*")
    return "\n\n".join(out)


def blocks(n: Node) -> list[str]:
    out: list[str] = []
    for c in n.children:
        if isinstance(c, str):
            if c.strip():
                out.append(squash(c))
            continue
        cls = c.classes
        if c.tag in {"img", "script", "button"} or cls & {"ws-mode", "band-label", "kicker"}:
            continue
        elif c.tag in {"h1", "h2", "h3"}:
            out.append("#" * int(c.tag[1]) + " " + squash(inline(c)))
        elif c.tag == "p" and "actions" in cls:
            out.append(" · ".join(squash(inline(a)) for a in c.children if isinstance(a, Node)))
        elif c.tag == "p":
            out.append(squash(inline(c)))
        elif c.tag == "aside":
            out.append("> " + squash(inline(c)))
        elif c.tag == "pre":
            out.append("```\n" + text(c).strip("\n") + "\n```")
        elif c.tag == "figure" and "trace" in cls:
            out.append(md_trace(c))
        elif c.tag == "figure":
            out.append(md_figure(c))
        elif c.tag == "table":
            out.append(md_table(c))
        elif c.tag == "dl":
            items = []
            for d in c.find_all(lambda x: x.tag == "div"):
                dt = d.find(lambda x: x.tag == "dt")
                dd = d.find(lambda x: x.tag == "dd")
                if dt and dd:
                    items.append(f"- **{squash(text(dt))}**: {squash(inline(dd))}")
            out.append("\n".join(items))
        elif c.tag in {"ul", "ol"} and "work" in cls:
            for li in c.children:
                if not isinstance(li, Node):
                    continue
                h3 = li.find(lambda x: x.tag == "h3")
                ba = li.find(lambda x: "ba" in x.classes)
                out.append("### " + squash(inline(h3)))
                if ba:
                    out.append("**" + squash(text(ba)) + "**")
                for p in li.find_all(lambda x: x.tag == "p"):
                    out.append(squash(inline(p)))
        elif cls & {"ws-classic", "chain-big"}:
            items = []
            for li in (x for x in c.children if isinstance(x, Node)):
                h = li.find(lambda x: x.tag in {"h2", "h3"})
                items.append(f"- **{squash(inline(h))}** ({get_text(li, 'y')}): {squash(inline(li.find(lambda x: x.tag == 'p')))}")
            out.append("\n".join(items))
        elif c.tag == "ul" and "rows" in cls:
            items = []
            for a in c.find_all(lambda x: x.tag == "a"):
                items.append(f"- [{get_text(a, 'row-title')}]({url(a.attrs['href'])}): {get_text(a, 'row-num')} ({get_text(a, 'row-date')})")
            out.append("\n".join(items))
        elif c.tag == "ul" and "list" in cls:
            items = []
            for li in (x for x in c.children if isinstance(x, Node)):
                t = li.find(lambda x: x.tag == "time")
                p = li.find(lambda x: x.tag == "p")
                items.append(f"- {squash(text(t))}: {squash(inline(p))}")
            out.append("\n".join(items))
        elif c.tag in {"ul", "ol"}:
            items = []
            for i, li in enumerate((x for x in c.children if isinstance(x, Node)), 1):
                mark = f"{i}." if c.tag == "ol" else "-"
                items.append(f"{mark} {squash(inline(li))}")
            out.append("\n".join(items))
        else:
            out.extend(blocks(c))
    return [b for b in out if b.strip()]


def get_text(n: Node, c: str) -> str:
    return squash(text(n.find(lambda x: c in x.classes) or ""))


def meta(root: Node, name: str) -> str:
    m = root.find(lambda x: x.tag == "meta" and (x.attrs.get("name") == name or x.attrs.get("property") == name))
    return m.attrs.get("content", "") if m else ""


def pages() -> list[Path]:
    return sorted(p for p in ROOT.rglob("index.html") if not any(s in p.parts for s in SKIP))


def path_of(p: Path) -> str:
    rel = p.parent.relative_to(ROOT).as_posix()
    return "/" if rel == "." else f"/{rel}/"


def main() -> None:
    info = []
    for p in pages():
        root = parse(p)
        main_el = root.find(lambda x: x.tag == "main")
        body = blocks(main_el)
        title = squash(text(root.find(lambda x: x.tag == "title")))
        if not main_el.find(lambda x: x.tag == "h1"):
            body.insert(0, "# " + title)
        loc = path_of(p)
        body.insert(1, f"Source: {SITE}{loc}")
        (p.parent / "index.md").write_text("\n\n".join(body) + "\n", encoding="utf-8")
        h1 = root.find(lambda x: x.tag == "h1" and x.parent and x.parent.tag == "header" and x.find(lambda y: y.tag == "a") is None)
        when = root.find(lambda x: x.tag == "time" and x.parent and "meta" in x.parent.classes)
        info.append({
            "loc": loc,
            "title": squash(text(h1)) if h1 else title,
            "desc": meta(root, "description"),
            "date": when.attrs.get("datetime") if when else None,
            "lang": root.find(lambda x: x.tag == "html").attrs.get("lang", "en"),
        })

    by = {i["loc"]: i for i in info}
    notes = sorted((i for i in info if i["loc"].startswith("/notes/") and i["loc"] != "/notes/"), key=lambda i: i["date"] or "", reverse=True)
    work = [i for i in info if i["loc"].startswith("/work/") and i["loc"] != "/work/"]
    order = [squash(text(a)) for a in parse(ROOT / "work/index.html").find_all(lambda x: x.tag == "a" and x.parent.parent is not None and x.parent.parent.tag == "li")]
    work.sort(key=lambda i: order.index(i["title"]) if i["title"] in order else len(order))

    def line(i):
        return f"- [{i['title']}]({SITE}{i['loc']}index.md): {i['desc']}"

    llms = [
        "# Cengizhan Demir",
        "> " + by["/"]["desc"],
        "Every page below is the Markdown copy of an HTML page on this site.",
        "## Work\n\n" + "\n".join(line(i) for i in [by["/work/"], *work]),
        "## Notes\n\n" + "\n".join(line(i) for i in [by["/notes/"], *notes]),
        "## About\n\n" + "\n".join(line(by[k]) for k in ["/about/", "/ai/", "/cv/", "/now/", "/uses/", "/colophon/"] if k in by),
        "## Optional\n\n" + "\n".join(line(by[k]) for k in ["/tr/", "/tr/hakkimda/", "/tr/yapay-zeka/"] if k in by),
    ]
    (ROOT / "llms.txt").write_text("\n\n".join(llms) + "\n", encoding="utf-8")

    items = []
    for i in notes:
        d = datetime.fromisoformat(i["date"]).replace(hour=12, tzinfo=timezone.utc)
        items.append(
            "    <item>\n"
            f"      <title>{escape(i['title'])}</title>\n"
            f"      <link>{SITE}{i['loc']}</link>\n"
            f"      <guid>{SITE}{i['loc']}</guid>\n"
            f"      <pubDate>{format_datetime(d)}</pubDate>\n"
            f"      <description>{escape(i['desc'])}</description>\n"
            "    </item>"
        )
    newest = format_datetime(datetime.fromisoformat(notes[0]["date"]).replace(hour=12, tzinfo=timezone.utc)) if notes else ""
    feed = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        "    <title>Cengizhan Demir: notes</title>\n"
        f"    <link>{SITE}/notes/</link>\n"
        f'    <atom:link href="{SITE}/feed.xml" rel="self" type="application/rss+xml"/>\n'
        "    <description>Short notes on bugs and behaviours, each with the number that gave it away.</description>\n"
        "    <language>en</language>\n"
        f"    <lastBuildDate>{newest}</lastBuildDate>\n"
        + "\n".join(items)
        + "\n  </channel>\n</rss>\n"
    )
    (ROOT / "feed.xml").write_text(feed, encoding="utf-8")

    today = datetime.now().date().isoformat()
    urls = "\n".join(f"  <url>\n    <loc>{SITE}{i['loc']}</loc>\n    <lastmod>{today}</lastmod>\n  </url>" for i in info)
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n",
        encoding="utf-8",
    )
    print(f"{len(info)} pages, {len(notes)} notes, {len(work)} write-ups")


if __name__ == "__main__":
    main()
