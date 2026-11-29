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


_PW = None  # Playwright page, used instead of AppleScript when COLLECT_BACKEND=playwright (Windows)


def _pw_page():
    global _PW
    if _PW is None:
        from playwright.sync_api import sync_playwright
        pw = sync_playwright().start()
        ctx = pw.chromium.launch_persistent_context(str(ROOT / "data" / "pw-profile"), channel="chrome",
                                                    headless=False, viewport={"width": 1200, "height": 800})
        _PW = ctx.pages[0] if ctx.pages else ctx.new_page()
        _PW.goto(f"https://{HOST}/", wait_until="domcontentloaded", timeout=60000)
        time.sleep(8)
    return _PW


def _pw_fetch(path):
    page = _pw_page()
    return page.evaluate(
        "p => fetch(p,{cache:'no-store'}).then(r=>(r.status==200&&(r.headers.get('content-type')||'').includes('json'))"
        "?r.text():('ERR'+r.status)).catch(e=>'ERRX'+e.message)", path)


def _check(path, text):
    if text.startswith("ERR"):
        raise RuntimeError(f"{path}: {text[:40]}")
    try:
        json.loads(text)
    except ValueError as e:  # empty or truncated body: treat like a bot challenge so the tab gets reloaded
        raise RuntimeError(f"ERRjson {path}: {e}; {len(text)} bytes")
    return text


def fetch(path, key):
    """Start an async fetch in the page, then poll until it lands; return the text."""
    if os.environ.get("COLLECT_BACKEND") == "playwright":
        return _check(path, _pw_fetch(path))
    js(f"window.__es=window.__es||{{}};window.__es['{key}']=null;"
       f"fetch('{path}',{{cache:'no-store'}}).then(r=>(r.status==200&&(r.headers.get('content-type')||'').includes('json'))?r.text():('ERR'+r.status)).then(t=>window.__es['{key}']=t)"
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
    return _check(path, "".join(parts))


def fetch_retry(path, key):
    """The site's bot check expires after a while and answers 202/html; reloading the tab renews it."""
    try:
        return fetch(path, key)
    except RuntimeError as e:
        if "ERR" not in str(e) and "timeout" not in str(e):
            raise
        log(f"  desafío anti-bot ({e}); recargo la pestaña")
        if os.environ.get("COLLECT_BACKEND") == "playwright":
            _pw_page().reload(wait_until="domcontentloaded", timeout=60000)
        else:
            js("location.reload();'ok'")
        time.sleep(15)
        return fetch(path, key)


def save(name, text, stamp_dir=None):
    for target in [LATEST / f"{name}.json"] + ([stamp_dir / f"{name}.json"] if stamp_dir else []):
        tmp = target.with_suffix(".tmp")
        tmp.write_text(text, encoding="utf-8")
        os.replace(tmp, target)


def cycle(force_all=False):
    stamp_dir = RAW / time.strftime("%Y%m%d-%H%M%S")
    stamp_dir.mkdir(exist_ok=True)
    home_txt = fetch_retry(API + "getHome/2", "home")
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
        save("senate", fetch_retry(API + "getHome/3", "sen"), stamp_dir)
    except Exception as e:
        log(f"  senado: falló ({e})")
    for p, env in changed:
        sid = p["id"]["scopeId"]
        try:
            txt = fetch_retry(f"{API}getScopeData/{sid}/1/2/1/1/90", "p" + p["codigo"])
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
