"""Parse the Wikipedia national voting-intention tables (2026) into data/polls/polls.json.

Each row: firm, commissioner, fieldwork end date, sample, vote % and seats per party.
Source: en.wikipedia.org 'Opinion polling for the 2026 Spanish general election' (wikitext via API).
"""
import json, re, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COLS = ["PP", "PSOE", "VOX", "FA", "COMPROMIS", "ERC", "JUNTS", "BILDU", "PNV", "BNG", "CC", "ADELANTE", "PODEMOS", "SALF"]
MONTHS = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}


def clean(s):
    s = re.sub(r"<ref[^>]*/>", "", s)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"\{\{efn[^{}]*(\{\{[^{}]*\}\}[^{}]*)*\}\}", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"\{\{(?:smaller|small|nowrap)\|([^{}]*)\}\}", r"\1", s)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"'''?", "", s)
    return s.strip()


def split_attr(c):
    """'colspan="2"| 6.9...' -> (2, '6.9...'); strips style/Party shading prefixes."""
    span = 1
    m = re.match(r'^\s*((?:colspan="(\d+)"|rowspan="\d+"|style="[^"]*"|\{\{Party shading/[^}]*\}\}|\s)+)\|(?!\|)(.*)$', c, re.S)
    if m:
        if m.group(2):
            span = int(m.group(2))
        c = m.group(3)
    return span, c


def cell_value(c):
    c = clean(c)
    m = re.match(r"\s*([\d.]+)", c)
    if not m:
        return None, None
    pct = float(m.group(1))
    t = re.search(r"text=([\d/–-]+)", c) or re.search(r"\{\{small\|([\d/–-]+)", c)
    seats = t.group(1) if t else None
    if seats:
        parts = re.split(r"[/–-]", seats)
        try:
            seats = [int(x) for x in parts if x]
        except ValueError:
            seats = None
    return pct, seats


def parse_date(s, year):
    s = clean(s)
    m = re.findall(r"(\d{1,2})\s+([A-Z][a-z]{2})(?:\s+(\d{4}))?", s)
    if not m:
        return None
    d, mon, y = m[-1]
    return date(int(y or year), MONTHS[mon], int(d)).isoformat()


def main():
    w = json.load(open(ROOT / "data" / "polls" / "wiki_raw.json"))["parse"]["wikitext"]["*"]
    rows = []
    for sec, year in (("=====2026 (Oct–Nov)=====", 2026), ("=====2026 (Jan–Oct)=====", 2026)):
        i = w.find(sec)
        j = w.find("|}", i)
        tbl = w[i:j]
        for raw in tbl.split("\n|-")[1:]:
            body = raw.split("\n", 1)[1] if "\n" in raw else ""
            cells = []
            for line in body.split("\n"):
                if not line.startswith("|") or line.startswith("|}"):
                    continue
                cells += [x for x in line[1:].split("||")]
            if len(cells) < 4 + len(COLS) or "election" in cells[0].lower():
                continue
            firm = clean(re.sub(r"\{\{efn.*", "", split_attr(cells[0])[1]))
            when = parse_date(cells[1], year)
            if not when:
                continue
            sample = re.sub(r"\D", "", clean(split_attr(cells[2])[1])) or None
            vals = {}
            ci = 0
            joint = []
            for c in cells[4:]:
                if ci >= len(COLS):
                    break
                span, c = split_attr(c)
                pct, seats = cell_value(c)
                if pct is not None:
                    vals[COLS[ci]] = {"pct": pct, "seats": seats}
                    if span > 1:
                        joint.append(COLS[ci:ci + span])
                ci += span
            if "PP" not in vals or "PSOE" not in vals:
                continue
            rows.append({"firm": firm, "end": when, "sample": int(sample) if sample else None, "v": vals, "joint": joint})
    rows.sort(key=lambda r: r["end"], reverse=True)
    (ROOT / "data" / "polls" / "polls.json").write_text(json.dumps(rows, ensure_ascii=False, indent=0))
    print(len(rows), "encuestas;", rows[0]["end"], "→", rows[-1]["end"])
    for r in rows[:8]:
        print(r["end"], r["firm"][:40], {k: (x["pct"], x["seats"]) for k, x in list(r["v"].items())[:5]})


if __name__ == "__main__":
    main()
