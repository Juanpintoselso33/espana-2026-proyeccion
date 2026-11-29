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


def step(src, out_dir, sims, write_munis):
    """One projection step from raw files in `src` to data.json/history.json/munis.json in `out_dir`.
    Before the count, data.json is the 'pre' document (structure only, no numbers): the page shows
    every section as pending. history.json starts with the first real count."""
    out, aux = project.run(src, sims)
    out_dir.mkdir(parents=True, exist_ok=True)
    if write_munis and aux and aux.get("munis") is not None:
        (out_dir / "munis.json").write_text(json.dumps(aux["munis"], ensure_ascii=False, separators=(",", ":")))
    (out_dir / "data.json").write_text(json.dumps(out, ensure_ascii=False))
    hf = out_dir / "history.json"
    hist = json.loads(hf.read_text()) if hf.exists() else []
    hist = [h for h in hist if not h.get("forecast")]
    if out["status"] == "pre":
        hist = []
    else:
        hp = project.history_point(out)
        if not hist or hist[-1]["counted_pct"] != hp["counted_pct"]:
            hist.append(hp)
    hf.write_text(json.dumps(hist, ensure_ascii=False))
    return out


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
    last_status = None
    while True:
        t0 = time.time()
        try:
            bar.status("bajando datos")
            collect.cycle()
            bar.status("proyectando")
            due = time.time() - last_munis > 300 or last_status in (None, "pre")
            out = step(collect.LATEST, OUT, a.sims, due)
            if due:
                last_munis = time.time()
            last_status = out["status"]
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
