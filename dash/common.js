/* Shared by index.html (app.js) and previa.html (previa.js): data location + polling interval. */
const DATA_BASE = location.hostname.endsWith('github.io')
  ? 'https://raw.githubusercontent.com/Juanpintoselso33/espana-2026-proyeccion/data/'
  : './';
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const QS = new URLSearchParams(location.search);
// Test-only overrides, honoured on localhost only: ?base=<path>/ and ?poll=<ms>.
const POLL_MS = (LOCAL && +QS.get('poll') >= 1000) ? +QS.get('poll') : 90000;
const GH_REPO = 'Juanpintoselso33/espana-2026-proyeccion';
// raw.githubusercontent caches branch URLs ~5 min; commit-pinned URLs are fresh. Resolve the
// latest commit of the `data` branch (GitHub API, 60 req/h per visitor) and fall back to the branch.
async function dataBase() {
  if (LOCAL && QS.get('base')) { const b = QS.get('base'); return b.endsWith('/') ? b : b + '/'; }
  if (DATA_BASE === './') return DATA_BASE;
  try {
    const r = await fetch(`https://api.github.com/repos/${GH_REPO}/commits/data`, { headers: { Accept: 'application/vnd.github.sha' }, cache: 'no-store' });
    if (r.ok) { const sha = (await r.text()).trim(); if (/^[0-9a-f]{40}$/.test(sha)) return `https://raw.githubusercontent.com/${GH_REPO}/${sha}/`; }
  } catch (e) { /* fall through */ }
  return DATA_BASE;
}

