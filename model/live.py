"""Live loop: collect changed provinces through Chrome -> project -> push data.json/history.json
to the `data` branch (worktree at ./site-data). The dashboard reads them from raw.githubusercontent.

Usage: uv run --with numpy --with scipy --with tqdm python model/live.py [--interval 120] [--no-push]
"""
import argparse, json, os, shutil, subprocess, sys, time
from pathlib import Path

sys.path.insert(0, os.path.expanduser("~/.claude/tools"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from claude_tqdm import tqdm  # noqa: E402
import collect  # noqa: E402
import project  # noqa: E402
import previa  # noqa: E402

ROOT = project.ROOT
OUT = ROOT / "data" / "out"
SITE = ROOT / "site-data"


def push(msg):
    files = [f for f in ("data.json", "history.json", "previa.json", "munis.json") if (OUT / f).exists()]
    for f in files:
        shutil.copy(OUT / f, SITE / f)
    g = ["git", "-C", str(SITE)]
    subprocess.run(g + ["add"] + files, check=True)
    r = subprocess.run(g + ["commit", "-q", "-m", msg], capture_output=True, text=True)
    if r.returncode == 0:
        subprocess.run(g + ["push", "-q", "origin", "data"], check=True, timeout=60)
        return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--interval", type=int, default=120)
    ap.add_argument("--sims", type=int, default=400)
    ap.add_argument("--no-push", action="store_true")
    ap.add_argument("--once", action="store_true")
    a = ap.parse_args()
    bar = tqdm(desc="29N en vivo", unit="ciclo", goal="proyección del Congreso cada ~2 min")
    bar.info(fuente="Interior vía Chrome", sims=a.sims, intervalo=f"{a.interval}s")
    last_munis = 0
    while True:
        t0 = time.time()
        try:
            bar.status("bajando datos")
            home = collect.cycle()
            bar.status("proyectando")
            out, aux = project.run(collect.LATEST, a.sims)
            if aux and aux.get("munis") is not None and (time.time() - last_munis > 300 or out["status"] == "final"):
                (OUT / "munis.json").write_text(json.dumps(aux["munis"], ensure_ascii=False, separators=(",", ":")))
                last_munis = time.time()
            if out["status"] == "pre":
                # before the count: the same page shows the poll forecast in the same schema
                polls = previa.load_polls()
                from datetime import date
                avg, n_firms = previa.average(polls, max(date.fromisoformat(r["end"]) for r in polls))
                fc = previa.forecast_data(avg)
                fc["polls_n_firms"] = n_firms
                (OUT / "forecast.json").write_text(json.dumps(fc, ensure_ascii=False))
                out = fc
            OUT.mkdir(parents=True, exist_ok=True)
            (OUT / "data.json").write_text(json.dumps(out, ensure_ascii=False))
            hf = OUT / "history.json"
            hist = json.loads(hf.read_text()) if hf.exists() else []
            if out["status"] == "forecast":
                hist = [{**project.history_point(out), "t": "Previa", "forecast": True}]
            else:
                if not hist or not hist[0].get("forecast"):
                    fcf = OUT / "forecast.json"
                    if fcf.exists():
                        hist = [{**project.history_point(json.loads(fcf.read_text())), "t": "Previa", "forecast": True}] + hist
                hp = project.history_point(out)
                if not hist or hist[-1]["counted_pct"] != hp["counted_pct"]:
                    hist.append(hp)
            hf.write_text(json.dumps(hist, ensure_ascii=False))
            try:
                (OUT / "previa.json").write_text(json.dumps(previa.build(), ensure_ascii=False))
            except Exception as e:
                collect.log(f"previa falló: {e!r}")
            top = ", ".join(f"{r['id']} {r['seats_proj']} [{r['seats_lo']}-{r['seats_hi']}]" for r in out.get("parties", [])[:5])
            pushed = False
            if not a.no_push:
                bar.status("publicando")
                pushed = push(f"Datos {time.strftime('%H:%M')} · {out['counted_pct']}%")
            bar.info(escrutado=f"{out['counted_pct']}%", publicado="sí" if pushed else "no")
            bar.log(f"{time.strftime('%H:%M')} {out['counted_pct']}% · {top or out['status']}")
            collect.log(f"proyección {out['status']} {out['counted_pct']}% · {top}")
        except Exception as e:
            bar.log(f"{time.strftime('%H:%M')} falló: {e}")
            collect.log(f"live falló: {e!r}")
        bar.update(1)
        if a.once:
            break
        bar.status("esperando")
        time.sleep(max(10, a.interval - (time.time() - t0)))


if __name__ == "__main__":
    main()
