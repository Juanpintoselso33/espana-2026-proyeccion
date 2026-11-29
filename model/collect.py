"""Collector: pulls the Interior results API through Juan's Chrome (the site sits behind a bot
check that plain HTTP clients fail), via AppleScript `execute javascript` on the 29N tab only.

Each cycle:
  1. getHome/2 (national + 52 provinces). Saved as data/raw/latest/home.json.
  2. For every province whose escrutinio `envio` counter changed, getScopeData at municipal
     level (90). Saved as data/raw/latest/prov_<code>.json.
Snapshots of home.json are kept per cycle in data/raw/<stamp>/.

Usage: python3 model/collect.py [--once] [--interval 60] [--all]
"""
import argparse, json, os, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
LATEST = RAW / "latest"
LATEST.mkdir(parents=True, exist_ok=True)
LOG = ROOT / "logs" / "collect.log"
HOST = "resultados.29neleccionesgenerales.es"
API = "/backend-difu/scope/data/"

FIND_TAB = f'''
on run argv
  set js to item 1 of argv
  tell application "Google Chrome"
    repeat with w in windows
      repeat with t in tabs of w
        if URL of t starts with "https://{HOST}" then
          return execute t javascript js
        end if
      end repeat
    end repeat
  end tell
  return "NOTAB"
end run
'''


def log(msg):
    line = time.strftime("%H:%M:%S ") + msg
    print(line, flush=True)
    with open(LOG, "a") as f:
        f.write(line + "\n")


def js(code):
    r = subprocess.run(["osascript", "-e", FIND_TAB, code], capture_output=True, text=True, timeout=60)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:300])
    out = r.stdout.rstrip("\n")
    if out == "NOTAB":
        raise RuntimeError("no 29N tab open in Chrome")
    return out


def fetch(path, key):
    """Start an async fetch in the page, then poll until it lands; return the text."""
    js(f"window.__es=window.__es||{{}};window.__es['{key}']=null;"
       f"fetch('{path}',{{cache:'no-store'}}).then(r=>r.ok?r.text():('ERR'+r.status)).then(t=>window.__es['{key}']=t)"
       f".catch(e=>window.__es['{key}']='ERRX'+e.message);'started'")
    for _ in range(120):
        time.sleep(0.5)
        n = js(f"String(window.__es['{key}']===null?-1:window.__es['{key}'].length)")
        if n != "-1":
            break
    else:
        raise RuntimeError(f"timeout {path}")
    size = int(n)
    parts, step = [], 400_000
    for off in range(0, size, step):
        parts.append(js(f"window.__es['{key}'].substr({off},{step})"))
    js(f"delete window.__es['{key}'];'ok'")
    text = "".join(parts)
    if text.startswith("ERR"):
        raise RuntimeError(f"{path}: {text[:40]}")
    json.loads(text)
    return text


def save(name, text, stamp_dir=None):
    for target in [LATEST / f"{name}.json"] + ([stamp_dir / f"{name}.json"] if stamp_dir else []):
        tmp = target.with_suffix(".tmp")
        tmp.write_text(text, encoding="utf-8")
        os.replace(tmp, target)


def cycle(force_all=False):
    stamp_dir = RAW / time.strftime("%Y%m%d-%H%M%S")
    stamp_dir.mkdir(exist_ok=True)
    home_txt = fetch(API + "getHome/2", "home")
    home = json.loads(home_txt)
    save("home", home_txt, stamp_dir)
    state_f = LATEST / "_envios.json"
    prev = json.loads(state_f.read_text()) if state_f.exists() else {}
    changed = []
    for p in home["mapa"]:
        env = (p.get("escrutinio") or {}).get("envio", 0)
        if force_all or prev.get(p["codigo"]) != env or not (LATEST / f"prov_{p['codigo']}.json").exists():
            changed.append((p, env))
    nat = home["escrutinio"]
    log(f"home ok · escrutado {nat['porcMesasEscrutadas']['pro']}% · {len(changed)} provincias a bajar")
    try:
        save("senate", fetch(API + "getHome/3", "sen"), stamp_dir)
    except Exception as e:
        log(f"  senado: falló ({e})")
    for p, env in changed:
        sid = p["id"]["scopeId"]
        try:
            txt = fetch(f"{API}getScopeData/{sid}/1/2/1/1/90", "p" + p["codigo"])
        except Exception as e:
            log(f"  {p['nombre']}: falló ({e})")
            continue
        save(f"prov_{p['codigo']}", txt, stamp_dir)
        prev[p["codigo"]] = env
        state_f.write_text(json.dumps(prev))
        time.sleep(0.3)
    return home


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--interval", type=int, default=60)
    a = ap.parse_args()
    first = True
    while True:
        try:
            cycle(force_all=a.all and first)
        except Exception as e:
            log(f"ciclo falló: {e}")
        first = False
        if a.once:
            break
        time.sleep(a.interval)
