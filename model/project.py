"""Live projection of Spain's 29-Nov-2026 general election (Congreso) from the Interior's
provisional results by municipality.

Model (same family as the Brazil 2026 runoff board):
  y[u,p] = votes of 2026 party p per 2026 elector in municipality u (counted part)
  x[u,q] = 2023 composition per 2023 elector in u (each 2023 party group, blank+null, abstention)
  y[u,p] ~ sum_q B[q,p] x[u,q] + d[s,p]          (ecological regression, B >= 0, NNLS)
  - fitted on counted electorate (weights = counted census), only in provinces where p runs
  - d[s,p]: province effect, mean residual of counted municipalities shrunk toward 0
  - pending electorate of each municipality = blend of its own observed rate (by fraction
    counted) and the regression prediction
Uncertainty: bootstrap of counted municipalities within province (parameter error) plus a
national and a province-level shock on the pending vote; every simulation goes through
d'Hondt with the 3% threshold (over valid votes, blank included) in all 52 constituencies.

Usage: python3 model/project.py [--src data/raw/latest] [--sims 400]
"""
import argparse, json, math, sys, time
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path

import numpy as np
from scipy.optimize import nnls

ROOT = Path(__file__).resolve().parent.parent
PARTY_MAP_FILE = ROOT / "data" / "parties.json"   # built from getPartidosColorAgrup (probe)

# 2026 agrupacion code -> display id
IDS = {"7": "PP", "1": "PSOE", "6": "VOX", "13": "FA", "12": "PODEMOS", "3": "SALF",
       "43": "ERC", "42": "JUNTS", "133": "BILDU", "70": "PNV", "109": "BNG", "28": "CC",
       "77": "COMPROMIS", "67": "UPN", "48": "ALHORA", "30": "NC", "4": "ADELANTE",
       "21": "TERUEL", "5": "PACMA", "39": "SORIAYA", "2": "FO", "9": "PUMJ", "10": "EB"}
NAMES = {"PP": "Partido Popular", "PSOE": "PSOE", "VOX": "Vox", "FA": "Frente Amplio",
         "PODEMOS": "Podemos", "SALF": "Se Acabó La Fiesta", "ERC": "ERC", "JUNTS": "Junts",
         "BILDU": "EH Bildu", "PNV": "EAJ-PNV", "BNG": "BNG", "CC": "Coalición Canaria",
         "COMPROMIS": "Compromís", "UPN": "UPN-PP", "ALHORA": "Alhora", "NC": "NC-BC",
         "ADELANTE": "Adelante Andalucía", "TERUEL": "Teruel Existe", "PACMA": "PACMA",
         "SORIAYA": "Soria ¡Ya!", "FO": "Frente Obrero", "PUMJ": "Por un Mundo + Justo", "EB": "Escaños en Blanco"}
BLOCS = [
    {"id": "right", "label_es": "PP + Vox + UPN", "label_en": "PP + Vox + UPN",
     "parties": ["PP", "VOX", "UPN"]},
    {"id": "right_salf", "label_es": "PP + Vox + UPN + SALF", "label_en": "PP + Vox + UPN + SALF",
     "parties": ["PP", "VOX", "UPN", "SALF"]},
    {"id": "left", "label_es": "PSOE + FA + Podemos + Compromís + ERC + Bildu + PNV + BNG",
     "label_en": "PSOE + FA + Podemos + Compromís + ERC + Bildu + PNV + BNG",
     "parties": ["PSOE", "FA", "PODEMOS", "COMPROMIS", "ERC", "BILDU", "PNV", "BNG", "NC"]},
    {"id": "investiture", "label_es": "Bloque de la investidura 2023 (+ Junts + CC)",
     "label_en": "2023 investiture bloc (+ Junts + CC)",
     "parties": ["PSOE", "FA", "PODEMOS", "COMPROMIS", "ERC", "BILDU", "PNV", "BNG", "NC", "JUNTS", "CC"]},
]
SD_NAT = 0.05     # relative national shock on pending share of each party
SD_PROV = 0.07    # relative province shock
SHRINK_K = 30000  # pseudo-electors for province effects
BLEND_K = 0.15    # own-municipality weight = f / (f + BLEND_K) * ... (see blend)


def load_party_maps(probe=ROOT / "data" / "raw" / "probe.json"):
    if PARTY_MAP_FILE.exists():
        m = json.loads(PARTY_MAP_FILE.read_text())
        if "s26" in m:
            return m
    d = json.load(open(probe))
    c = json.loads(d["nomenclator/getPartidosColorAgrup"])
    cong = [e for e in c["elecciones"] if e["eleccion"] == 2][0]["convocatoria"]
    sen = [e for e in c["elecciones"] if e["eleccion"] == 3][0]["convocatoria"]
    out = {"p26": cong["11-26"]["partidos"], "p23": cong["07-23"]["partidos"],
           "s26": sen["11-26"]["partidos"], "s23": sen["07-23"]["partidos"]}
    PARTY_MAP_FILE.write_text(json.dumps(out, ensure_ascii=False))
    return out


def v(o):
    return (o or {}).get("pro", 0) or 0


def v23(o):
    o = o or {}
    return o.get("def") or o.get("pro") or 0


def pid26(code, P26):
    ag = P26.get(code, {}).get("agrupacion", code)
    return IDS.get(ag, "A" + ag)


def load(src, P):
    """Return per-municipality arrays plus province metadata."""
    P26, P23 = P["p26"], P["p23"]
    home = json.loads((src / "home.json").read_text())
    provs = []
    munis = []
    for pm in home["mapa"]:
        f = src / f"prov_{pm['codigo']}.json"
        j = json.loads(f.read_text())
        sc = j["scope"]
        running = sorted({pid26(p["codigo"], P26) for p in sc["escrutinio"]["partidos"] if p["codigo"] != "00"})
        official = {}
        for p in pm["escrutinio"]["partidos"]:
            if p["codigo"] == "00":
                continue
            official[pid26(p["codigo"], P26)] = official.get(pid26(p["codigo"], P26), 0) + v(p["cargos"])
        ant = sc["escrutinioAnt"][0]
        parl23 = parl_rows(ant.get("partidos"), P23)
        pct23 = defaultdict(float)
        seats23 = defaultdict(int)
        valid23 = v23(ant["votosValidos"])
        for p in sc["escrutinio"]["partidos"]:
            if p["codigo"] == "00":
                continue
            for x in p.get("partidosEnfrentamiento") or []:
                if x.get("convocatoria") == "07-23":
                    pct23[pid26(p["codigo"], P26)] += 100 * v23(x["votos"]) / max(valid23, 1)
                    seats23[pid26(p["codigo"], P26)] += v23(x["cargos"])
        ccaa = next((x["nombre"] for x in pm.get("padres") or [] if x.get("nivel") == 20), "")
        provs.append({"code": pm["codigo"], "name": pm["nombre"], "seats": pm["escrutinio"]["cargos"], "ccaa": ccaa,
                      "running": running, "official": official, "pct23": dict(pct23), "seats23": dict(seats23), "parl23": parl23,
                      "counted_pct": v(pm["escrutinio"]["porcMesasEscrutadas"])})
        si = len(provs) - 1
        for m in j["mapa"]:
            e = m.get("escrutinio") or {}
            a = (m.get("escrutinioAnt") or [{}])[0] or {}
            r26 = defaultdict(float)
            for p in e.get("partidos") or []:
                if p["codigo"] != "00":
                    r26[pid26(p["codigo"], P26)] += v(p["votos"])
            r23 = defaultdict(float)
            for p in a.get("partidos") or []:
                ag = P23.get(p["codigo"], {}).get("agrupacion", p["codigo"])
                r23["Q" + ag] += v23(p["votos"])
            cen23 = v23(a.get("censoNocheEscrutado"))
            tot23 = v23(a.get("votosTotales"))
            r23["BLANKNULL"] = v23(a.get("votosBlancos")) + v23(a.get("votosNulos"))
            r23["ABST"] = max(cen23 - tot23, 0)
            munis.append({"prov": si, "name": m["nombre"], "censo": m.get("censoNoche") or 0,
                          "censo_counted": v(e.get("censoNocheEscrutado")),
                          "blank": v(e.get("votosBlancos")), "null": v(e.get("votosNulos")),
                          "r26": dict(r26), "r23": dict(r23), "cen23": cen23})
    return home, provs, munis


def design(munis, provs, use_size=True):
    """Build X (2023 composition per elector) and the party list."""
    tot23 = defaultdict(float)
    for m in munis:
        for k, x in m["r23"].items():
            tot23[k] += x
    big = sorted(k for k, x in tot23.items() if x >= 60000 or k in ("BLANKNULL", "ABST"))
    cols = big + ["QOTHER"]
    ci = {k: i for i, k in enumerate(cols)}
    X = np.zeros((len(munis), len(cols)))
    for i, m in enumerate(munis):
        for k, x in m["r23"].items():
            X[i, ci.get(k, ci["QOTHER"])] += x
    s = X.sum(1, keepdims=True)
    # municipalities without a 2023 row: use their province mean
    prov = np.array([m["prov"] for m in munis])
    Xn = np.divide(X, s, out=np.zeros_like(X), where=s > 0)
    for p in np.unique(prov):
        idx = prov == p
        good = idx & (s[:, 0] > 0)
        if good.any():
            mean = (X[good].sum(0) / X[good].sum())
            Xn[idx & (s[:, 0] == 0)] = mean
    cen = np.array([max(m["censo"], 10) for m in munis], float)
    z = (np.log10(cen) - 3.5) / 1.5
    if use_size:  # extrapolates wildly while only tiny towns are counted; enabled from 3% of census
        Xn = np.hstack([Xn, 0.05 * np.clip(z, 0, None)[:, None], 0.05 * np.clip(-z, 0, None)[:, None],
                        0.05 * np.ones((len(munis), 1))])
        cols = cols + ["SIZE_UP", "SIZE_DOWN", "CONST"]
    parties = sorted({p for pr in provs for p in pr["running"]})
    parties.append("BLANK")
    return Xn, cols, parties


def fit(X, Y, w, run_mask):
    """NNLS per party on counted rows where it runs. Returns B (q x p)."""
    nq, npar = X.shape[1], Y.shape[1]
    B = np.zeros((nq, npar))
    sw = np.sqrt(w)
    for j in range(npar):
        rows = (w > 0) & run_mask[:, j]
        if rows.sum() < 3:
            continue
        B[:, j], _ = nnls(X[rows] * sw[rows, None], Y[rows, j] * sw[rows])
    return B


def prov_effects(X, Y, w, B, prov, nprov, run_mask):
    R = (Y - X @ B) * run_mask
    D = np.zeros((nprov, Y.shape[1]))
    for s in range(nprov):
        idx = prov == s
        ws = w[idx]
        D[s] = (ws[:, None] * R[idx]).sum(0) / (ws.sum() + SHRINK_K)
    return D


def project_point(X, Y, w, f, censo, counted_votes, prov, nprov, run_mask, B=None):
    if B is None:
        B = fit(X, Y, w, run_mask)
    D = prov_effects(X, Y, w, B, prov, nprov, run_mask)
    pred = np.clip(X @ B + D[prov], 0, None) * run_mask
    own = f / (f + BLEND_K)
    rate = np.where(f[:, None] > 0, own[:, None] * Y + (1 - own[:, None]) * pred, pred)
    pending = np.clip(censo - censo * f, 0, None)
    return counted_votes, rate, pending, B


def dhondt(votes, seats, valid_total):
    """votes: (n_sims, n_parties) -> seats (n_sims, n_parties). 3% threshold over valid."""
    ok = votes >= 0.03 * valid_total[:, None]
    vv = np.where(ok, votes, 0.0)
    q = vv[:, :, None] / np.arange(1, seats + 1)[None, None, :]
    flat = q.reshape(q.shape[0], -1)
    top = np.argpartition(-flat, seats - 1, axis=1)[:, :seats]
    party = top // seats
    out = np.zeros_like(votes, dtype=int)
    for k in range(seats):
        np.add.at(out, (np.arange(votes.shape[0]), party[:, k]), 1)
    return out


def last_seat(votes, seats, names):
    ok = votes >= 0.03 * votes.sum()
    vv = np.where(ok, votes, 0.0)
    q = [(vv[j] / d, j) for j in range(len(vv)) for d in range(1, seats + 1)]
    q.sort(reverse=True)
    lq, lp = q[seats - 1]
    alloc = np.zeros(len(vv), int)
    for _, j in q[:seats]:
        alloc[j] += 1
    best = None
    for j in range(len(vv)):
        if j == lp or votes[j] <= 0:
            continue
        need = lq * (alloc[j] + 1) - votes[j]
        if not ok[j]:
            need = max(need, 0.03 * votes.sum() - votes[j])
        if best is None or need < best[0]:
            best = (need, j)
    if best is None:
        return None
    return {"last_party": names[lp], "next_party": names[best[1]], "margin_votes": int(max(best[0], 0))}


def run(src, n_sims=400, seed=1, now=None):
    P = load_party_maps()
    home, provs, munis = load(src, P)
    _cc = sum(m["censo_counted"] for m in munis) / max(sum(m["censo"] for m in munis), 1)
    X, cols, parties = design(munis, provs, use_size=_cc >= 0.03)
    pi = {p: i for i, p in enumerate(parties)}
    n, npar, nprov = len(munis), len(parties), len(provs)
    prov = np.array([m["prov"] for m in munis])
    censo = np.array([m["censo"] for m in munis], float)
    cc = np.array([m["censo_counted"] for m in munis], float)
    f = np.clip(np.divide(cc, censo, out=np.zeros(n), where=censo > 0), 0, 1)
    V = np.zeros((n, npar))
    for i, m in enumerate(munis):
        for k, x in m["r26"].items():
            V[i, pi[k]] += x
        V[i, pi["BLANK"]] = m["blank"]
    Y = np.divide(V, cc[:, None], out=np.zeros_like(V), where=cc[:, None] > 0)
    run_mask = np.zeros((n, npar), bool)
    for s, pr in enumerate(provs):
        idx = prov == s
        for p in pr["running"]:
            run_mask[idx, pi[p]] = True
    run_mask[:, pi["BLANK"]] = True
    w = cc.copy()
    counted_share = cc.sum() / censo.sum()
    infl = 1 + 3 * (1 - counted_share) ** 8

    result_status = "pre" if cc.sum() == 0 else ("final" if counted_share > 0.999 else "live")
    out = {"updated": now or datetime.now(ZoneInfo("Europe/Madrid")).strftime("%Y-%m-%d %H:%M"),
           "counted_pct": round(v(home["escrutinio"]["porcMesasEscrutadas"]), 2),
           "census_counted_pct": round(100 * counted_share, 2),
           "majority": 176, "total_seats": 350, "n_sims": n_sims, "status": result_status}
    ant = home["escrutinioAnt"][0]
    out["turnout_2023"] = ant["participacion"]["pro"]
    nat_official = defaultdict(int)
    for pr in provs:
        for k, s in pr["official"].items():
            nat_official[k] += s
    # national 2023 reference per 2026 id
    P26 = P["p26"]
    ref23 = defaultdict(lambda: [0, 0])
    for p in home["escrutinio"]["partidos"]:
        if p["codigo"] == "00":
            continue
        for x in p.get("partidosEnfrentamiento") or []:
            if x.get("convocatoria") == "07-23":
                ref23[pid26(p["codigo"], P26)][0] += v23(x["votos"])
                ref23[pid26(p["codigo"], P26)][1] += v23(x["cargos"])
    valid23 = v23(ant["votosValidos"])

    if result_status == "pre":
        # pending: structure only (no projected or partial numbers), so the page can draw every
        # section as "pendiente" until the first results arrive
        out.update({"turnout_partial": None, "turnout_proj": None, "parties": [], "blocs": [], "sims": None,
                    "p_first": None})
        out["provinces"] = [{"code": pr["code"], "name": pr["name"], "ccaa": pr["ccaa"], "seats": pr["seats"],
                             "counted_pct": 0, "parties": [], "closest_seat": None, "p_modal": None,
                             "parl_2023": pr["parl23"]} for pr in provs]
        groups = defaultdict(list)
        for pr in provs:
            groups[pr["ccaa"]].append(pr)
        out["ccaa"] = sorted([{"name": k, "seats": sum(x["seats"] for x in g), "provinces": [x["code"] for x in g],
                               "parties": []} for k, g in groups.items()], key=lambda r: -r["seats"])
        out["turnout_avances"] = turnout_block(home)
        out["senate"] = senate_block(src, P)
        out["summary"] = summary_block(home)
        out["parl_2023"] = parl_2023(home, P)
        return out, {"munis": export_munis(munis, provs, P)}

    counted_votes, rate, pending, B = project_point(X, Y, w, f, censo, V, prov, nprov, run_mask)
    point = counted_votes + pending[:, None] * rate
    rng = np.random.default_rng(seed)
    # simulations
    sims_prov = np.zeros((n_sims, nprov, npar))
    n_boot = min(n_sims, 120)
    boot_rates = []
    groups = [np.where((prov == s) & (w > 0))[0] for s in range(nprov)]
    for b in range(n_boot):
        wb = np.zeros(n)
        for g in groups:
            if len(g):
                pick = rng.choice(g, len(g))
                np.add.at(wb, pick, w[pick])
        Bb = fit(X, Y, wb, run_mask)
        _, rb, _, _ = project_point(X, Y, wb, f, censo, V, prov, nprov, run_mask, B=Bb)
        # observed rows keep their own data, so re-blend with original Y for counted munis
        boot_rates.append(rb)
    for k in range(n_sims):
        rb = boot_rates[k % n_boot]
        eps_nat = rng.normal(0, SD_NAT * infl, npar)
        eps_prov = rng.normal(0, SD_PROV * infl, (nprov, npar))
        mult = np.clip(1 + eps_nat[None, :] + eps_prov[prov], 0.2, None)
        sim = counted_votes + pending[:, None] * rb * mult
        np.add.at(sims_prov[k], prov, sim)
    point_prov = np.zeros((nprov, npar))
    np.add.at(point_prov, prov, point)
    partial_prov = np.zeros((nprov, npar))
    np.add.at(partial_prov, prov, counted_votes)

    seats_sims = np.zeros((n_sims, npar), int)
    prov_seat_sims = []
    blank_i = pi["BLANK"]
    for s, pr in enumerate(provs):
        vv = sims_prov[:, s, :].copy()
        valid = vv.sum(1)
        vv[:, blank_i] = 0
        st = dhondt(vv, pr["seats"], valid)
        seats_sims += st
        prov_seat_sims.append(st)

    def pct(a, tot):
        return round(100 * a / tot, 2) if tot > 0 else 0.0

    nat_point = point.sum(0)
    valid_point = nat_point.sum()
    nat_partial = counted_votes.sum(0)
    valid_partial = nat_partial.sum()
    nat_sims = sims_prov.sum(1)
    valid_sims = nat_sims.sum(1)
    votes_cast_partial = valid_partial + sum(m["null"] for m in munis)
    out["turnout_partial"] = round(100 * votes_cast_partial / cc.sum(), 2)
    out["turnout_proj"] = round(100 * (valid_point + sum(m["null"] for m in munis) / max(counted_share, 1e-9)) / censo.sum(), 2)

    parties_out = []
    for p in parties:
        if p == "BLANK":
            continue
        j = pi[p]
        ss = seats_sims[:, j]
        ps = 100 * nat_sims[:, j] / valid_sims
        if ss.max() == 0 and pct(nat_point[j], valid_point) < 0.5 and nat_official.get(p, 0) == 0:
            continue
        hist = np.bincount(ss)
        dist = {str(k): round(c / n_sims, 4) for k, c in enumerate(hist) if c}
        parties_out.append({
            "id": p, "name": NAMES.get(p, P26.get(p[1:], {}).get("siglas", p) if p.startswith("A") else p),
            "color": party_color(p, P26),
            "votes": int(nat_partial[j]), "pct_partial": pct(nat_partial[j], valid_partial),
            "pct_proj": pct(nat_point[j], valid_point),
            "pct_lo": round(float(np.percentile(ps, 5)), 2), "pct_hi": round(float(np.percentile(ps, 95)), 2),
            "pct_2023": round(100 * ref23[p][0] / valid23, 2) if p in ref23 else None,
            "seats_official": nat_official.get(p, 0),
            "seats_proj": int(np.median(ss)), "seats_mean": round(float(ss.mean()), 1),
            "seats_lo": int(np.percentile(ss, 5)), "seats_hi": int(np.percentile(ss, 95)),
            "seats_2023": ref23[p][1] if p in ref23 else None,
            "seat_dist": dist})
    parties_out.sort(key=lambda r: (-r["seats_mean"], -r["pct_proj"]))
    out["parties"] = parties_out

    blocs = []
    for b in BLOCS:
        idx = [pi[p] for p in b["parties"] if p in pi]
        tot = seats_sims[:, idx].sum(1)
        blocs.append({**b, "seats_proj": int(np.median(tot)), "seats_lo": int(np.percentile(tot, 5)),
                      "seats_hi": int(np.percentile(tot, 95)), "p_majority": round(float((tot >= 176).mean()), 3)})
    out["blocs"] = blocs
    out["p_first"] = {p: round(float((seats_sims[:, pi[p]] > seats_sims[:, pi[q]]).mean()), 3)
                      for p, q in (("PP", "PSOE"), ("PSOE", "PP"))}

    provs_out = []
    modal_nat = np.zeros(npar, int)
    for s, pr in enumerate(provs):
        vp, vpart = point_prov[s], partial_prov[s]
        tp, tpart = vp.sum(), vpart.sum()
        st = prov_seat_sims[s]
        # central allocation: d'Hondt on the point projection (sums to the province's seats)
        vpt = vp.copy()
        vpt[blank_i] = 0
        modal = dhondt(vpt[None, :], pr["seats"], np.array([vp.sum()]))[0] if tp > 0 else np.zeros(npar, int)
        p_modal = float((st == modal[None, :]).all(1).mean())
        modal_nat[:] += modal
        rows = []
        for p in pr["running"]:
            j = pi[p]
            m = int(modal[j])
            row = {"id": p, "pct_partial": pct(vpart[j], tpart), "pct_proj": pct(vp[j], tp),
                   "pct_2023": round(pr["pct23"].get(p, 0), 2) if p in pr["pct23"] else None,
                   "seats_2023": pr["seats23"].get(p, 0),
                   "seats_official": pr["official"].get(p, 0), "seats_proj": int(np.median(st[:, j])),
                   "seats_modal": m,
                   "seats_lo": int(np.percentile(st[:, j], 5)), "seats_hi": int(np.percentile(st[:, j], 95)),
                   "p_up": round(float((st[:, j] > m).mean()), 3), "p_down": round(float((st[:, j] < m).mean()), 3),
                   "seat_dist": {str(k): round(c / len(st), 3) for k, c in enumerate(np.bincount(st[:, j])) if c}}
            if row["pct_proj"] >= 1 or row["seats_hi"] > 0 or row["seats_official"] > 0:
                rows.append(row)
        rows.sort(key=lambda r: -r["pct_proj"])
        vpp = vp.copy()
        vpp[blank_i] = 0
        ls = last_seat(vpp, pr["seats"], parties) if tp > 0 else None
        provs_out.append({"code": pr["code"], "name": pr["name"], "ccaa": pr["ccaa"], "seats": pr["seats"],
                          "counted_pct": pr["counted_pct"], "parties": rows, "closest_seat": ls,
                          "p_modal": round(p_modal, 3)})
    out["provinces"] = provs_out
    # seats of the most likely allocation in each province, summed (adds up to 350)
    # it is THE central figure everywhere (table, hemicycle, blocs), so the page shows one number per party
    for r in out["parties"]:
        r["seats_modal_sum"] = int(modal_nat[pi[r["id"]]])
        r["seats_proj"] = r["seats_modal_sum"]
        r["seats_lo"], r["seats_hi"] = min(r["seats_lo"], r["seats_proj"]), max(r["seats_hi"], r["seats_proj"])
    for b in out["blocs"]:
        b["seats_proj"] = int(sum(modal_nat[pi[p]] for p in b["parties"] if p in pi))
        b["seats_lo"], b["seats_hi"] = min(b["seats_lo"], b["seats_proj"]), max(b["seats_hi"], b["seats_proj"])
    out["parties"].sort(key=lambda r: (-r["seats_proj"], -r["pct_proj"]))
    # joint simulations for the coalition calculator
    keep = [p for p in parties if p != "BLANK" and (seats_sims[:, pi[p]].max() > 0 or nat_official.get(p, 0) > 0)]
    out["sims"] = {"parties": keep, "rows": seats_sims[:, [pi[p] for p in keep]].tolist()}
    out["ccaa"] = ccaa_block(provs, prov_seat_sims, parties, provs_out)
    out["turnout_avances"] = turnout_block(home)
    out["senate"] = senate_block(src, P)
    out["summary"] = summary_block(home)
    out["parl_2023"] = parl_2023(home, P)
    for po, pr in zip(out["provinces"], provs):
        po["parl_2023"] = pr["parl23"]
    return out, {"B": B, "cols": cols, "parties": parties, "munis": export_munis(munis, provs, P)}


def parl_rows(partidos, P23):
    """2023 seats by 2023 party (as they were: Sumar, ERC, ...), for the '2023' views."""
    d = {}
    for p in partidos or []:
        info = P23.get(p["codigo"], {})
        ag = info.get("agrupacion", p["codigo"])
        top = P23.get(ag, info)
        r = d.setdefault(ag, {"id": top.get("siglas", ag), "color": top.get("color", "#999"), "seats": 0})
        r["seats"] += v23(p.get("cargos"))
    return sorted([r for r in d.values() if r["seats"]], key=lambda r: -r["seats"])


def parl_2023(home, P):
    return parl_rows(home["escrutinioAnt"][0].get("partidos"), P["p23"])


def summary_block(home):
    e, a = home["escrutinio"], home["escrutinioAnt"][0]
    keys = {"votantes": "votosTotales", "abstencion": "abstencion", "nulos": "votosNulos", "blancos": "votosBlancos"}
    pk = {"abstencion": "porcAbstencion", "nulos": "porcVotosNulos", "blancos": "porcVotosBlancos", "votantes": "participacion"}
    return {k: {"now": v(e.get(f)), "pct": v(e.get(pk[k])), "y2023": v(a.get(f)),
                "pct_2023": v(a.get(pk[k]))} for k, f in keys.items()}


def export_munis(munis, provs, P):
    """Compact per-municipality results for the search box."""
    out = []
    for m in munis:
        cc = m["censo_counted"]
        tot26 = sum(m["r26"].values()) + m["blank"]
        r = {k: round(100 * x / tot26, 1) for k, x in sorted(m["r26"].items(), key=lambda kv: -kv[1])[:8] if x > 0} if tot26 > 0 else {}
        v23s = {k: x for k, x in m["r23"].items() if k.startswith("Q")}
        tot23 = sum(v23s.values()) + max(m["r23"].get("BLANKNULL", 0), 0) * 0.45
        a = {}
        for k, x in sorted(v23s.items(), key=lambda kv: -kv[1])[:6]:
            ag = k[1:]
            a[P["p23"].get(ag, {}).get("siglas", ag)] = round(100 * x / tot23, 1) if tot23 else 0
        out.append({"n": m["name"], "p": provs[m["prov"]]["code"],
                    "c": round(100 * cc / m["censo"], 1) if m["censo"] else 0, "r": r, "a": a})
    return out


def ccaa_block(provs, prov_seat_sims, parties, provs_out):
    """Seats by autonomous community: central allocation summed, interval from the joint sims."""
    groups = defaultdict(list)
    for s, pr in enumerate(provs):
        groups[pr["ccaa"]].append(s)
    out = []
    for name, idx in groups.items():
        tot = sum(prov_seat_sims[s] for s in idx)
        rows = []
        for j, p in enumerate(parties):
            if p == "BLANK" or tot[:, j].max() == 0:
                continue
            modal = sum(next((q.get("seats_modal", 0) for q in provs_out[s]["parties"] if q["id"] == p), 0) for s in idx)
            s23 = sum(next((q.get("seats_2023", 0) for q in provs_out[s]["parties"] if q["id"] == p), 0) for s in idx)
            off = sum(next((q.get("seats_official", 0) for q in provs_out[s]["parties"] if q["id"] == p), 0) for s in idx)
            rows.append({"id": p, "seats_modal": modal, "seats_lo": int(np.percentile(tot[:, j], 5)),
                         "seats_hi": int(np.percentile(tot[:, j], 95)), "seats_2023": s23, "seats_official": off})
        rows.sort(key=lambda r: -r["seats_modal"])
        out.append({"name": name, "seats": sum(provs[s]["seats"] for s in idx),
                    "provinces": [provs[s]["code"] for s in idx], "parties": rows})
    out.sort(key=lambda r: -r["seats"])
    return out


def turnout_block(home):
    def av(a):
        return [{"hora": x["hora"], "pct": x["participacion"]["pro"],
                 "pct_2023": (x.get("avancesAnt") or [{}])[0].get("participacion", {}).get("pro")}
                for x in (a or {}).get("avances") or []]
    return av(home.get("avances"))


def senate_block(src, P):
    """Official provisional Senate count (no projection): seats per party now and in 2023."""
    f = Path(src) / "senate.json"
    if not f.exists():
        return None
    j = json.loads(f.read_text())
    S26, S23 = P.get("s26", {}), P.get("s23", {})

    def agg(parts, M):
        d = {}
        for p in parts or []:
            if p["codigo"] == "00":
                continue
            info = M.get(p["codigo"], {})
            ag = info.get("agrupacion", p["codigo"])
            key = info.get("siglas", ag)
            agi = M.get(ag, info)
            r = d.setdefault(ag, {"id": agi.get("siglas", key), "color": agi.get("color", "#999"), "seats": 0})
            r["seats"] += v(p["cargos"]) or 0
        short = {"IZQUIERDAS POR LA INDEPENDENCIA": "ERC-Bildu", "JxCAT - JUNTS": "Junts", "U.P.N.": "UPN",
                 "EAJ-PNV": "PNV", "A.H.I.": "AHI", "PSOE-SUMAR-EUIB-ARA EIVISSA": "PSOE-Sumar (Eivissa)",
                 "B.N.G.": "BNG", "EH Bildu": "Bildu", "EH BILDU": "Bildu"}
        for r in d.values():
            r["id"] = short.get(r["id"], r["id"])
        return sorted([r for r in d.values() if r["seats"]], key=lambda r: -r["seats"])
    e = j["escrutinio"]
    ant = (j.get("escrutinioAnt") or [{}])[0]
    return {"total": e["cargos"], "counted_pct": v(e["porcMesasEscrutadas"]),
            "parties": agg(e["partidos"], S26),
            "parties_2023": [{**r, "seats": r["seats"]} for r in agg(
                [{**p, "cargos": {"pro": v23(p["cargos"])}} for p in ant.get("partidos") or []], S23)]}


def party_color(p, P26):
    fixed = {"PP": "#0556a1", "PSOE": "#e11318", "VOX": "#1EC118", "FA": "#B8D856", "PODEMOS": "#8A64E9",
             "SALF": "#9D4F2A", "ERC": "#FF4D5A", "JUNTS": "#00C5B3", "BILDU": "#8CB500", "PNV": "#288a59",
             "BNG": "#76b2e1", "CC": "#E8C900", "COMPROMIS": "#F15722", "UPN": "#033a6b", "ALHORA": "#FF6D82",
             "NC": "#9fbf3a", "ADELANTE": "#24C87F", "TERUEL": "#01653F", "PACMA": "#8DA000", "SORIAYA": "#b09481"}
    if p in fixed:
        return fixed[p]
    return P26.get(p[1:], {}).get("color", "#999999")


def history_point(out):
    return {"t": out["updated"][-5:], "counted_pct": out["counted_pct"],
            "seats": {r["id"]: r["seats_proj"] for r in out["parties"]},
            "lo": {r["id"]: r["seats_lo"] for r in out["parties"]},
            "hi": {r["id"]: r["seats_hi"] for r in out["parties"]},
            "pct": {r["id"]: r["pct_proj"] for r in out["parties"]}}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(ROOT / "data" / "raw" / "latest"))
    ap.add_argument("--out", default=str(ROOT / "data" / "out"))
    ap.add_argument("--sims", type=int, default=400)
    a = ap.parse_args()
    t0 = time.time()
    out, _ = run(Path(a.src), a.sims)
    od = Path(a.out)
    od.mkdir(parents=True, exist_ok=True)
    (od / "data.json").write_text(json.dumps(out, ensure_ascii=False))
    hf = od / "history.json"
    hist = json.loads(hf.read_text()) if hf.exists() else []
    if out["status"] != "pre":
        hp = history_point(out)
        if not hist or hist[-1]["counted_pct"] != hp["counted_pct"]:
            hist.append(hp)
        hf.write_text(json.dumps(hist, ensure_ascii=False))
    print(f"{out['status']} · escrutado {out['counted_pct']}% · {time.time()-t0:.1f}s · " +
          ", ".join(f"{r['id']} {r['seats_proj']} [{r['seats_lo']}-{r['seats_hi']}]" for r in out.get("parties", [])[:8]))
