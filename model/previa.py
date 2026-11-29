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


def forecast_data(avg, n_sims=2000, seed=3, now=None):
    """Poll forecast in the SAME schema as project.run() output (status 'forecast'), so the single
    projection page draws identical components before and after the count starts."""
    from datetime import datetime
    from zoneinfo import ZoneInfo
    P = M.load_party_maps()
    home, provs, _ = M.load(SRC, P)
    parties = sorted({p for pr in provs for p in pr["running"]})
    pi = {p: i for i, p in enumerate(parties)}
    npar = len(parties)
    base, valid23 = [], []
    for pr in provs:
        j = json.loads((SRC / f"prov_{pr['code']}.json").read_text())
        ant = j["scope"]["escrutinioAnt"][0]
        v23 = M.v23(ant["votosValidos"])
        b = np.zeros(npar)
        for p, x in pr["pct23"].items():
            if p in pi:
                b[pi[p]] = x / 100
        sumar = sum(M.v23(q["votos"]) for q in ant["partidos"] if P["p23"].get(q["codigo"], {}).get("agrupacion") == "10") / v23
        heirs = [h for h in SUMAR_HEIRS if h in pr["running"]]
        tot = sum(avg.get(h, 0) for h in heirs)
        for h in heirs:
            b[pi[h]] = sumar * (avg.get(h, 0) / tot if tot else 1 / len(heirs))
        if "SALF" in pr["running"]:
            b[pi["SALF"]] = 0.3 * b[pi["VOX"]]
        base.append(b)
        valid23.append(v23)
    base = np.array(base)
    valid23 = np.array(valid23, float)
    run_mask = np.array([[p in pr["running"] for p in parties] for pr in provs])
    nat_base = (base * valid23[:, None]).sum(0) / valid23.sum()
    ratio = np.ones(npar)
    for p in parties:
        if p in avg and nat_base[pi[p]] > 0:
            ratio[pi[p]] = avg[p] / 100 / nat_base[pi[p]]
        if ratio[pi[p]] > 2.5:  # 2023 base too narrow for where it runs now: spread evenly
            rows = run_mask[:, pi[p]]
            base[rows, pi[p]] = avg[p] / 100 * valid23.sum() / valid23[rows].sum()
            ratio[pi[p]] = 1.0
    rng = np.random.default_rng(seed)
    rel_nat = np.array([0.07 if p in ("PP", "PSOE") else 0.10 if p in ("VOX", "FA") else 0.15 for p in parties])
    eps_nat = rng.normal(0, 1, (n_sims, npar)) * rel_nat
    seats_sims = np.zeros((n_sims, npar), int)
    nat_votes = np.zeros((n_sims, npar))
    prov_seat_sims, point_votes = [], []
    for s, pr in enumerate(provs):
        sh = base[s][None, :] * ratio[None, :] * np.clip(1 + eps_nat + rng.normal(0, 0.12, (n_sims, npar)), 0.1, None)
        sh = sh / sh.sum(1, keepdims=True) * 0.99
        votes = sh * valid23[s]
        st = M.dhondt(votes, pr["seats"], np.full(n_sims, valid23[s]))
        prov_seat_sims.append(st)
        seats_sims += st
        nat_votes += votes
        pt = base[s] * ratio
        point_votes.append(pt / pt.sum() * 0.99 * valid23[s])
    nat_pct = 100 * nat_votes / nat_votes.sum(1, keepdims=True)
    nat_point = np.array(point_votes).sum(0)
    out = {"updated": now or datetime.now(ZoneInfo("Europe/Madrid")).strftime("%Y-%m-%d %H:%M"),
           "status": "forecast", "counted_pct": 0, "census_counted_pct": 0,
           "majority": 176, "total_seats": 350, "n_sims": n_sims,
           "turnout_2023": home["escrutinioAnt"][0]["participacion"]["pro"], "turnout_partial": None, "turnout_proj": None,
           "polls_n_firms": None}
    ref23 = defaultdict(lambda: [0, 0])
    for p in home["escrutinio"]["partidos"]:
        if p["codigo"] == "00":
            continue
        for x in p.get("partidosEnfrentamiento") or []:
            if x.get("convocatoria") == "07-23":
                ref23[M.pid26(p["codigo"], P["p26"])][0] += M.v23(x["votos"])
                ref23[M.pid26(p["codigo"], P["p26"])][1] += M.v23(x["cargos"])
    v23n = M.v23(home["escrutinioAnt"][0]["votosValidos"])
    provs_out, modal_nat = [], np.zeros(npar, int)
    for s, pr in enumerate(provs):
        st = prov_seat_sims[s]
        vp = point_votes[s]
        modal = M.dhondt(vp[None, :], pr["seats"], np.array([valid23[s]]))[0]
        modal_nat += modal
        rows = []
        for p in pr["running"]:
            j = pi[p]
            m = int(modal[j])
            row = {"id": p, "pct_partial": None, "pct_proj": round(100 * vp[j] / vp.sum() * 0.99, 2),
                   "pct_2023": round(pr["pct23"][p], 2) if p in pr["pct23"] else None,
                   "seats_2023": pr["seats23"].get(p, 0), "seats_official": 0,
                   "seats_proj": int(np.median(st[:, j])), "seats_modal": m,
                   "seats_lo": int(np.percentile(st[:, j], 5)), "seats_hi": int(np.percentile(st[:, j], 95)),
                   "p_up": round(float((st[:, j] > m).mean()), 3), "p_down": round(float((st[:, j] < m).mean()), 3),
                   "seat_dist": {str(k): round(c / n_sims, 3) for k, c in enumerate(np.bincount(st[:, j])) if c}}
            if row["pct_proj"] >= 1 or row["seats_hi"] > 0:
                rows.append(row)
        rows.sort(key=lambda r: -r["pct_proj"])
        provs_out.append({"code": pr["code"], "name": pr["name"], "ccaa": pr["ccaa"], "seats": pr["seats"],
                          "counted_pct": 0, "parties": rows, "closest_seat": M.last_seat(vp, pr["seats"], parties),
                          "p_modal": round(float((st == modal[None, :]).all(1).mean()), 3), "parl_2023": pr["parl23"]})
    parties_out = []
    for p in parties:
        j = pi[p]
        ss = seats_sims[:, j]
        if ss.max() == 0 and np.median(nat_pct[:, j]) < 0.5:
            continue
        parties_out.append({"id": p, "name": M.NAMES.get(p, p), "color": M.party_color(p, P["p26"]),
                            "votes": None, "pct_partial": None, "poll_avg": round(avg[p], 1) if p in avg else None,
                            "pct_proj": round(float(100 * nat_point[j] / nat_point.sum() * 0.99), 2),
                            "pct_lo": round(float(np.percentile(nat_pct[:, j], 5)), 2),
                            "pct_hi": round(float(np.percentile(nat_pct[:, j], 95)), 2),
                            "pct_2023": round(100 * ref23[p][0] / v23n, 2) if p in ref23 else None,
                            "seats_official": 0, "seats_proj": int(np.median(ss)), "seats_mean": round(float(ss.mean()), 1),
                            "seats_lo": int(np.percentile(ss, 5)), "seats_hi": int(np.percentile(ss, 95)),
                            "seats_2023": ref23[p][1] if p in ref23 else None, "seats_modal_sum": int(modal_nat[j]),
                            "seat_dist": {str(k): round(c / n_sims, 4) for k, c in enumerate(np.bincount(ss)) if c}})
    parties_out.sort(key=lambda r: (-r["seats_mean"], -r["pct_proj"]))
    out["parties"] = parties_out
    blocs = []
    for b in M.BLOCS:
        idx = [pi[p] for p in b["parties"] if p in pi]
        tot = seats_sims[:, idx].sum(1)
        blocs.append({**b, "seats_proj": int(np.median(tot)), "seats_lo": int(np.percentile(tot, 5)),
                      "seats_hi": int(np.percentile(tot, 95)), "p_majority": round(float((tot >= 176).mean()), 3)})
    out["blocs"] = blocs
    out["p_first"] = {p: round(float((seats_sims[:, pi[p]] > seats_sims[:, pi[q]]).mean()), 3) for p, q in (("PP", "PSOE"), ("PSOE", "PP"))}
    out["provinces"] = provs_out
    keep = [p for p in parties if seats_sims[:, pi[p]].max() > 0]
    sub = rng.choice(n_sims, 400, replace=False)
    out["sims"] = {"parties": keep, "rows": seats_sims[sub][:, [pi[p] for p in keep]].tolist()}
    out["ccaa"] = M.ccaa_block(provs, prov_seat_sims, parties + ["BLANK"], provs_out)
    out["turnout_avances"] = M.turnout_block(home)
    out["senate"] = M.senate_block(SRC, P)
    out["summary"] = None
    out["parl_2023"] = M.parl_2023(home, P)
    return out
