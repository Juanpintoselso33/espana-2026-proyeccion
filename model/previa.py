"""Pre-results tabs: poll average, seat forecast from polls, and turnout progress.

Poll average: latest poll per firm in the last 21 days, weighted by recency (e^-age/7) and
sqrt(sample); partisan polls (published by a party) are excluded.
Forecast: proportional swing from the 2023 provincial result to the poll average for each
party (Sumar 2023 is split among FA / Podemos / Compromís by their poll ratio; SALF starts
from 30% of Vox 2023), national and provincial errors simulated, d'Hondt with 3% in each of
the 52 constituencies.
Turnout: Interior progress reports (14:00, 18:00) by province vs 2023.

Usage: python3 model/previa.py   (writes data/out/previa.json)
"""
import json, math
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

import numpy as np

import project as M

ROOT = M.ROOT
SRC = ROOT / "data" / "raw" / "latest"
PARTISAN = ("PSOE", "PP", "VOX", "Vox", "Sumar", "Podemos", "ERC", "Junts", "PNV")
POLLED = ["PP", "PSOE", "VOX", "FA", "COMPROMIS", "ERC", "JUNTS", "BILDU", "PNV", "BNG", "CC", "ADELANTE", "PODEMOS", "SALF"]
SUMAR_HEIRS = ("FA", "PODEMOS", "COMPROMIS")


def is_partisan(firm):
    f = firm.split("/")[0].strip()
    return f in PARTISAN


def load_polls():
    rows = json.loads((ROOT / "data" / "polls" / "polls.json").read_text())
    return [r for r in rows if not is_partisan(r["firm"])]


def average(polls, asof, window=21, tau=7.0):
    latest = {}
    for r in polls:
        d = date.fromisoformat(r["end"])
        if d > asof or (asof - d).days > window:
            continue
        k = r["firm"]
        if k not in latest or r["end"] > latest[k]["end"]:
            latest[k] = r
    num, den = defaultdict(float), defaultdict(float)
    for r in latest.values():
        age = (asof - date.fromisoformat(r["end"])).days
        w = math.exp(-age / tau) * math.sqrt((r["sample"] or 1000) / 1000)
        joint = any("FA" in j and "COMPROMIS" in j for j in r.get("joint", []))
        for p, x in r["v"].items():
            if joint and p == "FA":
                continue  # FA+FV reported together: skip for the split, counted below
            num[p] += w * x["pct"]
            den[p] += w
        if joint and "FA" in r["v"]:
            num["FA+FV"] += w * r["v"]["FA"]["pct"]
            den["FA+FV"] += w
    avg = {p: num[p] / den[p] for p in num if den[p] > 0}
    return avg, len(latest)


def forecast(avg, n_sims=4000, seed=3):
    P = M.load_party_maps()
    home = json.loads((SRC / "home.json").read_text())
    provs = []
    for pm in home["mapa"]:
        j = json.loads((SRC / f"prov_{pm['codigo']}.json").read_text())
        sc = j["scope"]
        running = sorted({M.pid26(p["codigo"], P["p26"]) for p in sc["escrutinio"]["partidos"] if p["codigo"] != "00"})
        ant = sc["escrutinioAnt"][0]
        valid23 = M.v23(ant["votosValidos"])
        base = defaultdict(float)
        for p in sc["escrutinio"]["partidos"]:
            if p["codigo"] == "00":
                continue
            for x in p.get("partidosEnfrentamiento") or []:
                if x.get("convocatoria") == "07-23":
                    base[M.pid26(p["codigo"], P["p26"])] += M.v23(x["votos"]) / valid23
        sumar = sum(M.v23(p["votos"]) for p in ant["partidos"] if P["p23"].get(p["codigo"], {}).get("agrupacion") == "10") / valid23
        vox = base.get("VOX", 0)
        heirs = [h for h in SUMAR_HEIRS if h in running]
        tot = sum(avg.get(h, 0) for h in heirs)
        for h in heirs:
            base[h] = sumar * (avg.get(h, 0) / tot if tot else 1 / len(heirs))
        if "SALF" in running:
            base["SALF"] = 0.3 * vox
        base = {k: x for k, x in base.items() if k in running}
        provs.append({"code": pm["codigo"], "name": pm["nombre"], "seats": pm["escrutinio"]["cargos"],
                      "valid23": valid23, "base": base, "running": running})
    parties = sorted({p for pr in provs for p in pr["base"]})
    pi = {p: i for i, p in enumerate(parties)}
    tot23 = sum(pr["valid23"] for pr in provs)
    nat_base = np.zeros(len(parties))
    for pr in provs:
        for p, x in pr["base"].items():
            nat_base[pi[p]] += x * pr["valid23"] / tot23
    ratio = np.ones(len(parties))
    for p in parties:
        if p in avg and nat_base[pi[p]] > 0:
            ratio[pi[p]] = avg[p] / 100 / nat_base[pi[p]]
    # A party whose 2023 base covers little of where it runs now (e.g. Adelante Andalucía, only
    # Cádiz in 2023) would get its whole poll share piled onto that base. Above a 2.5x swing, spread
    # the poll share evenly over the provinces where it runs instead.
    for p in parties:
        j = pi[p]
        if ratio[j] > 2.5:
            where = [pr for pr in provs if p in pr["running"]]
            vw = sum(pr["valid23"] for pr in where)
            even = avg[p] / 100 * tot23 / vw
            for pr in where:
                pr["base"][p] = even
            ratio[j] = 1.0
    rng = np.random.default_rng(seed)
    rel_nat = np.array([0.07 if p in ("PP", "PSOE") else 0.10 if p in ("VOX", "FA") else 0.15 for p in parties])
    eps_nat = rng.normal(0, 1, (n_sims, len(parties))) * rel_nat
    seats = np.zeros((n_sims, len(parties)), int)
    nat_votes = np.zeros((n_sims, len(parties)))
    prov_out = []
    for pr in provs:
        b = np.zeros(len(parties))
        for p, x in pr["base"].items():
            b[pi[p]] = x
        eps_p = rng.normal(0, 0.12, (n_sims, len(parties)))
        sh = b[None, :] * ratio[None, :] * np.clip(1 + eps_nat + eps_p, 0.1, None)
        sh = sh / sh.sum(1, keepdims=True) * 0.99  # ~1% blank stays in the valid-vote base
        votes = sh * pr["valid23"]
        st = M.dhondt(votes, pr["seats"], np.full(n_sims, pr["valid23"]))
        seats += st
        nat_votes += votes
        point = b * ratio
        point = point / point.sum() * 100
        rows = [{"id": p, "pct": round(float(point[pi[p]]), 1), "seats": int(np.median(st[:, pi[p]])),
                 "seats_lo": int(np.percentile(st[:, pi[p]], 5)), "seats_hi": int(np.percentile(st[:, pi[p]], 95))}
                for p in pr["base"] if point[pi[p]] >= 1 or st[:, pi[p]].max() > 0]
        rows.sort(key=lambda r: -r["pct"])
        prov_out.append({"code": pr["code"], "name": pr["name"], "seats": pr["seats"], "parties": rows})
    nat_pct = 100 * nat_votes / nat_votes.sum(1, keepdims=True)
    out_p = []
    for p in parties:
        j = pi[p]
        ss = seats[:, j]
        if ss.max() == 0 and np.median(nat_pct[:, j]) < 0.5:
            continue
        out_p.append({"id": p, "name": M.NAMES.get(p, p), "color": M.party_color(p, P["p26"]),
                      "poll_avg": round(avg[p], 1) if p in avg else None,
                      "pct": round(float(np.median(nat_pct[:, j])), 1),
                      "seats": int(np.median(ss)), "seats_lo": int(np.percentile(ss, 5)),
                      "seats_hi": int(np.percentile(ss, 95)), "seats_mean": round(float(ss.mean()), 1),
                      "seat_dist": {str(k): round(c / n_sims, 4) for k, c in enumerate(np.bincount(ss)) if c}})
    out_p.sort(key=lambda r: -r["seats_mean"])
    blocs = []
    for b in M.BLOCS:
        idx = [pi[p] for p in b["parties"] if p in pi]
        tot = seats[:, idx].sum(1)
        blocs.append({**b, "seats": int(np.median(tot)), "seats_lo": int(np.percentile(tot, 5)),
                      "seats_hi": int(np.percentile(tot, 95)), "p_majority": round(float((tot >= 176).mean()), 3)})
    p_first = {}
    for p in ("PP", "PSOE"):
        p_first[p] = round(float((seats[:, pi[p]] > seats[:, pi["PSOE" if p == "PP" else "PP"]]).mean()), 3)
    return {"parties": out_p, "blocs": blocs, "provinces": prov_out, "p_first": p_first, "n_sims": n_sims}


def turnout():
    home = json.loads((SRC / "home.json").read_text())

    def av(a):
        return [{"hora": x["hora"], "pct": x["participacion"]["pro"],
                 "pct_2023": (x.get("avancesAnt") or [{}])[0].get("participacion", {}).get("pro")}
                for x in (a or {}).get("avances") or []]
    return {"national": av(home.get("avances")),
            "provinces": [{"code": p["codigo"], "name": p["nombre"], "avances": av(p.get("avances"))} for p in home["mapa"]]}


def build():
    polls = load_polls()
    last = max(date.fromisoformat(r["end"]) for r in polls)
    avg, n_firms = average(polls, last)
    # daily series for the chart
    series = []
    d = date(2026, 1, 15)
    while d <= last:
        a, n = average(polls, d)
        if n >= 2:
            series.append({"d": d.isoformat(), **{k: round(x, 2) for k, x in a.items() if k in POLLED}})
        d += timedelta(days=3)
    fc = forecast(avg)
    recent = [r for r in polls if (last - date.fromisoformat(r["end"])).days <= 45]
    return {"updated_polls": last.isoformat(), "n_firms": n_firms,
            "average": {k: round(x, 1) for k, x in avg.items()},
            "series": series,
            "polls": [{"firm": r["firm"], "end": r["end"], "sample": r["sample"],
                       "v": {k: x["pct"] for k, x in r["v"].items()},
                       "seats": {k: x["seats"] for k, x in r["v"].items() if x["seats"]}} for r in recent],
            "forecast": fc, "turnout": turnout(),
            "source_polls": "https://en.wikipedia.org/wiki/Opinion_polling_for_the_2026_Spanish_general_election"}


if __name__ == "__main__":
    out = build()
    od = ROOT / "data" / "out"
    od.mkdir(parents=True, exist_ok=True)
    (od / "previa.json").write_text(json.dumps(out, ensure_ascii=False))
    print("promedio", out["average"], "empresas", out["n_firms"])
    print("pronóstico", [(p["id"], p["seats"], p["seats_lo"], p["seats_hi"]) for p in out["forecast"]["parties"]])
    print("bloques", [(b["id"], b["seats"], b["p_majority"]) for b in out["forecast"]["blocs"]], out["forecast"]["p_first"])
    print("participación", out["turnout"]["national"])
