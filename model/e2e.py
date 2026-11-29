"""End-to-end check of the live pipeline: the real current raw files (pending), then rehearsal
snapshots with growing counts, each through live.step() into dash/e2e/<n>/ (data.json,
history.json, munis.json), carrying history forward exactly like the live loop does.

Usage: uv run --with numpy --with scipy --with tqdm python model/e2e.py
"""
import json, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import live, project as M, rehearse as R  # noqa: E402

ROOT = M.ROOT
E2E = ROOT / "dash" / "e2e"
work = ROOT / "data" / "e2e_out"
shutil.rmtree(work, ignore_errors=True)
shutil.rmtree(E2E, ignore_errors=True)
home, provs, truth = R.build_truth(5)
steps = [("0-pre", ROOT / "data" / "raw" / "latest")]
for tau in (0.34, 0.42, 0.55, 0.7):
    d = ROOT / "data" / "rehearsal" / f"e2e{tau}"
    R.snapshot(home, provs, truth, tau, 5, d)
    shutil.copy(ROOT / "data" / "raw" / "latest" / "senate.json", d / "senate.json")
    steps.append((f"tau{tau}", d))
for i, (name, src) in enumerate(steps):
    out = live.step(src, work, 300, True)
    dst = E2E / str(i)
    dst.mkdir(parents=True)
    for f in ("data.json", "history.json", "munis.json"):
        shutil.copy(work / f, dst / f)
    hist = json.loads((work / "history.json").read_text())
    print(i, name, out["status"], out["counted_pct"], "history", len(hist),
          [(r["id"], r["seats_proj"]) for r in out.get("parties", [])[:4]],
          "provs", len(out["provinces"]), "nums in pre" if out["status"] == "pre" and out["parties"] else "")
