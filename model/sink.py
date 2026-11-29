"""Local sink: the collector tab in Chrome POSTs API responses here; they are saved under data/raw/.

POST /save?name=<file>  body=JSON text  ->  data/raw/<timestamp-dir>/<file>.json (atomic)
Also keeps data/raw/latest/<file>.json updated (the model reads from there).
"""
import json, os, re, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
LATEST = RAW / "latest"
LATEST.mkdir(parents=True, exist_ok=True)
LOG = ROOT / "logs" / "sink.log"
LOG.parent.mkdir(exist_ok=True)
SAFE = re.compile(r"^[A-Za-z0-9_.-]{1,80}$")


def log(msg):
    with open(LOG, "a") as f:
        f.write(time.strftime("%H:%M:%S ") + msg + "\n")


class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "https://resultados.29neleccionesgenerales.es")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def do_GET(self):
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b"ok")

    def do_POST(self):
        q = parse_qs(urlparse(self.path).query)
        name = (q.get("name") or [""])[0]
        n = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(n)
        if not SAFE.match(name):
            self.send_response(400); self._cors(); self.end_headers(); return
        try:
            json.loads(body)
        except Exception:
            log(f"bad json {name} ({n} B)")
            self.send_response(422); self._cors(); self.end_headers(); return
        stamp = time.strftime("%Y%m%d-%H%M")
        d = RAW / stamp
        d.mkdir(exist_ok=True)
        for target in (d / f"{name}.json", LATEST / f"{name}.json"):
            tmp = target.with_suffix(".tmp")
            tmp.write_bytes(body)
            os.replace(tmp, target)
        (LATEST / "_last_save").write_text(f"{time.time()} {name}")
        log(f"saved {name} {n} B")
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b"ok")

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
