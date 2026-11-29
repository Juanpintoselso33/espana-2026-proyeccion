/* Spain 2026 general election - live projection dashboard. No build step, no CDNs. */
const DATA_BASE = location.hostname.endsWith('github.io')
  ? 'https://raw.githubusercontent.com/Juanpintoselso33/espana-2026-proyeccion/data/'
  : './';
const POLL_MS = 90000;
const GH_REPO = 'Juanpintoselso33/espana-2026-proyeccion';
// raw.githubusercontent caches branch URLs ~5 min; commit-pinned URLs are fresh. Resolve the
// latest commit of the `data` branch (GitHub API, 60 req/h per visitor) and fall back to the branch.
async function dataBase() {
  if (DATA_BASE === './') return DATA_BASE;
  try {
    const r = await fetch(`https://api.github.com/repos/${GH_REPO}/commits/data`, { headers: { Accept: 'application/vnd.github.sha' }, cache: 'no-store' });
    if (r.ok) { const sha = (await r.text()).trim(); if (/^[0-9a-f]{40}$/.test(sha)) return `https://raw.githubusercontent.com/${GH_REPO}/${sha}/`; }
  } catch (e) { /* fall through */ }
  return DATA_BASE;
}

/* Left-to-right ideological order; unknown ids go where "*" is. */
const ORDER = ['PODEMOS','FA','COMPROMIS','BILDU','ERC','BNG','PSOE','PNV','JUNTS','CC','*','UPN','PP','SALF','VOX'];
const SMALL_WORDS = ['de','del','la','las','los','el','y','i'];

const I18N = {
  es: {
    brand: 'Generales 29N', title: 'Elecciones generales 29N · Proyección en vivo',
    nav_hemi: 'Hemiciclo', nav_seats: 'Escaños', nav_blocs: 'Bloques', nav_hist: 'Evolución', nav_map: 'Mapa', nav_method: 'Metodología',
    updated: 'Actualizado', tz: 'hora de Madrid', counted: 'Mesas escrutadas', census_counted: 'Censo escrutado:',
    turnout: 'Participación', partial: 'parcial', projected: 'proyectada',
    hemi_h: 'Congreso proyectado', hemi_p: 'Escaños (mediana de las simulaciones) en orden ideológico de izquierda a derecha. La línea marca el escaño 176.',
    hemi_c: 'escaños', hemi_maj: 'mayoría 176',
    seats_h: 'Escaños', seats_p: 'Proyección con intervalo del 90 %, recuento oficial provisional hoy y 2023.',
    votes_h: 'Voto', votes_p: 'Porcentaje sobre voto válido: recuento parcial, proyección final (intervalo 90 %) y 2023.',
    th_party: 'Partido', th_proj: 'Proyección', th_range: 'Intervalo 90 %', th_off: 'Oficial hoy', th_2023: '2023', th_delta: 'Dif.',
    th_part: 'Parcial', th_projv: 'Proyectado', th_ci: 'Intervalo', th_prov: 'Provisional',
    blocs_h: 'Bloques y mayoría', p_maj: 'probabilidad de mayoría absoluta (≥176)', seats_word: 'escaños', majority: 'Mayoría',
    dist_h: 'Distribución de escaños', dist_p: 'Probabilidad de cada resultado en las simulaciones. Elegí un partido.', dist_y: 'Probabilidad',
    hist_h: 'Evolución de la proyección', hist_p: 'Mediana y banda del 90 % a medida que avanza el escrutinio.',
    hist_seats: 'Escaños', hist_pct: 'Voto %', hist_med: 'mediana',
    map_h: 'Mapa por provincias', map_p: 'Color: partido que lidera la proyección. Opacidad: porcentaje escrutado. Tocá una provincia.',
    map_leader: 'lidera', map_none: 'sin datos', prov_select: 'Elegir provincia…',
    seats_of: 'escaños', counted_in: 'escrutado', proj_seats: 'Proyección', off_seats: 'Oficial hoy',
    last_seat: 'Último escaño', vs: 'frente a', by: 'por', votes_word: 'votos',
    pre_banner: 'Esperando los primeros resultados a las 21:00 (hora de Madrid).',
    pre_empty: 'Aún no hay recuento.',
    live_ok: 'En vivo', live_err: 'Sin conexión; datos de', live_final: 'Resultado final', live_pre: 'Pendiente',
    method_h: 'Metodología',
    method_p: 'Los datos son los resultados provisionales del Ministerio del Interior por municipio. Para estimar el voto pendiente se ajusta una regresión ecológica del voto 2026 sobre la composición del voto de 2023 en cada municipio, usando los municipios ya escrutados e incluyendo el tamaño del municipio y efectos por provincia. El voto que falta se proyecta con ese modelo y se agrega por provincia. Se realizan cientos de simulaciones que reparten los escaños con la regla D\'Hondt y un umbral del 3 % en cada provincia; los intervalos son del 90 %.',
    method_note: 'Los resultados provisionales no incluyen el voto CERA (residentes en el extranjero), cuyo escrutinio es posterior y puede mover algún escaño.',
    foot: 'Proyección estadística, no es un resultado oficial. Se actualiza cada 90 segundos.'
  },
  en: {
    brand: 'Spain 29N', title: 'Spain general election · Live projection',
    nav_hemi: 'Hemicycle', nav_seats: 'Seats', nav_blocs: 'Blocs', nav_hist: 'Trend', nav_map: 'Map', nav_method: 'Method',
    updated: 'Updated', tz: 'Madrid time', counted: 'Polling stations counted', census_counted: 'Electorate counted:',
    turnout: 'Turnout', partial: 'partial', projected: 'projected',
    hemi_h: 'Projected Congress', hemi_p: 'Seats (median of simulations) in left-to-right order. The line marks the 176th seat.',
    hemi_c: 'seats', hemi_maj: '176 majority',
    seats_h: 'Seats', seats_p: 'Projection with 90% interval, the official provisional count right now, and 2023.',
    votes_h: 'Vote', votes_p: 'Share of valid votes: partial count, final projection (90% interval) and 2023.',
    th_party: 'Party', th_proj: 'Projected', th_range: '90% interval', th_off: 'Official now', th_2023: '2023', th_delta: 'Chg.',
    th_part: 'Partial', th_projv: 'Projected', th_ci: 'Interval', th_prov: 'Provisional',
    blocs_h: 'Blocs and majority', p_maj: 'probability of an absolute majority (≥176)', seats_word: 'seats', majority: 'Majority',
    dist_h: 'Seat distribution', dist_p: 'Probability of each outcome across simulations. Pick a party.', dist_y: 'Probability',
    hist_h: 'Projection over time', hist_p: 'Median and 90% band as the count progresses.',
    hist_seats: 'Seats', hist_pct: 'Vote %', hist_med: 'median',
    map_h: 'Province map', map_p: 'Colour: party leading the projection. Opacity: share counted. Click a province.',
    map_leader: 'leads', map_none: 'no data', prov_select: 'Choose province…',
    seats_of: 'seats', counted_in: 'counted', proj_seats: 'Projected', off_seats: 'Official now',
    last_seat: 'Last seat', vs: 'vs', by: 'by', votes_word: 'votes',
    pre_banner: 'Waiting for first results at 21:00 (Madrid time).',
    pre_empty: 'No count yet.',
    live_ok: 'Live', live_err: 'Offline; data from', live_final: 'Final result', live_pre: 'Waiting',
    method_h: 'Methodology',
    method_p: 'Data are the Interior Ministry\'s provisional results by municipality. To estimate the pending vote, an ecological regression of the 2026 vote on each municipality\'s 2023 vote composition is fitted on the municipalities already counted, with municipality size and province effects. The remaining vote is projected with that model and aggregated by province. We run hundreds of simulations that allocate seats with the D\'Hondt rule and a 3% threshold in each province; intervals are 90%.',
    method_note: 'Provisional results exclude the CERA vote (residents abroad), which is counted later and can move a seat or two.',
    foot: 'Statistical projection, not an official result. Refreshes every 90 seconds.'
  }
};

/* ---------- state ---------- */
const S = { lang: 'es', data: null, hist: [], selProv: null, selParty: null, histMode: 'seats', lastOk: null, failed: false };
try { const l = localStorage.getItem('es26_lang'); if (l === 'es' || l === 'en') S.lang = l; } catch (e) {}
const t = k => (I18N[S.lang][k] != null ? I18N[S.lang][k] : k);
const $ = id => document.getElementById(id);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const loc = () => (S.lang === 'es' ? 'es-ES' : 'en-GB');
const fnum = (v, d = 0) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: true });
const fpct = (v, d = 1) => v == null || isNaN(v) ? '–' : fnum(v, d) + (S.lang === 'es' ? ' %' : '%');
const fsigned = (v, d = 0) => v == null || isNaN(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fnum(Math.abs(v), d);
function pretty(n) {
  return String(n || '').toLowerCase().split(' ').map((w, i) => (i && SMALL_WORDS.includes(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    .replace(/(\/)(\w)/g, (m, a, b) => a + b.toUpperCase());
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isPre = () => !S.data || S.data.status === 'pre';
const partyMap = () => { const m = {}; ((S.data && S.data.parties) || []).forEach(p => m[p.id] = p); return m; };
const pcol = id => { const p = partyMap()[id]; return p ? p.color : '#999'; };
const pname = id => { const p = partyMap()[id]; return p ? p.name : id; };

/* ---------- i18n ---------- */
function applyI18n() {
  document.documentElement.lang = S.lang;
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  document.title = t('title');
  document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === S.lang));
}

/* ---------- data ---------- */
async function load() {
  const q = '?t=' + Date.now();
  const base = await dataBase();
  try {
    const [d, h] = await Promise.all([
      fetch(base + 'data.json' + q, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('data ' + r.status); return r.json(); }),
      fetch(base + 'history.json' + q, { cache: 'no-store' }).then(r => r.ok ? r.json() : []).catch(() => S.hist)
    ]);
    S.data = d; S.hist = Array.isArray(h) ? h : []; S.failed = false; S.lastOk = d.updated;
  } catch (e) {
    console.warn('load failed', e); S.failed = true;
  }
  render();
}

/* ---------- render ---------- */
function render() {
  if (!S.data) { setLive(); return; }
  document.body.classList.toggle('pre', isPre());
  applyI18n();
  renderHeader(); renderHemicycle(); renderTables(); renderBlocs(); renderDistChips(); renderDist(); renderHist(); renderMap(); renderProvSelect(); renderProvPanel(); setLive();
}
function setLive() {
  const el = $('live'), d = S.data;
  el.classList.remove('err', 'warn');
  let txt;
  if (S.failed) { el.classList.add('err'); txt = t('live_err') + ' ' + (S.lastOk || '–'); }
  else if (d && d.status === 'pre') { el.classList.add('warn'); txt = t('live_pre'); }
  else if (d && d.status === 'final') txt = t('live_final');
  else txt = t('live_ok') + (d ? ' · ' + d.updated.slice(-5) : '');
  $('live-t').textContent = txt;
}
function renderHeader() {
  const d = S.data, pre = isPre();
  $('h-updated').textContent = d.updated || '–';
  const b = $('banner'); b.hidden = !pre; b.textContent = pre ? t('pre_banner') : '';
  $('h-counted').textContent = pre ? '0 %' : fpct(d.counted_pct);
  $('h-bar').style.width = (pre ? 0 : Math.max(0, Math.min(100, d.counted_pct))) + '%';
  $('h-census').textContent = pre ? '–' : fpct(d.census_counted_pct);
  $('h-tp').textContent = pre ? '–' : fpct(d.turnout_partial);
  $('h-tj').textContent = fpct(d.turnout_proj);
  $('h-t23').textContent = fpct(d.turnout_2023);
}

/* Hemicycle: 350 seats on concentric arcs, assigned left to right by angle. */
function normalizeSeats(parties, total) {
  const sum = parties.reduce((a, p) => a + (p.seats_proj || 0), 0);
  if (sum === total) return parties.map(p => [p.id, p.seats_proj || 0]);
  const raw = parties.map(p => [p.id, sum ? (p.seats_proj || 0) * total / sum : 0]);
  const out = raw.map(([id, v]) => [id, Math.floor(v), v - Math.floor(v)]);
  let rest = total - out.reduce((a, o) => a + o[1], 0);
  out.slice().sort((a, b) => b[2] - a[2]).forEach(o => { if (rest > 0) { o[1]++; rest--; } });
  return out.map(o => [o[0], o[1]]);
}
function orderIdx(id) { const i = ORDER.indexOf(id); return i < 0 ? ORDER.indexOf('*') : i; }
function renderHemicycle() {
  const d = S.data, total = d.total_seats || 350, svg = $('hemi');
  const ROWS = 10, R0 = 125, R1 = 330, cx = 350, cy = 350;
  const radii = Array.from({ length: ROWS }, (_, i) => R0 + i * (R1 - R0) / (ROWS - 1));
  const sumR = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map(r => Math.round(total * r / sumR));
  counts[ROWS - 1] += total - counts.reduce((a, b) => a + b, 0);
  const pts = [];
  radii.forEach((r, i) => { const n = counts[i]; for (let j = 0; j < n; j++) pts.push({ a: Math.PI - j * Math.PI / (n - 1), r }); });
  pts.sort((p, q) => q.a - p.a || p.r - q.r);
  let seq = [];
  if (!isPre()) {
    const ps = d.parties.slice().sort((a, b) => orderIdx(a.id) - orderIdx(b.id) || a.id.localeCompare(b.id));
    normalizeSeats(ps, total).forEach(([id, n]) => { for (let k = 0; k < n; k++) seq.push(id); });
  }
  const sr = Math.min(9, Math.PI * R0 / counts[0] * 0.44);
  let h = '';
  pts.forEach((p, i) => {
    const id = seq[i]; const x = cx + p.r * Math.cos(p.a), y = cy - p.r * Math.sin(p.a);
    h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sr.toFixed(1)}" fill="${id ? pcol(id) : css('--grey')}"><title>${id ? esc(pname(id)) : ''}</title></circle>`;
  });
  const maj = d.majority || 176;
  if (pts.length >= maj) {
    const am = (pts[maj - 2].a + pts[maj - 1].a) / 2, c = Math.cos(am), s = Math.sin(am);
    h += `<line x1="${cx + (R0 - 20) * c}" y1="${cy - (R0 - 20) * s}" x2="${cx + (R1 + 18) * c}" y2="${cy - (R1 + 18) * s}" stroke="${css('--ink')}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    h += `<text x="${cx + (R1 + 24) * c}" y="${cy - (R1 + 24) * s - 2}" font-size="13" font-weight="700" text-anchor="middle" fill="${css('--ink')}">${maj}</text>`;
  }
  h += `<text x="${cx}" y="${cy - 30}" text-anchor="middle" font-family="Georgia,serif" font-size="46" font-weight="700" fill="${css('--ink')}">${total}</text>`;
  h += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="14" fill="${css('--mut')}">${t('hemi_c')} · ${t('hemi_maj')}</text>`;
  svg.innerHTML = h;
  const lg = $('hemi-legend'); lg.innerHTML = '';
  if (!isPre()) {
    const norm = Object.fromEntries(normalizeSeats(d.parties, total));
    d.parties.filter(p => norm[p.id] > 0).forEach(p => {
      lg.insertAdjacentHTML('beforeend', `<span><i class="sw" style="background:${p.color}"></i>${esc(p.id)} <b class="num">${norm[p.id]}</b></span>`);
    });
  }
}

/* Interval bar helper: scale 0..max, optional majority marker. */
function ibar(lo, med, hi, max, color, maj) {
  const pc = v => Math.max(0, Math.min(100, v / max * 100));
  return `<div class="ib"><div class="rng" style="left:${pc(lo)}%;width:${Math.max(1, pc(hi) - pc(lo))}%;background:${color}"></div>` +
    `<div class="med" style="left:${pc(med)}%;background:${color}"></div>${maj != null ? `<div class="maj" style="left:${pc(maj)}%"></div>` : ''}</div>`;
}
const deltaCell = (v, d = 0) => v == null || isNaN(v) ? '–' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${fsigned(v, d)}</span>`;
function renderTables() {
  if (isPre()) { $('seats-table').innerHTML = ''; $('votes-table').innerHTML = ''; return; }
  const d = S.data, ps = d.parties, max = Math.max(...ps.map(p => p.seats_hi), 1);
  let h = `<table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('th_proj')}</th><th>${t('th_range')}</th><th>${t('th_off')}</th><th>${t('th_2023')}</th><th>${t('th_delta')}</th></tr></thead><tbody>`;
  ps.forEach(p => {
    h += `<tr><td class="pn"><i class="sw" style="background:${p.color}"></i> ${esc(p.id)}</td><td class="num"><b>${p.seats_proj}</b> <span class="iv">(${p.seats_lo}–${p.seats_hi})</span></td>` +
      `<td class="ibc">${ibar(p.seats_lo, p.seats_proj, p.seats_hi, max, p.color)}</td><td class="num">${p.seats_official}</td><td class="num dim">${p.seats_2023}</td><td class="num">${deltaCell(p.seats_proj - p.seats_2023)}</td></tr>`;
  });
  $('seats-table').innerHTML = h + '</tbody></table>';
  const vs = ps.slice().sort((a, b) => b.pct_proj - a.pct_proj);
  h = `<table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('th_part')}</th><th>${t('th_projv')}</th><th>${t('th_ci')}</th><th>${t('th_2023')}</th><th>${t('th_delta')}</th></tr></thead><tbody>`;
  vs.forEach(p => {
    h += `<tr><td class="pn"><i class="sw" style="background:${p.color}"></i> ${esc(p.id)}</td><td class="num">${fnum(p.pct_partial, 1)}</td><td class="num"><b>${fnum(p.pct_proj, 1)}</b></td>` +
      `<td class="num iv">${fnum(p.pct_lo, 1)}–${fnum(p.pct_hi, 1)}</td><td class="num dim">${fnum(p.pct_2023, 1)}</td><td class="num">${deltaCell(p.pct_proj - p.pct_2023, 1)}</td></tr>`;
  });
  $('votes-table').innerHTML = h + '</tbody></table>';
}

function renderBlocs() {
  const d = S.data, el = $('blocs');
  if (isPre()) { el.innerHTML = ''; return; }
  const maj = d.majority || 176;
  el.innerHTML = (d.blocs || []).map(b => {
    const label = S.lang === 'en' ? b.label_en : b.label_es;
    const max = Math.max(d.total_seats || 350, b.seats_hi);
    const dots = (b.parties || []).map(id => `<i class="sw" style="background:${pcol(id)}"></i>`).join(' ');
    return `<div class="bloc"><div class="bn">${dots} ${esc(label)}</div><div class="pm num">${fnum((b.p_majority || 0) * 100, 0)} %</div>` +
      `<div class="mut">${t('p_maj')}</div><div class="bs num"><b>${b.seats_proj}</b> ${t('seats_word')} <span class="iv mut">(${b.seats_lo}–${b.seats_hi})</span></div>` +
      ibar(b.seats_lo, b.seats_proj, b.seats_hi, max, css('--ink'), maj) + `</div>`;
  }).join('');
}

/* ---------- charts ---------- */
const charts = {};
function chartDefaults() {
  Chart.defaults.color = css('--ink2'); Chart.defaults.font.family = css('--sans'); Chart.defaults.borderColor = css('--line');
}
function renderDistChips() {
  const el = $('dist-chips'); if (isPre()) { el.innerHTML = ''; return; }
  const ps = S.data.parties;
  if (!S.selParty || !ps.some(p => p.id === S.selParty)) S.selParty = ps[0] && ps[0].id;
  el.innerHTML = ps.map(p => `<button data-party="${esc(p.id)}" class="${p.id === S.selParty ? 'on' : ''}">${esc(p.id)}</button>`).join('');
}
function renderDist() {
  if (charts.dist) { charts.dist.destroy(); charts.dist = null; }
  if (isPre()) return;
  const p = S.data.parties.find(x => x.id === S.selParty); if (!p) return;
  chartDefaults();
  const keys = Object.keys(p.seat_dist || {}).map(Number).sort((a, b) => a - b);
  if (!keys.length) return;
  const lo = Math.min(...keys), hi = Math.max(...keys), labels = [];
  for (let k = lo; k <= hi; k++) labels.push(k);
  const vals = labels.map(k => (p.seat_dist[String(k)] || 0) * 100);
  const inCI = labels.map(k => k >= p.seats_lo && k <= p.seats_hi);
  charts.dist = new Chart($('dist-chart'), {
    type: 'bar',
    data: { labels, datasets: [{ data: vals, backgroundColor: inCI.map(i => i ? p.color : p.color + '55'), borderRadius: 2 }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: it => it[0].label + ' ' + t('seats_word'), label: c => fpct(c.parsed.y, 1) } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: t('dist_y') + ' (%)' }, ticks: { callback: v => v + '%' } }, x: { grid: { display: false }, ticks: { maxTicksLimit: 20 } } }
    }
  });
}
function renderHist() {
  if (charts.hist) { charts.hist.destroy(); charts.hist = null; }
  if (isPre() || !S.hist.length) return;
  chartDefaults();
  const top = S.data.parties.slice(0, 5), labels = S.hist.map(h => h.t), ds = [];
  const seatsMode = S.histMode === 'seats';
  top.forEach(p => {
    if (seatsMode) {
      ds.push({ data: S.hist.map(h => (h.lo || {})[p.id]), borderWidth: 0, pointRadius: 0, fill: false, _band: true });
      ds.push({ data: S.hist.map(h => (h.hi || {})[p.id]), borderWidth: 0, pointRadius: 0, backgroundColor: p.color + '30', fill: '-1', _band: true });
    }
    ds.push({ label: p.id, data: S.hist.map(h => (seatsMode ? h.seats : h.pct)[p.id]), borderColor: p.color, backgroundColor: p.color, borderWidth: 2.2, pointRadius: 2, tension: .25, fill: false });
  });
  charts.hist = new Chart($('hist-chart'), {
    type: 'line', data: { labels, datasets: ds },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { filter: it => !!it.text, usePointStyle: true, boxWidth: 8 } },
        tooltip: { filter: it => !it.dataset._band, callbacks: { label: c => c.dataset.label + ': ' + (seatsMode ? fnum(c.parsed.y) : fpct(c.parsed.y, 1)) } }
      },
      scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: seatsMode ? t('hist_seats') : t('hist_pct') } } }
    }
  });
  document.querySelectorAll('#hist-seg button').forEach(b => b.classList.toggle('on', b.dataset.hm === S.histMode));
}

/* ---------- map ---------- */
let map = null, geoLayer = null, geoJson = null, insetRect = null;
async function initMap() {
  map = L.map('map', { zoomControl: true, attributionControl: false, zoomSnap: .25, minZoom: 4, maxZoom: 9 });
  map.setView([39.5, -4], 5);
  try {
    geoJson = await fetch('geo/provinces.json').then(r => r.json());
  } catch (e) { console.error('geo load failed', e); return; }
  geoLayer = L.geoJSON(geoJson, {
    style: f => provStyle(f.properties.code),
    onEachFeature: (f, layer) => {
      layer.on('click', () => { S.selProv = f.properties.code; renderMap(); renderProvSelect(); renderProvPanel(); });
      layer.on('mouseover', () => layer.setStyle({ weight: 2, color: css('--ink') }));
      layer.on('mouseout', () => layer.setStyle(provStyle(f.properties.code)));
      layer.bindTooltip(() => provTip(f.properties.code), { sticky: true });
    }
  }).addTo(map);
  // frame around the shifted Canary Islands
  const cb = L.latLngBounds([]);
  geoJson.features.filter(f => f.properties.canary).forEach(f => cb.extend(L.geoJSON(f).getBounds()));
  insetRect = L.rectangle(cb.pad(.12), { color: css('--mut'), weight: 1, dashArray: '4 3', fill: false, interactive: false }).addTo(map);
  const main = L.latLngBounds([]);
  geoJson.features.filter(f => !f.properties.canary).forEach(f => main.extend(L.geoJSON(f).getBounds()));
  map.fitBounds(main.extend(insetRect.getBounds()), { padding: [6, 6] });
  renderMap();
}
const provData = code => ((S.data && S.data.provinces) || []).find(p => p.code === code);
function provLeader(p) {
  if (!p || !p.parties || !p.parties.length) return null;
  return p.parties.slice().sort((a, b) => b.seats_proj - a.seats_proj || b.pct_proj - a.pct_proj)[0];
}
function provStyle(code) {
  const p = provData(code), sel = S.selProv === code;
  const base = { weight: sel ? 2.5 : .8, color: sel ? css('--ink') : css('--card'), fillOpacity: .85 };
  if (isPre() || !p) return Object.assign(base, { fillColor: css('--grey'), fillOpacity: .5 });
  const l = provLeader(p);
  return Object.assign(base, { fillColor: l ? pcol(l.id) : css('--grey'), fillOpacity: .25 + .7 * Math.max(0, Math.min(100, p.counted_pct || 0)) / 100 });
}
function provTip(code) {
  const p = provData(code), f = geoJson && geoJson.features.find(x => x.properties.code === code);
  const name = p ? pretty(p.name) : (f ? f.properties.name : code);
  if (isPre() || !p) return `<b>${esc(name)}</b>`;
  const l = provLeader(p);
  return `<b>${esc(name)}</b><br>${l ? esc(l.id) + ' ' + t('map_leader') + ' · ' : ''}${fpct(p.counted_pct, 0)} ${t('counted_in')}`;
}
function renderMap() {
  if (!geoLayer) return;
  geoLayer.eachLayer(l => l.setStyle(provStyle(l.feature.properties.code)));
  if (insetRect) insetRect.setStyle({ color: css('--mut') });
  const lg = $('map-legend'); lg.innerHTML = '';
  if (isPre()) return;
  const seen = {};
  (S.data.provinces || []).forEach(p => { const l = provLeader(p); if (l) seen[l.id] = (seen[l.id] || 0) + 1; });
  Object.keys(seen).sort((a, b) => seen[b] - seen[a]).forEach(id => {
    lg.insertAdjacentHTML('beforeend', `<span><i class="sw" style="background:${pcol(id)}"></i>${esc(id)} <b class="num">${seen[id]}</b></span>`);
  });
}
function renderProvSelect() {
  const sel = $('prov-select'), ps = (S.data.provinces || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'es'));
  sel.innerHTML = `<option value="">${esc(t('prov_select'))}</option>` + ps.map(p => `<option value="${p.code}"${p.code === S.selProv ? ' selected' : ''}>${esc(pretty(p.name))}</option>`).join('');
}
function renderProvPanel() {
  const el = $('prov-panel'), p = provData(S.selProv);
  if (!p) { el.innerHTML = `<p class="mut">${esc(t('map_p'))}</p>`; return; }
  let h = `<h3>${esc(pretty(p.name))}</h3><div class="mut">${p.seats} ${t('seats_of')} · ${isPre() ? '' : fpct(p.counted_pct, 1) + ' ' + t('counted_in')}</div>`;
  if (isPre()) { el.innerHTML = h + `<p class="mut">${t('pre_empty')}</p>`; return; }
  const max = Math.max(p.seats, 1);
  h += `<div class="tbl"><table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('th_part')} %</th><th>${t('th_projv')} %</th><th>2023 %</th><th>${t('th_off')}</th><th>${t('th_proj')}</th></tr></thead><tbody>`;
  p.parties.forEach(x => {
    h += `<tr><td class="pn"><i class="sw" style="background:${pcol(x.id)}"></i> ${esc(x.id)}</td><td class="num">${fnum(x.pct_partial, 1)}</td><td class="num"><b>${fnum(x.pct_proj, 1)}</b></td><td class="num dim">${fnum(x.pct_2023, 1)}</td>` +
      `<td class="num">${x.seats_official}</td><td class="num"><b>${x.seats_proj}</b> <span class="iv">(${x.seats_lo}–${x.seats_hi})</span></td></tr>`;
  });
  h += '</tbody></table></div>';
  const c = p.closest_seat;
  if (c) h += `<div class="cs">${t('last_seat')}: <b style="color:${pcol(c.last_party)}">${esc(c.last_party)}</b> ${t('vs')} <b style="color:${pcol(c.next_party)}">${esc(c.next_party)}</b> ${t('by')} <b class="num">${fnum(c.margin_votes)}</b> ${t('votes_word')}</div>`;
  el.innerHTML = h;
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.lang) { S.lang = b.dataset.lang; try { localStorage.setItem('es26_lang', S.lang); } catch (x) {} render(); }
  else if (b.dataset.party) { S.selParty = b.dataset.party; renderDistChips(); renderDist(); }
  else if (b.dataset.hm) { S.histMode = b.dataset.hm; renderHist(); }
});
$('prov-select').addEventListener('change', e => { S.selProv = e.target.value || null; renderMap(); renderProvPanel(); });

applyI18n();
(async () => { await initMap(); await load(); setInterval(load, POLL_MS); })();
