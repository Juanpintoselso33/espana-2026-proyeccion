/* Spain 2026 general election - pre-election tabs: forecast, polls, turnout. Needs common.js. */
const ORDER = ['PODEMOS','FA','COMPROMIS','BILDU','ERC','BNG','PSOE','PNV','JUNTS','CC','*','UPN','PP','SALF','VOX'];
const SMALL_WORDS = ['de','del','la','las','los','el','y','i'];
const POLL_PARTIES = ['PP','PSOE','VOX','FA','SALF','PODEMOS','COMPROMIS','ERC','JUNTS'];
const FALLBACK_COLORS = { PP:'#0556a1', PSOE:'#e11318', VOX:'#1EC118', FA:'#B8D856', PODEMOS:'#8A64E9', SALF:'#9D4F2A', ERC:'#FF4D5A', JUNTS:'#00C5B3', BILDU:'#8CB500', PNV:'#288a59', BNG:'#76b2e1', CC:'#E8C900', COMPROMIS:'#F15722', UPN:'#05437a', ADELANTE:'#2e9e4f' };

const I18N = {
  es: {
    brand: 'Generales 29N', nav_live: 'En vivo', nav_fc: 'Pronósticos', nav_polls: 'Encuestas', nav_turnout: 'Participación',
    fc_title: 'Qué dicen los pronósticos', fc_sub: 'Pronóstico previo al escrutinio: encuestas llevadas a escaños por provincia, con 90 % de intervalo.',
    fc_notlive: 'Esto es un pronóstico previo, no la proyección en vivo.', fc_golive: 'Ir a la proyección en vivo →',
    first_h: 'gana más escaños en', first_sub: 'de las simulaciones',
    hemi_h: 'Congreso pronosticado', fhemi_p: 'Escaños (mediana de las simulaciones) de izquierda a derecha. La línea marca el escaño 176.', hemi_c: 'escaños', hemi_maj: 'mayoría 176',
    seats_h: 'Escaños', fseats_p: 'Pronóstico con intervalo del 90 % y porcentaje de voto frente al promedio de encuestas.',
    th_party: 'Partido', th_proj: 'Pronóstico', th_range: 'Intervalo 90 %', th_poll: 'Encuestas %', th_pct: 'Voto %',
    blocs_h: 'Bloques y mayoría', p_maj: 'probabilidad de mayoría absoluta (≥176)', seats_word: 'escaños',
    dist_h: 'Distribución de escaños', dist_p: 'Probabilidad de cada resultado en las simulaciones. Elegí un partido.', dist_y: 'Probabilidad',
    map_h: 'Mapa por provincias', fmap_p: 'Color: partido que lidera el pronóstico en cada provincia. Tocá una provincia.', prov_select: 'Elegir provincia…', leads: 'lidera',
    th_seats: 'Escaños', seats_of: 'escaños',
    method_h: 'Metodología',
    fmethod_p: 'Promedio de encuestas: última encuesta de cada casa en los últimos 21 días, ponderada por antigüedad y tamaño de muestra, sin las encargadas por partidos. Se aplica un cambio proporcional sobre el resultado provincial de 2023 (Sumar 2023 se reparte entre FA, Podemos y Compromís según la razón de las encuestas; SALF parte del 30 % del voto de Vox de 2023). A eso se suman errores nacionales y provinciales y se reparten los escaños con D\'Hondt y umbral del 3 % en las 52 circunscripciones, con miles de simulaciones.',
    fmethod_note: 'Es un pronóstico previo a la jornada, no la proyección en vivo: no usa resultados del escrutinio.',
    po_title: 'Qué dicen las encuestas', po_avg_h: 'Promedio actual', po_avg_p: 'Intención de voto, promedio ponderado de las últimas encuestas no partidarias.',
    po_trend_h: 'Evolución del promedio', po_table_h: 'Todas las encuestas', po_table_p: 'Últimos 45 días, más recientes primero. Debajo del porcentaje, escaños estimados cuando la casa los publica.',
    th_firm: 'Casa', th_date: 'Fecha', th_n: 'Muestra', po_source: 'Fuente', po_updated: 'Actualizado', po_firms: 'casas',
    po_foot: 'Algunas casas informan juntos a Frente Amplio y Compromís (FA+FV):',
    tu_title: 'Participación', tu_sub: 'Avances de participación del día de la elección frente a 2023.',
    tu_note: 'Ojo: 2023 se votó el 23 de julio (verano, mucho voto por correo), por eso las diferencias son grandes.',
    tu_nat_h: 'Nacional', tu_map_h: 'Cambio frente a 2023 por provincia', tu_tab_h: 'Provincias', tu_tab_p: 'Tocá un encabezado para ordenar.',
    tu_map_p_: 'Diferencia en puntos del último avance disponible', th_prov: 'Provincia', th_delta: 'Dif. (pp)', pp: 'pp', y2023: '2023',
    no_turnout: 'Todavía no hay avances de participación.', no_data: 'Sin datos',
    live_ok: 'Pronóstico', live_err: 'Sin conexión; datos de', foot: 'Pronóstico estadístico, no es un resultado oficial. Se actualiza cada 90 segundos.'
  },
  en: {
    brand: 'Spain 29N', nav_live: 'Live', nav_fc: 'Forecasts', nav_polls: 'Polls', nav_turnout: 'Turnout',
    fc_title: 'What the forecasts say', fc_sub: 'Pre-election forecast: polls converted into seats by province, with 90% intervals.',
    fc_notlive: 'This is a pre-election forecast, not the live projection.', fc_golive: 'Go to the live projection →',
    first_h: 'wins the most seats in', first_sub: 'of simulations',
    hemi_h: 'Forecast Congress', fhemi_p: 'Seats (median of simulations) left to right. The line marks the 176th seat.', hemi_c: 'seats', hemi_maj: '176 majority',
    seats_h: 'Seats', fseats_p: 'Forecast with 90% interval and vote share against the poll average.',
    th_party: 'Party', th_proj: 'Forecast', th_range: '90% interval', th_poll: 'Polls %', th_pct: 'Vote %',
    blocs_h: 'Blocs and majority', p_maj: 'probability of an absolute majority (≥176)', seats_word: 'seats',
    dist_h: 'Seat distribution', dist_p: 'Probability of each outcome across simulations. Pick a party.', dist_y: 'Probability',
    map_h: 'Province map', fmap_p: 'Colour: party leading the forecast in each province. Click a province.', prov_select: 'Choose province…', leads: 'leads',
    th_seats: 'Seats', seats_of: 'seats',
    method_h: 'Methodology',
    fmethod_p: 'Poll average: latest poll per firm in the last 21 days, weighted by recency and sample size, excluding party-commissioned polls. A proportional swing is applied to the 2023 provincial result (Sumar 2023 is split among FA, Podemos and Compromís by the polls\' ratio; SALF starts from 30% of Vox\'s 2023 vote). National and provincial errors are added and seats are allocated with D\'Hondt and a 3% threshold in the 52 constituencies, over thousands of simulations.',
    fmethod_note: 'This is a pre-election forecast, not the live projection: it uses no count results.',
    po_title: 'What the polls say', po_avg_h: 'Current average', po_avg_p: 'Vote intention, weighted average of recent non-partisan polls.',
    po_trend_h: 'Average over time', po_table_h: 'All polls', po_table_p: 'Last 45 days, newest first. Under each percentage, estimated seats where the firm publishes them.',
    th_firm: 'Firm', th_date: 'Date', th_n: 'Sample', po_source: 'Source', po_updated: 'Updated', po_firms: 'firms',
    po_foot: 'Some firms report Frente Amplio and Compromís jointly (FA+FV):',
    tu_title: 'Turnout', tu_sub: 'Election-day turnout reports against 2023.',
    tu_note: 'Note: 2023 was held on 23 July (summer, heavy postal vote), so the differences are large.',
    tu_nat_h: 'National', tu_map_h: 'Change vs 2023 by province', tu_tab_h: 'Provinces', tu_tab_p: 'Click a header to sort.',
    tu_map_p_: 'Difference in points at the latest available report', th_prov: 'Province', th_delta: 'Chg. (pp)', pp: 'pp', y2023: '2023',
    no_turnout: 'No turnout reports yet.', no_data: 'No data',
    live_ok: 'Forecast', live_err: 'Offline; data from', foot: 'Statistical forecast, not an official result. Refreshes every 90 seconds.'
  }
};

const S = { lang: 'es', d: null, tab: 'pronosticos', selProv: null, selParty: null, failed: false, lastOk: null, sort: { k: 'delta', asc: false } };
try { const l = localStorage.getItem('es26_lang'); if (l === 'es' || l === 'en') S.lang = l; } catch (e) {}
const t = k => (I18N[S.lang][k] != null ? I18N[S.lang][k] : k);
const $ = id => document.getElementById(id);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const loc = () => (S.lang === 'es' ? 'es-ES' : 'en-GB');
const fnum = (v, d = 0) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d });
const fpct = (v, d = 1) => v == null || isNaN(v) ? '–' : fnum(v, d) + (S.lang === 'es' ? ' %' : '%');
const fsigned = (v, d = 0) => v == null || isNaN(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fnum(Math.abs(v), d);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function pretty(n) {
  return String(n || '').toLowerCase().split(' ').map((w, i) => (i && SMALL_WORDS.includes(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ').replace(/(\/)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}
const fc = () => (S.d && S.d.forecast) || { parties: [], blocs: [], provinces: [], p_first: {} };
const pcol = id => { const p = fc().parties.find(x => x.id === id); return p ? p.color : (FALLBACK_COLORS[id] || '#999'); };
const pname = id => { const p = fc().parties.find(x => x.id === id); return p ? p.name : id; };
const fdate = s => { const d = new Date(s + 'T12:00:00'); return isNaN(d) ? s : d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }); };

function applyI18n() {
  document.documentElement.lang = S.lang;
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  document.title = (S.lang === 'es' ? 'Elecciones generales 29N · Previa' : 'Spain general election · Preview');
  document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === S.lang));
  document.querySelectorAll('.navl a[data-tab]').forEach(a => { const on = a.dataset.tab === S.tab; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}

/* ---------- data ---------- */
async function load() {
  const base = await dataBase();
  try {
    const r = await fetch(base + 'previa.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('previa ' + r.status);
    S.d = await r.json(); S.failed = false; S.lastOk = S.d.updated_polls;
  } catch (e) { console.warn('load failed', e); S.failed = true; }
  render();
}
function setLive() {
  const el = $('live'); el.classList.remove('err', 'warn');
  if (S.failed) el.classList.add('err');
  $('live-t').textContent = S.failed ? t('live_err') + ' ' + (S.lastOk || '–') : t('live_ok') + (S.d ? ' · ' + S.d.updated_polls : '');
}

/* ---------- tabs ---------- */
function curTab() { const h = (location.hash || '').slice(1); return ['pronosticos', 'encuestas', 'participacion'].includes(h) ? h : 'pronosticos'; }
function showTab() {
  S.tab = curTab();
  document.querySelectorAll('.tab').forEach(el => { el.hidden = el.id !== 'tab-' + S.tab; });
  window.scrollTo(0, 0);
  render();
}
function render() {
  applyI18n(); setLive();
  if (!S.d) return;
  if (S.tab === 'pronosticos') renderForecast();
  else if (S.tab === 'encuestas') renderPolls();
  else renderTurnout();
}

/* ---------- helpers: hemicycle, interval bar, charts ---------- */
function normalizeSeats(parties, total) {
  const sum = parties.reduce((a, p) => a + (p.seats || 0), 0);
  if (sum === total) return parties.map(p => [p.id, p.seats || 0]);
  const out = parties.map(p => { const v = sum ? (p.seats || 0) * total / sum : 0; return [p.id, Math.floor(v), v - Math.floor(v)]; });
  let rest = total - out.reduce((a, o) => a + o[1], 0);
  out.slice().sort((a, b) => b[2] - a[2]).forEach(o => { if (rest > 0) { o[1]++; rest--; } });
  return out.map(o => [o[0], o[1]]);
}
const orderIdx = id => { const i = ORDER.indexOf(id); return i < 0 ? ORDER.indexOf('*') : i; };
function drawHemicycle(svg, parties, total, maj) {
  const ROWS = 10, R0 = 125, R1 = 330, cx = 350, cy = 350;
  const radii = Array.from({ length: ROWS }, (_, i) => R0 + i * (R1 - R0) / (ROWS - 1));
  const sumR = radii.reduce((a, b) => a + b, 0), counts = radii.map(r => Math.round(total * r / sumR));
  counts[ROWS - 1] += total - counts.reduce((a, b) => a + b, 0);
  const pts = [];
  radii.forEach((r, i) => { const n = counts[i]; for (let j = 0; j < n; j++) pts.push({ a: Math.PI - j * Math.PI / (n - 1), r }); });
  pts.sort((p, q) => q.a - p.a || p.r - q.r);
  const seq = [];
  normalizeSeats(parties.slice().sort((a, b) => orderIdx(a.id) - orderIdx(b.id) || a.id.localeCompare(b.id)), total).forEach(([id, n]) => { for (let k = 0; k < n; k++) seq.push(id); });
  const sr = Math.min(9, Math.PI * R0 / counts[0] * 0.44);
  let h = '';
  pts.forEach((p, i) => { const id = seq[i]; h += `<circle cx="${(cx + p.r * Math.cos(p.a)).toFixed(1)}" cy="${(cy - p.r * Math.sin(p.a)).toFixed(1)}" r="${sr.toFixed(1)}" fill="${id ? pcol(id) : css('--grey')}"><title>${id ? esc(pname(id)) : ''}</title></circle>`; });
  const am = (pts[maj - 2].a + pts[maj - 1].a) / 2, c = Math.cos(am), s = Math.sin(am);
  h += `<line x1="${cx + (R0 - 20) * c}" y1="${cy - (R0 - 20) * s}" x2="${cx + (R1 + 18) * c}" y2="${cy - (R1 + 18) * s}" stroke="${css('--ink')}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  h += `<text x="${cx + (R1 + 24) * c}" y="${cy - (R1 + 24) * s - 2}" font-size="13" font-weight="700" text-anchor="middle" fill="${css('--ink')}">${maj}</text>`;
  h += `<text x="${cx}" y="${cy - 30}" text-anchor="middle" font-family="Georgia,serif" font-size="46" font-weight="700" fill="${css('--ink')}">${total}</text>`;
  h += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="14" fill="${css('--mut')}">${t('hemi_c')} · ${t('hemi_maj')}</text>`;
  svg.innerHTML = h;
}
function ibar(lo, med, hi, max, color, maj) {
  const pc = v => Math.max(0, Math.min(100, v / max * 100));
  return `<div class="ib"><div class="rng" style="left:${pc(lo)}%;width:${Math.max(1, pc(hi) - pc(lo))}%;background:${color}"></div><div class="med" style="left:${pc(med)}%;background:${color}"></div>${maj != null ? `<div class="maj" style="left:${pc(maj)}%"></div>` : ''}</div>`;
}
const charts = {};
function killChart(k) { if (charts[k]) { charts[k].destroy(); charts[k] = null; } }
function chartDefaults() { Chart.defaults.color = css('--ink2'); Chart.defaults.font.family = css('--sans'); Chart.defaults.borderColor = css('--line'); }

/* ---------- maps (lazy, one per tab) ---------- */
let geoJson = null;
const maps = {};
async function getGeo() { if (!geoJson) geoJson = await fetch('geo/provinces.json').then(r => r.json()); return geoJson; }
async function ensureMap(key, elId, styleFn, tipFn, onClick) {
  let m = maps[key];
  if (!m) {
    const gj = await getGeo();
    const map = L.map(elId, { zoomControl: true, attributionControl: false, zoomSnap: .25, minZoom: 4, maxZoom: 9 });
    map.setView([39.5, -4], 5);
    const layer = L.geoJSON(gj, {
      style: f => styleFn(f.properties.code),
      onEachFeature: (f, ly) => {
        const code = f.properties.code;
        ly.on('click', () => onClick && onClick(code));
        ly.on('mouseover', () => ly.setStyle({ weight: 2, color: css('--ink') }));
        ly.on('mouseout', () => ly.setStyle(m.styleFn(code)));
        ly.bindTooltip(() => m.tipFn(code, f.properties.name), { sticky: true });
      }
    }).addTo(map);
    const cb = L.latLngBounds([]), main = L.latLngBounds([]);
    gj.features.forEach(f => { const b = L.geoJSON(f).getBounds(); (f.properties.canary ? cb : main).extend(b); });
    const rect = L.rectangle(cb.pad(.12), { color: css('--mut'), weight: 1, dashArray: '4 3', fill: false, interactive: false }).addTo(map);
    m = maps[key] = { map, layer, rect, bounds: main.extend(rect.getBounds()), styleFn, tipFn };
  }
  m.styleFn = styleFn; m.tipFn = tipFn;
  m.map.invalidateSize(); m.map.fitBounds(m.bounds, { padding: [6, 6] });
  m.layer.eachLayer(l => l.setStyle(styleFn(l.feature.properties.code)));
  m.rect.setStyle({ color: css('--mut') });
  return m;
}

/* ================= PRONOSTICOS ================= */
const fprov = code => fc().provinces.find(p => p.code === code);
function provLeader(p) { return p && p.parties && p.parties.length ? p.parties.slice().sort((a, b) => b.seats - a.seats || b.pct - a.pct)[0] : null; }
function renderForecast() {
  const F = fc(), parties = F.parties.slice().sort((a, b) => b.seats - a.seats || b.pct - a.pct);
  // headline
  const pf = F.p_first || {}, ids = ['PP', 'PSOE'].filter(id => pf[id] != null);
  const topId = ids.slice().sort((a, b) => pf[b] - pf[a])[0];
  const subTxt = (S.lang === 'es' ? 'probabilidad de ganar más escaños' : 'probability of winning the most seats') + (F.n_sims ? ' · ' + fnum(F.n_sims) + (S.lang === 'es' ? ' simulaciones' : ' simulations') : '');
  $('first').innerHTML = ids.map(id => `<div class="first${id === topId ? ' lead' : ''}"><div class="lbl">${esc(pname(id))}</div><div class="big num" style="color:${pcol(id)}">${fnum(pf[id] * 100, 1)} %</div><div class="mut">${subTxt}</div></div>`).join('');
  drawHemicycle($('hemi'), parties, 350, 176);
  const norm = Object.fromEntries(normalizeSeats(parties, 350));
  $('hemi-legend').innerHTML = parties.filter(p => norm[p.id] > 0).map(p => `<span><i class="sw" style="background:${p.color}"></i>${esc(p.id)} <b class="num">${norm[p.id]}</b></span>`).join('');
  // table
  const max = Math.max(...parties.map(p => p.seats_hi), 1);
  let h = `<table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('th_proj')}</th><th>${t('th_range')}</th><th>${t('th_pct')}</th><th>${t('th_poll')}</th></tr></thead><tbody>`;
  parties.forEach(p => { h += `<tr><td class="pn"><i class="sw" style="background:${p.color}"></i> ${esc(p.id)}</td><td class="num"><b>${p.seats}</b> <span class="iv">(${p.seats_lo}–${p.seats_hi})</span></td><td class="ibc">${ibar(p.seats_lo, p.seats, p.seats_hi, max, p.color)}</td><td class="num"><b>${fnum(p.pct, 1)}</b></td><td class="num dim">${fnum(p.poll_avg, 1)}</td></tr>`; });
  $('seats-table').innerHTML = h + '</tbody></table>';
  // blocs
  $('blocs').innerHTML = (F.blocs || []).map(b => {
    const label = S.lang === 'en' ? b.label_en : b.label_es, mx = Math.max(350, b.seats_hi);
    return `<div class="bloc"><div class="bn">${(b.parties || []).map(id => `<i class="sw" style="background:${pcol(id)}"></i>`).join(' ')} ${esc(label)}</div><div class="pm num">${fnum((b.p_majority || 0) * 100, 0)} %</div><div class="mut">${t('p_maj')}</div><div class="bs num"><b>${b.seats}</b> ${t('seats_word')} <span class="iv mut">(${b.seats_lo}–${b.seats_hi})</span></div>${ibar(b.seats_lo, b.seats, b.seats_hi, mx, css('--ink'), 176)}</div>`;
  }).join('');
  // dist
  if (!S.selParty || !parties.some(p => p.id === S.selParty)) S.selParty = parties[0] && parties[0].id;
  $('dist-chips').innerHTML = parties.map(p => `<button data-party="${esc(p.id)}" class="${p.id === S.selParty ? 'on' : ''}">${esc(p.id)}</button>`).join('');
  renderDist();
  // map
  $('fmap-legend').innerHTML = (() => { const seen = {}; F.provinces.forEach(p => { const l = provLeader(p); if (l) seen[l.id] = (seen[l.id] || 0) + 1; }); return Object.keys(seen).sort((a, b) => seen[b] - seen[a]).map(id => `<span><i class="sw" style="background:${pcol(id)}"></i>${esc(id)} <b class="num">${seen[id]}</b></span>`).join(''); })();
  const sel = $('prov-select');
  sel.innerHTML = `<option value="">${esc(t('prov_select'))}</option>` + F.provinces.slice().sort((a, b) => a.name.localeCompare(b.name, 'es')).map(p => `<option value="${p.code}"${p.code === S.selProv ? ' selected' : ''}>${esc(pretty(p.name))}</option>`).join('');
  const style = code => { const p = fprov(code), l = provLeader(p), sl = S.selProv === code; return { weight: sl ? 2.5 : .8, color: sl ? css('--ink') : css('--card'), fillColor: l ? pcol(l.id) : css('--grey'), fillOpacity: .85 }; };
  const tip = (code, nm) => { const p = fprov(code), l = provLeader(p); return `<b>${esc(p ? pretty(p.name) : nm)}</b>` + (l ? `<br>${esc(l.id)} ${t('leads')} · ${fnum(l.pct, 1)} %` : ''); };
  ensureMap('f', 'fmap', style, tip, code => { S.selProv = code; $('prov-select').value = code; maps.f.layer.eachLayer(l => l.setStyle(style(l.feature.properties.code))); renderProvPanel(); });
  renderProvPanel();
}
function renderDist() {
  killChart('dist');
  const p = fc().parties.find(x => x.id === S.selParty); if (!p) return;
  chartDefaults();
  const keys = Object.keys(p.seat_dist || {}).map(Number).sort((a, b) => a - b); if (!keys.length) return;
  const labels = []; for (let k = keys[0]; k <= keys[keys.length - 1]; k++) labels.push(k);
  charts.dist = new Chart($('dist-chart'), {
    type: 'bar', data: { labels, datasets: [{ data: labels.map(k => (p.seat_dist[String(k)] || 0) * 100), backgroundColor: labels.map(k => k >= p.seats_lo && k <= p.seats_hi ? p.color : p.color + '55'), borderRadius: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false }, tooltip: { callbacks: { title: it => it[0].label + ' ' + t('seats_word'), label: c => fpct(c.parsed.y, 1) } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: t('dist_y') + ' (%)' }, ticks: { callback: v => v + '%' } }, x: { grid: { display: false }, ticks: { maxTicksLimit: 20 } } } }
  });
}
function renderProvPanel() {
  const el = $('prov-panel'), p = fprov(S.selProv);
  if (!p) { el.innerHTML = `<p class="mut">${esc(t('fmap_p'))}</p>`; return; }
  let h = `<h3>${esc(pretty(p.name))}</h3><div class="mut">${p.seats} ${t('seats_of')}</div><div class="tbl"><table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('th_pct')}</th><th>${t('th_seats')}</th></tr></thead><tbody>`;
  p.parties.forEach(x => { h += `<tr><td class="pn"><i class="sw" style="background:${pcol(x.id)}"></i> ${esc(x.id)}</td><td class="num"><b>${fnum(x.pct, 1)}</b></td><td class="num"><b>${x.seats}</b> <span class="iv">(${x.seats_lo}–${x.seats_hi})</span></td></tr>`; });
  el.innerHTML = h + '</tbody></table></div>';
}

/* ================= ENCUESTAS ================= */
function renderPolls() {
  const d = S.d, avg = d.average || {};
  const link = d.source_polls ? ` · ${t('po_source')}: <a href="${esc(d.source_polls)}" target="_blank" rel="noopener">Wikipedia</a>` : '';
  $('po-sub').innerHTML = `${t('po_updated')} ${esc(d.updated_polls || '–')} · ${d.n_firms} ${t('po_firms')}${link}`;
  $('po-avg').innerHTML = POLL_PARTIES.filter(id => avg[id] != null).sort((a, b) => avg[b] - avg[a]).map(id => `<div style="border-top:4px solid ${pcol(id)}"><span class="mut">${esc(id)}</span><b class="num">${fnum(avg[id], 1)}</b></div>`).join('');
  $('po-foot').innerHTML = avg['FA+FV'] != null ? `${t('po_foot')} <b class="num">${fnum(avg['FA+FV'], 1)} %</b>` : '';
  killChart('po'); chartDefaults();
  const ser = d.series || [];
  charts.po = new Chart($('po-chart'), {
    type: 'line',
    data: { labels: ser.map(r => r.d), datasets: POLL_PARTIES.map(id => ({ label: id, data: ser.map(r => r[id]), borderColor: pcol(id), backgroundColor: pcol(id), borderWidth: 2.2, pointRadius: 0, tension: .25, spanGaps: true })) },
    options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { title: it => fdate(it[0].label), label: c => c.dataset.label + ': ' + fpct(c.parsed.y, 1) } } },
      scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8, callback: function (v) { return fdate(this.getLabelForValue(v)); } } }, y: { beginAtZero: true, ticks: { callback: v => v + '%' } } } }
  });
  const polls = (d.polls || []).slice().sort((a, b) => b.end.localeCompare(a.end));
  let h = `<table class="t"><thead><tr><th>${t('th_firm')}</th><th>${t('th_date')}</th><th>${t('th_n')}</th>${POLL_PARTIES.map(id => `<th style="color:${pcol(id)}">${esc(id)}</th>`).join('')}</tr></thead><tbody>`;
  polls.forEach(p => {
    h += `<tr><td class="firm pn">${esc(p.firm)}</td><td class="num">${fdate(p.end)}</td><td class="num">${p.sample ? fnum(p.sample) : '–'}</td>` + POLL_PARTIES.map(id => {
      const v = (p.v || {})[id], s = (p.seats || {})[id];
      const st = s && s.length ? (s.length > 1 ? s[0] + '–' + s[1] : String(s[0])) : '';
      return `<td class="num">${v != null ? fnum(v, 1) : '–'}${st ? `<span class="sm">${st}</span>` : ''}</td>`;
    }).join('') + '</tr>';
  });
  $('po-table').innerHTML = h + '</tbody></table>';
}

/* ================= PARTICIPACION ================= */
function latest(av) { return av && av.length ? av[av.length - 1] : null; }
function renderTurnout() {
  const T = S.d.turnout || { national: [], provinces: [] };
  killChart('tu');
  if (!T.national.length) { $('tu-table').innerHTML = `<p class="mut">${esc(t('no_turnout'))}</p>`; return; }
  chartDefaults();
  charts.tu = new Chart($('tu-chart'), {
    type: 'bar',
    data: { labels: T.national.map(r => r.hora), datasets: [{ label: '2026', data: T.national.map(r => r.pct), backgroundColor: '#0556a1' }, { label: '2023', data: T.national.map(r => r.pct_2023), backgroundColor: css('--grey') }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fpct(c.parsed.y, 1) } } },
      scales: { y: { beginAtZero: true, max: 100, ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } } }
  });
  const hours = T.national.map(r => r.hora), lastH = hours[hours.length - 1];
  const rows = T.provinces.map(p => {
    const o = { code: p.code, name: pretty(p.name), delta: null };
    (p.avances || []).forEach(a => { o['h' + a.hora] = a.pct; o['b' + a.hora] = a.pct_2023; });
    const l = latest(p.avances); if (l) o.delta = l.pct - l.pct_2023;
    return o;
  });
  const byCode = Object.fromEntries(rows.map(r => [r.code, r]));
  $('tu-map-p').textContent = t('tu_map_p_') + ' (' + lastH + ')';
  const maxAbs = Math.max(5, ...rows.map(r => Math.abs(r.delta || 0)));
  const div = v => { // orange (down) - pale - teal (up)
    if (v == null) return css('--grey');
    const k = Math.max(-1, Math.min(1, v / maxAbs)), a = Math.abs(k), base = [243, 240, 232], tgt = k >= 0 ? [13, 143, 122] : [217, 95, 14];
    return 'rgb(' + base.map((b, i) => Math.round(b + (tgt[i] - b) * a)).join(',') + ')';
  };
  const style = code => ({ weight: .8, color: css('--card'), fillColor: div((byCode[code] || {}).delta), fillOpacity: .95 });
  const tip = (code, nm) => { const r = byCode[code]; return `<b>${esc(r ? r.name : nm)}</b>` + (r && r.delta != null ? `<br>${fsigned(r.delta, 1)} ${t('pp')}` : ''); };
  ensureMap('t', 'tmap', style, tip, null);
  $('tmap-legend').innerHTML = `<span>${fsigned(-maxAbs, 0)} ${t('pp')}</span><span class="grad" style="background:linear-gradient(90deg,rgb(217,95,14),rgb(243,240,232),rgb(13,143,122))"></span><span>${fsigned(maxAbs, 0)} ${t('pp')}</span>`;
  // sortable table
  const cols = [{ k: 'name', l: t('th_prov') }];
  hours.forEach(hh => { cols.push({ k: 'h' + hh, l: hh }); cols.push({ k: 'b' + hh, l: hh + ' · ' + t('y2023') }); });
  cols.push({ k: 'delta', l: t('th_delta') + ' ' + lastH });
  const { k, asc } = S.sort;
  rows.sort((a, b) => { const x = a[k], y = b[k]; const c = typeof x === 'string' ? x.localeCompare(y, 'es') : (x == null ? -1e9 : x) - (y == null ? -1e9 : y); return asc ? c : -c; });
  let h = '<table class="t"><thead><tr>' + cols.map(c => `<th class="sortable${c.k === k ? ' on' + (asc ? ' asc' : '') : ''}" data-sort="${c.k}">${esc(c.l)}</th>`).join('') + '</tr></thead><tbody>';
  rows.forEach(r => { h += `<tr><td class="pn">${esc(r.name)}</td>` + cols.slice(1, -1).map(c => `<td class="num${c.k[0] === 'b' ? ' dim' : ''}">${r[c.k] != null ? fnum(r[c.k], 1) : '–'}</td>`).join('') + `<td class="num">${r.delta == null ? '–' : `<span class="${r.delta > 0 ? 'pos' : 'neg'}">${fsigned(r.delta, 1)}</span>`}</td></tr>`; });
  $('tu-table').innerHTML = h + '</tbody></table>';
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'), th = e.target.closest('th[data-sort]');
  if (th) { const k = th.dataset.sort; S.sort = { k, asc: S.sort.k === k ? !S.sort.asc : k === 'name' }; renderTurnout(); return; }
  if (!b) return;
  if (b.dataset.lang) { S.lang = b.dataset.lang; try { localStorage.setItem('es26_lang', S.lang); } catch (x) {} render(); }
  else if (b.dataset.party) { S.selParty = b.dataset.party; document.querySelectorAll('#dist-chips button').forEach(x => x.classList.toggle('on', x.dataset.party === S.selParty)); renderDist(); }
});
$('prov-select').addEventListener('change', e => {
  S.selProv = e.target.value || null; renderProvPanel();
  if (maps.f) maps.f.layer.eachLayer(l => l.setStyle(maps.f.styleFn(l.feature.properties.code)));
});
window.addEventListener('hashchange', showTab);
S.tab = curTab(); showTab();
load(); setInterval(load, POLL_MS);
