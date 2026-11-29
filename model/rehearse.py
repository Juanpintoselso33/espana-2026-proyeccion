"""Rehearsal: synthesize a 2026 result on top of the real 2023 municipal data (same API format),
reveal it in a realistic order (small towns first, cities last and in chunks) and check the
projection against the synthetic truth.

Usage: python3 model/rehearse.py [--seed 7] [--steps 0.02,0.05,0.1,0.2,0.4,0.7,0.9]
"""
import argparse, copy, json, math, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import project as M

ROOT = M.ROOT
import os
TILT = float(os.environ.get("TILT", "0.08"))
SRC = ROOT / "data" / "raw" / "latest"


def build_truth(seed):
    rng = np.random.default_rng(seed)
    P = M.load_party_maps()
    P26, P23 = P["p26"], P["p23"]
    home = json.loads((SRC / "home.json").read_text())
    nat_shift = {}
    provs = {}
    for pm in home["mapa"]:
        j = json.loads((SRC / f"prov_{pm['codigo']}.json").read_text())
        sc = j["scope"]
        cand = [p for p in sc["escrutinio"]["partidos"] if p["codigo"] != "00"]
        mapping = {p["codigo"]: [x["codigo"] for x in (p.get("partidosEnfrentamiento") or []) if x.get("convocatoria") == "07-23"] for p in cand}
        sumar23 = [c for c, pp in P23.items() if pp.get("agrupacion") == "10"]
        vox23 = [c for c, pp in P23.items() if pp.get("agrupacion") == "6"]
        pshift = {}
        for c in cand:
            pid = M.pid26(c["codigo"], P26)
            if pid not in nat_shift:
                nat_shift[pid] = {"PP": 1.04, "PSOE": 0.90, "VOX": 1.12}.get(pid, rng.uniform(0.85, 1.15))
            pshift[c["codigo"]] = nat_shift[pid] * rng.lognormal(0, 0.08)
        new_alpha = {c: {"FA": 0.5, "PODEMOS": 0.3, "COMPROMIS": 0.6, "SALF": 0.0}.get(M.pid26(c, P26), rng.uniform(0.0, 0.05))
                     for c, m in mapping.items() if not m}
        provs[pm["codigo"]] = (j, mapping, pshift, new_alpha, sumar23, vox23)
    truth = {}
    for code, (j, mapping, pshift, new_alpha, sumar23, vox23) in provs.items():
        for m in j["mapa"]:
            a = (m.get("escrutinioAnt") or [{}])[0] or {}
            v23 = {p["codigo"]: M.v23(p["votos"]) for p in a.get("partidos") or []}
            cen23 = M.v23(a.get("censoNocheEscrutado")) or 1
            scale = (m.get("censoNoche") or 0) / cen23
            size = math.log10(max(m.get("censoNoche") or 1, 10))
            urban = (size - 3.5) / 3  # count-order correlated bias: cities lean PSOE/FA, towns PP
            votes = {}
            for c, src in mapping.items():
                base = sum(v23.get(s, 0) for s in src)
                pid = M.pid26(c, P["p26"])
                if not src:
                    base = new_alpha.get(c, 0) * sum(v23.get(s, 0) for s in sumar23)
                    if pid == "SALF":
                        base = 0.10 * sum(v23.get(s, 0) for s in vox23) + 0.01 * cen23
                tilt = 1 + TILT * urban * (1 if pid in ("PSOE", "FA", "PODEMOS") else -1 if pid in ("PP", "VOX") else 0)
                votes[c] = base * scale * pshift[c] * tilt * np.random.default_rng(hash((code, m["nombre"], c)) % 2**32).lognormal(0, 0.12)
            blank = M.v23(a.get("votosBlancos")) * scale
            null = M.v23(a.get("votosNulos")) * scale
            truth[(code, m["nombre"])] = (votes, blank, null)
    return home, provs, truth


def snapshot(home, provs, truth, tau, seed, out_dir):
    rng = np.random.default_rng(seed + 99)
    out_dir.mkdir(parents=True, exist_ok=True)
    h = copy.deepcopy(home)
    nat_mesas = 0
    nat_total = 0
    for pm in h["mapa"]:
        j, mapping, *_ = provs[pm["codigo"]]
        j = copy.deepcopy(j)
        sc = j["scope"]
        tot_c = 0
        tot_n = 0
        for m in j["mapa"]:
            votes, blank, null = truth[(pm["codigo"], m["nombre"])]
            size = math.log10(max(m.get("censoNoche") or 1, 10))
            r = np.random.default_rng(hash((pm["codigo"], m["nombre"])) % 2**32)
            start = r.uniform(0, 0.45) + 0.08 * size
            dur = 0.03 + 0.07 * size
            f = float(np.clip((tau - start) / dur, 0, 1))
            if m.get("numMesas", 1) <= 2:
                f = 1.0 if f > 0.5 else 0.0
            e = m["escrutinio"]
            e["censoNocheEscrutado"] = {"pro": int((m.get("censoNoche") or 0) * f), "def": 0}
            e["mesasEscrutadas"] = {"pro": round(m.get("numMesas", 0) * f), "def": 0}
            e["votosBlancos"] = {"pro": int(blank * f), "def": 0}
            e["votosNulos"] = {"pro": int(null * f), "def": 0}
            for p in e.get("partidos") or []:
                p["votos"] = {"pro": int(votes.get(p["codigo"], 0) * f), "def": 0}
            tot_c += m.get("numMesas", 0) * f
            tot_n += m.get("numMesas", 0)
        pm["escrutinio"]["porcMesasEscrutadas"] = {"pro": round(100 * tot_c / max(tot_n, 1), 2), "def": 0}
        for p in pm["escrutinio"]["partidos"]:
            p["cargos"] = {"pro": 0, "def": 0}
        nat_mesas += tot_c
        nat_total += tot_n
        (out_dir / f"prov_{pm['codigo']}.json").write_text(json.dumps(j))
    h["escrutinio"]["porcMesasEscrutadas"] = {"pro": round(100 * nat_mesas / nat_total, 2), "def": 0}
    (out_dir / "home.json").write_text(json.dumps(h))


def truth_seats(home, provs, truth):
    P = M.load_party_maps()
    seats = {}
    for pm in home["mapa"]:
        j, mapping, *_ = provs[pm["codigo"]]
        tot = {}
        blank = 0
        for m in j["mapa"]:
            votes, b, _ = truth[(pm["codigo"], m["nombre"])]
            blank += b
            for c, x in votes.items():
                pid = M.pid26(c, P["p26"])
                tot[pid] = tot.get(pid, 0) + x
        names = list(tot)
        vv = np.array([tot[k] for k in names])[None, :]
        st = M.dhondt(vv, pm["escrutinio"]["cargos"], np.array([vv.sum() + blank]))[0]
        for k, s in zip(names, st):
            seats[k] = seats.get(k, 0) + int(s)
    return {k: s for k, s in seats.items() if s}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--steps", default="0.25,0.35,0.45,0.6,0.8,1.2")
    ap.add_argument("--sims", type=int, default=300)
    a = ap.parse_args()
    home, provs, truth = build_truth(a.seed)
    ts = truth_seats(home, provs, truth)
    print("TRUTH", sorted(ts.items(), key=lambda x: -x[1]))
    rows = []
    for tau in [float(x) for x in a.steps.split(",")]:
        d = ROOT / "data" / "rehearsal" / f"tau{tau}"
        snapshot(home, provs, truth, tau, a.seed, d)
        out, _ = M.run(d, a.sims, now=f"tau {tau}")
        if out["status"] == "pre":
            print(f"tau {tau}: pre"); continue
        err = 0
        cover = 0
        n = 0
        line = []
        for r in out["parties"]:
            t = ts.get(r["id"], 0)
            if t == 0 and r["seats_hi"] == 0:
                continue
            n += 1
            err += abs(r["seats_proj"] - t)
            cover += r["seats_lo"] <= t <= r["seats_hi"]
            line.append(f"{r['id']} {r['seats_proj']}[{r['seats_lo']}-{r['seats_hi']}]/{t}")
        print(f"tau {tau}: escrutado {out['counted_pct']}% · censo {out['census_counted_pct']}% · error abs {err} · cobertura {cover}/{n}")
        print("   " + "  ".join(line[:12]))
