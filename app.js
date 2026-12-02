/* Spain 2026 general election - live projection dashboard. No build step, no CDNs. Needs common.js. */
/* Left-to-right ideological order; unknown ids go where "*" is. */
const ORDER = ['PODEMOS','SUMAR','FA','COMPROMIS','BILDU','ERC','BNG','PSOE','PNV','JUNTS','CC','*','UPN','PP','SALF','VOX'];
const SMALL_WORDS = ['de','del','la','las','los','el','y','i'];
const FALLBACK_COLORS = { ADELANTE: '#2e9e4f', SORIAYA: '#b5651d', PACMA: '#8dc63f', A66: '#c06fb0', TERUEL: '#d4a017', UPN: '#05437a', CC: '#E8C900', NC: '#e0b000', SUMAR: '#FF0B57', PP: '#0556a1', PSOE: '#e11318', VOX: '#1EC118', FA: '#B8D856', PODEMOS: '#8A64E9', COMPROMIS: '#F15722', ERC: '#FF4D5A', BILDU: '#8CB500', PNV: '#288a59', JUNTS: '#00C5B3', BNG: '#76b2e1', SALF: '#9D4F2A' }
const CALC_DEFAULT = ['PP', 'PSOE', 'VOX', 'FA', 'PODEMOS', 'COMPROMIS', 'ERC', 'BILDU', 'PNV', 'JUNTS', 'BNG', 'CC', 'UPN', 'SALF'];;

/* Calculator presets (ids missing from the simulations are ignored). */
const PRESETS = {
  ppvox: ['PP', 'VOX'],
  right: ['PP', 'VOX', 'UPN', 'CC'],
  inv23: ['PSOE', 'FA', 'PODEMOS', 'COMPROMIS', 'ERC', 'BILDU', 'PNV', 'BNG', 'NC', 'JUNTS', 'CC'],
  gran: ['PP', 'PSOE'],
  clear: []
};

/* Seat cartogram: INE code -> [col, row] on an approximate geographic grid, short name, licence-plate code. */
const GRID = {
  '15':[0,0],'27':[1,0],'33':[2,0],'39':[3,0],'48':[4,0],'20':[5,0],
  '36':[0,1],'32':[1,1],'24':[2,1],'34':[3,1],'09':[4,1],'01':[5,1],'31':[6,1],'22':[7,1],'25':[8,1],'17':[9,1],
  '49':[2,2],'47':[3,2],'40':[4,2],'26':[5,2],'42':[6,2],'50':[7,2],'43':[8,2],'08':[9,2],
  '37':[2,3],'05':[3,3],'28':[4,3],'19':[5,3],'16':[6,3],'44':[7,3],'12':[8,3],
  '10':[3,4],'45':[4,4],'13':[5,4],'02':[6,4],'46':[7,4],'07':[9,4],
  '06':[3,5],'14':[4,5],'23':[5,5],'30':[6,5],'03':[7,5],
  '21':[3,6],'41':[4,6],'18':[5,6],'04':[6,6],
  '11':[4,7],'29':[5,7],'52':[6,7],
  '38':[0,8],'35':[1,8],'51':[4,8]
};
const SHORT = {
  '15':'A Coruña','27':'Lugo','33':'Asturias','39':'Cantabria','48':'Bizkaia','20':'Gipuzkoa','36':'Pontevedra','32':'Ourense','24':'León','34':'Palencia','09':'Burgos','01':'Álava','31':'Navarra','22':'Huesca','25':'Lleida','17':'Girona',
  '49':'Zamora','47':'Valladolid','40':'Segovia','26':'La Rioja','42':'Soria','50':'Zaragoza','43':'Tarragona','08':'Barcelona','37':'Salamanca','05':'Ávila','28':'Madrid','19':'Guadalajara','16':'Cuenca','44':'Teruel','12':'Castellón',
  '10':'Cáceres','45':'Toledo','13':'C. Real','02':'Albacete','46':'València','07':'Baleares','06':'Badajoz','14':'Córdoba','23':'Jaén','30':'Murcia','03':'Alicante','21':'Huelva','41':'Sevilla','18':'Granada','04':'Almería',
  '11':'Cádiz','29':'Málaga','52':'Melilla','38':'Tenerife','35':'Las Palmas','51':'Ceuta'
};
const PLATE = {
  '15':'C','27':'LU','33':'O','39':'S','48':'BI','20':'SS','36':'PO','32':'OR','24':'LE','34':'P','09':'BU','01':'VI','31':'NA','22':'HU','25':'L','17':'GI',
  '49':'ZA','47':'VA','40':'SG','26':'LO','42':'SO','50':'Z','43':'T','08':'B','37':'SA','05':'AV','28':'M','19':'GU','16':'CU','44':'TE','12':'CS',
  '10':'CC','45':'TO','13':'CR','02':'AB','46':'V','07':'IB','06':'BA','14':'CO','23':'J','30':'MU','03':'A','21':'H','41':'SE','18':'GR','04':'AL',
  '11':'CA','29':'MA','52':'ML','38':'TF','35':'GC','51':'CE'
};

const I18N = {
  es: {
    pend: 'Pendiente', pend_s: 'pendiente', mb_pend: 'Esperando el inicio del escrutinio · los primeros datos llegan a las 21:00 (hora de Madrid)',
    hemi_p_pend: 'Pendiente: el Congreso se dibuja con los primeros datos. Mientras tanto podés ver cómo quedó en 2023.', pend_calc: 'Se activa con los primeros datos', nat_pend: 'Pendiente: la tabla se llena con los primeros datos.',
    play_pend: 'Pendiente: se calcula con los primeros datos.', ccaa_pend: 'pendiente', sum_note_pend: 'Escrutinio pendiente: por ahora sólo se muestra 2023.', panel_pend: 'Pendiente: el reparto se calcula con los primeros datos.', comp_2023: 'Composición 2023',
    hist_empty: 'La evolución empieza con el primer dato', sen_pend: '2026: pendiente', head_pp: 'Partido Popular', head_pend: 'pendiente',
    brand: 'Generales 29N', title: 'Elecciones generales 29N · Proyección',
    nav_proj: 'Proyección', nav_polls: 'Encuestas', nav_turnout: 'Participación',
    updated: 'Actualizado', tz: 'hora de Madrid', counted: 'Mesas escrutadas', census_counted: 'Censo escrutado:', first_results: 'Los primeros datos llegan a las 21:00 (hora de Madrid).',
    turnout: 'Participación', turnout_avance: 'Participación · avance', partial: 'parcial', projected: 'proyectada', at_hour: 'a las',
    mb_live: 'Proyección con {p} escrutado', mb_final: 'Resultado provisional', mb_pre: 'Esperando los primeros resultados a las 21:00 (hora de Madrid)',
    m_proj: 'Proyección', m_off: 'Recuento oficial ahora', v_tiles: 'Cartograma', v_map: 'Mapa',
    head_most: 'probabilidad de ganar más escaños', head_maj: 'probabilidad de sumar 176 o más', head_maj_s: 'PP + Vox', head_sims: 'simulaciones',
    hemi_h: 'Congreso', hemi_p_proj: 'Reparto central: la suma de los escaños de cada provincia según la proyección. De izquierda a derecha; la línea marca el escaño 176.',
    hemi_p_off: 'Escaños que asigna hoy el recuento provisional de Interior, con lo escrutado hasta ahora.',
    hemi_p_y23: 'Resultado de 2023. Sumar y otras candidaturas sin desglose aparecen en gris.',
    hemi_c: 'escaños', hemi_maj: 'mayoría 176', hemi_unassigned: 'Sin asignar', hemi_y23_other: 'Sumar y otros (2023)',
    off_none: 'El recuento oficial todavía no asigna escaños.',
    calc_h: 'Calculadora de pactos', calc_p: 'Tocá un partido para pasarlo de No a Sí y a Abstención. Se calcula sobre las simulaciones conjuntas.',
    st_yes: 'Sí', st_abs: 'Abst.', st_no: 'No',
    pr_ppvox: 'PP + Vox', pr_right: 'PP + Vox + UPN + CC', pr_inv: 'Bloque de investidura 2023', pr_gran: 'Gran coalición', pr_clear: 'Limpiar',
    calc_yes: 'Escaños a favor (Sí)', calc_abs1: 'P(Sí ≥ 176)', calc_abs1_s: 'Mayoría absoluta, 1ª votación', calc_simple: 'P(Sí > No)', calc_simple_s: 'Mayoría simple, 2ª votación',
    calc_no: 'No', calc_abs: 'Abstención', calc_med: 'mediana', calc_nosims: 'Sin simulaciones conjuntas todavía.',
    nat_h: 'Resultados nacionales', nat_p_live: 'Escaños (reparto central, el mismo del hemiciclo, con intervalo del 90 %) y voto por partido. Tocá una fila para ver la distribución de escaños.',
    th_party: 'Partido', th_seats: 'Escaños', th_range: 'Intervalo 90 %', th_vs23: 'vs 2023', th_off: 'Oficial ahora', th_pctproj: 'Voto % proy.', th_pctfc: 'Voto %', th_part: '% parcial', th_2023: '% 2023', dist_for: 'Distribución de escaños de', dist_y: 'Probabilidad',
    prov_h: 'Escaños por provincia', prov_p: 'Cada provincia es un reparto D\'Hondt aparte. Cada punto es un escaño, coloreado por partido. Tocá una provincia para ver el detalle.',
    lg_ring: 'Escaño en juego: el borde es de quien lo tiene y el centro, de quien podría ganarlo', lg_amber: 'Borde ámbar: el reparto puede cambiar (20 % o más)', lg_empty: 'Sin asignar',
    prov_select: 'Elegir provincia…', pick_prov: 'Elegí una provincia en el cartograma o en el mapa.',
    seats_of: 'escaños', counted_in: 'escrutado',
    strip_proj: 'Proyección', strip_off: 'Oficial ahora', strip_y23: '2023', strip_off_none: 'sin escaños oficiales aún',
    th_projv: 'Proyectado', th_ci: 'Intervalo', th_prob: 'Probabilidad', th_chg: 'vs 2023',
    last_seat: 'Último escaño', vs: 'frente a', by: 'por', votes_word: 'votos',
    p_change: 'Probabilidad de que el reparto final sea exactamente este',
    play_h: 'Escaños en juego', play_p: 'Las 15 provincias donde el reparto central es más frágil. Hoy: {n} de 52 con un escaño en juego (20 % o más de probabilidad de que cambie).',
    th_prov: 'Provincia', th_dispute: 'Disputa', th_sit: 'Situación', th_margin: 'Margen',
    sit_lose: '{a} pierde su último escaño en el {p} de las simulaciones', sit_win: '; {b} lo gana en el {q}', sit_win_only: '{b} gana un escaño en el {q} de las simulaciones', sit_none: 'Reparto estable',
    ccaa_h: 'Por comunidad autónoma', ccaa_p: 'Escaños centrales por partido, con el intervalo y la diferencia con 2023. Tocá una comunidad para resaltar sus provincias en el cartograma.',
    th_ccaa: 'Comunidad', th_n: 'Escaños',
    sum_h_live: 'Resumen del escrutinio', sum_h_fc: 'Participación frente a 2023', sum_votantes: 'Votantes', sum_abst: 'Abstención', sum_nulos: 'Votos nulos', sum_blancos: 'Votos en blanco',
    th_now: 'Ahora', th_pct: '%', th_y2023: '2023', th_pct23: '% 2023', th_hora: 'Hora', th_2026: '2026', th_dpp: 'Dif. (pp)', no_sum: 'Todavía no hay avances de participación.',
    muni_h: 'Buscador de municipios', muni_p: 'Escribí el nombre de un municipio para ver su resultado parcial y el de 2023.', muni_ph: 'Buscar municipio…',
    muni_loading: 'Cargando municipios…', muni_err: 'La base de municipios todavía no está disponible.', muni_none: 'Sin coincidencias.', muni_nodata: 'sin datos aún', muni_2026: '2026 parcial %', muni_2023: '2023 %',
    sen_h: 'Senado', sen_p: 'Recuento oficial provisional · sin proyección.', sen_2026: '2026 · recuento provisional', sen_2023: '2023', sen_none: 'Todavía no hay datos del Senado.', sen_total: 'senadores',
    hist_h: 'Evolución de la noche', hist_p: 'Mediana y banda del 90 % a medida que avanza el escrutinio.', hist_seats: 'Escaños', hist_pct: 'Voto %', map_leader: 'lidera',
    live_ok: 'En vivo', live_err: 'Sin conexión; datos de', live_final: 'Resultado provisional', live_pre: 'Pendiente', method_h: 'Metodología',
    method_live: 'Los datos son los resultados provisionales del Ministerio del Interior por municipio. Para estimar el voto pendiente se ajusta una regresión ecológica del voto 2026 sobre la composición del voto de 2023 en cada municipio, usando los municipios ya escrutados e incluyendo el tamaño del municipio y efectos por provincia. El voto que falta se proyecta con ese modelo y se agrega por provincia. Se realizan cientos de simulaciones que reparten los escaños con la regla D\'Hondt y un umbral del 3 % en cada provincia; los intervalos son del 90 %.',
    method_common: 'El reparto central es la regla D\'Hondt aplicada a la proyección central de cada provincia; la calculadora de pactos usa las simulaciones conjuntas, que respetan la correlación entre provincias.',
    method_note: 'Los resultados provisionales no incluyen el voto CERA (residentes en el extranjero), cuyo escrutinio es posterior y puede mover algún último escaño.',
    foot: 'Proyección estadística, no es un resultado oficial. Se actualiza cada 90 segundos.'
  },
  en: {
    pend: 'Pending', pend_s: 'pending', mb_pend: 'Waiting for the count to start · the first data arrive at 21:00 (Madrid time)',
    hemi_p_pend: 'Pending: Congress is drawn with the first data. Meanwhile you can see how it ended in 2023.', pend_calc: 'Activates with the first data', nat_pend: 'Pending: the table fills in with the first data.',
    play_pend: 'Pending: computed with the first data.', ccaa_pend: 'pending', sum_note_pend: 'Count pending: only 2023 is shown for now.', panel_pend: 'Pending: the allocation is computed with the first data.', comp_2023: '2023 composition',
    hist_empty: 'The trend starts with the first data point', sen_pend: '2026: pending', head_pp: 'Partido Popular', head_pend: 'pending',
    brand: 'Spain 29N', title: 'Spain general election · Projection',
    nav_proj: 'Projection', nav_polls: 'Polls', nav_turnout: 'Turnout',
    updated: 'Updated', tz: 'Madrid time', counted: 'Polling stations counted', census_counted: 'Electorate counted:', first_results: 'The first data arrive at 21:00 (Madrid time).',
    turnout: 'Turnout', turnout_avance: 'Turnout · latest report', partial: 'partial', projected: 'projected', at_hour: 'at',
    mb_live: 'Projection with {p} counted', mb_final: 'Provisional result', mb_pre: 'Waiting for first results at 21:00 (Madrid time)',
    m_proj: 'Projection', m_off: 'Official count now', v_tiles: 'Cartogram', v_map: 'Map',
    head_most: 'probability of winning the most seats', head_maj: 'probability of reaching 176 or more', head_maj_s: 'PP + Vox', head_sims: 'simulations',
    hemi_h: 'Congress', hemi_p_proj: 'Central allocation: the sum of each province\'s seats under the projection. Left to right; the line marks the 176th seat.',
    hemi_p_off: 'Seats the Interior Ministry\'s provisional count assigns today, with what has been counted so far.',
    hemi_p_y23: '2023 result. Sumar and other lists without a breakdown are shown in grey.',
    hemi_c: 'seats', hemi_maj: '176 majority', hemi_unassigned: 'Unassigned', hemi_y23_other: 'Sumar and others (2023)',
    off_none: 'The official count does not assign any seats yet.',
    calc_h: 'Coalition calculator', calc_p: 'Click a party to cycle it from No to Yes to Abstain. Computed over the joint simulations.',
    st_yes: 'Yes', st_abs: 'Abst.', st_no: 'No',
    pr_ppvox: 'PP + Vox', pr_right: 'PP + Vox + UPN + CC', pr_inv: '2023 investiture bloc', pr_gran: 'Grand coalition', pr_clear: 'Clear',
    calc_yes: 'Seats in favour (Yes)', calc_abs1: 'P(Yes ≥ 176)', calc_abs1_s: 'Absolute majority, 1st vote', calc_simple: 'P(Yes > No)', calc_simple_s: 'Simple majority, 2nd vote',
    calc_no: 'No', calc_abs: 'Abstain', calc_med: 'median', calc_nosims: 'No joint simulations yet.',
    nat_h: 'National results', nat_p_live: 'Seats (central allocation, same as the hemicycle, with 90% interval) and vote by party. Click a row to see its seat distribution.',
    th_party: 'Party', th_seats: 'Seats', th_range: '90% interval', th_vs23: 'vs 2023', th_off: 'Official now', th_pctproj: 'Vote % proj.', th_pctfc: 'Vote %', th_part: '% partial', th_2023: '% 2023', dist_for: 'Seat distribution for', dist_y: 'Probability',
    prov_h: 'Seats by province', prov_p: 'Each province is a separate D\'Hondt contest. Each dot is a seat, coloured by party. Click a province for the detail.',
    lg_ring: 'Seat in play: the border is who holds it, the centre who could win it', lg_amber: 'Amber border: the allocation may change (20% or more)', lg_empty: 'Unassigned',
    prov_select: 'Choose province…', pick_prov: 'Pick a province on the cartogram or the map.',
    seats_of: 'seats', counted_in: 'counted',
    strip_proj: 'Projection', strip_off: 'Official now', strip_y23: '2023', strip_off_none: 'no official seats yet',
    th_projv: 'Projected', th_ci: 'Interval', th_prob: 'Probability', th_chg: 'vs 2023',
    last_seat: 'Last seat', vs: 'vs', by: 'by', votes_word: 'votes',
    p_change: 'Probability the final allocation is exactly this one',
    play_h: 'Seats in play', play_p: 'The 15 provinces where the central allocation is most fragile. Today: {n} of 52 have a seat in play (20% or more chance it changes).',
    th_prov: 'Province', th_dispute: 'Contest', th_sit: 'Situation', th_margin: 'Margin',
    sit_lose: '{a} loses its last seat in {p} of simulations', sit_win: '; {b} wins it in {q}', sit_win_only: '{b} wins a seat in {q} of simulations', sit_none: 'Stable allocation',
    ccaa_h: 'By autonomous community', ccaa_p: 'Central seats per party, with the interval and the change vs 2023. Click a community to highlight its provinces on the cartogram.',
    th_ccaa: 'Community', th_n: 'Seats',
    sum_h_live: 'Count summary', sum_h_fc: 'Turnout vs 2023', sum_votantes: 'Voters', sum_abst: 'Abstention', sum_nulos: 'Spoiled votes', sum_blancos: 'Blank votes',
    th_now: 'Now', th_pct: '%', th_y2023: '2023', th_pct23: '% 2023', th_hora: 'Time', th_2026: '2026', th_dpp: 'Chg. (pp)', no_sum: 'No turnout reports yet.',
    muni_h: 'Municipality search', muni_p: 'Type a municipality name to see its partial result and its 2023 result.', muni_ph: 'Search municipality…',
    muni_loading: 'Loading municipalities…', muni_err: 'The municipality database is not available yet.', muni_none: 'No matches.', muni_nodata: 'no data yet', muni_2026: '2026 partial %', muni_2023: '2023 %',
    sen_h: 'Senate', sen_p: 'Official provisional count · no projection.', sen_2026: '2026 · provisional count', sen_2023: '2023', sen_none: 'No Senate data yet.', sen_total: 'senators',
    hist_h: 'Election night trend', hist_p: 'Median and 90% band as the count progresses.', hist_seats: 'Seats', hist_pct: 'Vote %', map_leader: 'leads',
    live_ok: 'Live', live_err: 'Offline; data from', live_final: 'Provisional result', live_pre: 'Waiting', method_h: 'Methodology',
    method_live: 'Data are the Interior Ministry\'s provisional results by municipality. To estimate the pending vote, an ecological regression of the 2026 vote on each municipality\'s 2023 vote composition is fitted on the municipalities already counted, with municipality size and province effects. The remaining vote is projected with that model and aggregated by province. We run hundreds of simulations that allocate seats with the D\'Hondt rule and a 3% threshold in each province; intervals are 90%.',
    method_common: 'The central allocation is D\'Hondt applied to each province\'s central projection; the coalition calculator uses the joint simulations, which preserve the correlation across provinces.',
    method_note: 'Provisional results exclude the CERA vote (residents abroad), which is counted later and can move a last seat.',
    foot: 'Statistical projection, not an official result. Refreshes every 90 seconds.'
  }
};

/* ---------- state ---------- */
const S = { lang: 'es', data: null, hist: [], selProv: null, selParty: null, histMode: 'seats', lastOk: null, failed: false,
  hemiMode: 'proj', pvMode: 'proj', pvView: 'tiles', calc: null, expParty: null, selCcaa: null,
  munis: null, munisState: 'idle', muniSel: null };
try { const l = localStorage.getItem('es26_lang'); if (l === 'es' || l === 'en') S.lang = l; } catch (e) {}
{ const ql = new URLSearchParams(location.search).get('lang'); if (ql === 'es' || ql === 'en') S.lang = ql; }  // ?lang=en para links y capturas
const t = k => (I18N[S.lang][k] != null ? I18N[S.lang][k] : k);
const $ = id => document.getElementById(id);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const loc = () => (S.lang === 'es' ? 'es-ES' : 'en-GB');
const fnum = (v, d = 0) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: true });
const fpct = (v, d = 1) => v == null || isNaN(v) ? '–' : fnum(v, d) + (S.lang === 'es' ? ' %' : '%');
const fsigned = (v, d = 0) => v == null || isNaN(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fnum(Math.abs(v), d);
function pretty(n) {
  return String(n || '').toLowerCase().split(' ').map((w, i) => (i && SMALL_WORDS.includes(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    .replace(/(\/)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const status = () => (S.data && S.data.status) || 'pre';
/* Before the count (status "pre", or the legacy "forecast") everything is drawn empty / pending. */
const isPend = () => !S.data || ['pre', 'forecast'].includes(status());
const COLOR_EXTRA = {};
function collectColors(d) {
  (d.parl_2023 || []).forEach(x => { if (x.color) COLOR_EXTRA[x.id] = x.color; });
  (d.provinces || []).forEach(p => (p.parl_2023 || []).forEach(x => { if (x.color && !COLOR_EXTRA[x.id]) COLOR_EXTRA[x.id] = x.color; }));
  ((d.senate && d.senate.parties_2023) || []).forEach(x => { if (x.color && !COLOR_EXTRA['S:' + x.id]) COLOR_EXTRA['S:' + x.id] = x.color; });
}
const partyMap = () => { const m = {}; ((S.data && S.data.parties) || []).forEach(p => m[p.id] = p); return m; };
function pcol(id) {
  const p = partyMap()[id]; if (p) return p.color;
  if (COLOR_EXTRA[id]) return COLOR_EXTRA[id];
  if (FALLBACK_COLORS[id]) return FALLBACK_COLORS[id];
  let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h},45%,45%)`;
}
const pname = id => { const p = partyMap()[id]; return p ? p.name : id; };
const total = () => (S.data && S.data.total_seats) || 350;
const majority = () => (S.data && S.data.majority) || 176;
const provData = code => ((S.data && S.data.provinces) || []).find(p => p.code === code);
const provName = p => pretty(p.name);
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ---------- i18n ---------- */
function applyI18n() {
  document.documentElement.lang = S.lang;
  document.body.classList.toggle('mode-pend', isPend());
  document.body.classList.toggle('mode-live', !isPend());
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  document.querySelectorAll('[data-ph]').forEach(el => { el.placeholder = t(el.dataset.ph); });
  document.title = t('title');
  document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === S.lang));
  const sync = (sel, attr, val) => document.querySelectorAll(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
  sync('#hemi-seg', 'hmode', S.hemiMode); sync('#pv-mode', 'pvmode', S.pvMode); sync('#pv-view', 'pvview', S.pvView); sync('#hist-seg', 'hm', S.histMode);
}

/* ---------- data ---------- */
async function load() {
  const q = '?t=' + Date.now();
  const base = await dataBase();
  const sample = new URLSearchParams(location.search).get('sample');
  const file = sample ? sample + '_sample.json' : 'data.json';
  try {
    const [d, h] = await Promise.all([
      fetch(base + file + q, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('data ' + r.status); return r.json(); }),
      fetch(base + 'history.json' + q, { cache: 'no-store' }).then(r => r.ok ? r.json() : []).catch(() => S.hist)
    ]);
    S.data = d; S.hist = Array.isArray(h) ? h : []; S.failed = false; S.lastOk = d.updated;
    if (isPend() && S.hemiMode === 'off') S.hemiMode = 'proj';
    if (isPend() && S.pvMode === 'off') S.pvMode = 'proj';
    collectColors(d);
  } catch (e) {
    console.warn('load failed', e); S.failed = true;
  }
  render();
}

/* ---------- render ---------- */
function render() {
  if (!S.data) { setLive(); return; }
  initSelection();
  applyI18n();
  renderHeader(); renderHeads(); renderHemicycle(); renderCalc(); renderNat(); renderProvSection(); renderProvPanel(); renderPlay();
  renderCcaa(); renderSummary(); renderMuniOut(); renderSenate(); renderHist(); renderMethod(); setLive();
}
function initSelection() {
  const ps = S.data.provinces || [];
  if ((!S.selProv || !provData(S.selProv)) && ps.length) S.selProv = ps.slice().sort((a, b) => (a.p_modal == null ? 1 : a.p_modal) - (b.p_modal == null ? 1 : b.p_modal))[0].code;
}
function setLive() {
  const el = $('live'), d = S.data;
  el.classList.remove('err', 'warn');
  let txt;
  if (S.failed) { el.classList.add('err'); txt = t('live_err') + ' ' + (S.lastOk || '–'); }
  else if (d && isPend()) { el.classList.add('warn'); txt = t('live_pre'); }
  else if (d && status() === 'final') txt = t('live_final');
  else txt = t('live_ok') + (d ? ' · ' + d.updated.slice(-5) : '');
  $('live-t').textContent = txt;
}
function latestAvance() { const a = (S.data.turnout_avances || []); return a.length ? a[a.length - 1] : null; }
function renderHeader() {
  const d = S.data, st = status(), pend = isPend();
  $('h-updated').textContent = d.updated || '–';
  const b = $('banner');
  b.className = 'banner mb-' + (pend ? 'pre' : st);
  b.textContent = pend ? t('mb_pend') : st === 'final' ? t('mb_final') : t('mb_live').replace('{p}', fpct(d.counted_pct));
  if (pend) {
    $('h-counted').textContent = '—'; $('h-bar').style.width = '0%'; $('h-sub').textContent = t('first_results');
    const a = latestAvance();
    $('l-turn').textContent = t('turnout_avance');
    $('h-tp').textContent = a ? fpct(a.pct) : '–'; $('l-tp').textContent = a ? '2026 · ' + t('at_hour') + ' ' + a.hora : '';
    $('h-t23').textContent = a ? fpct(a.pct_2023) : fpct(d.turnout_2023); $('l-t23').textContent = a ? '2023 · ' + t('at_hour') + ' ' + a.hora : '2023';
  } else {
    $('h-counted').textContent = fpct(d.counted_pct); $('h-bar').style.width = Math.max(0, Math.min(100, d.counted_pct)) + '%';
    $('h-sub').innerHTML = `${esc(t('census_counted'))} <b class="num">${fpct(d.census_counted_pct)}</b>`;
    $('l-turn').textContent = t('turnout'); $('h-tp').textContent = fpct(d.turnout_partial); $('l-tp').textContent = t('partial');
    $('h-tj').textContent = fpct(d.turnout_proj); $('h-t23').textContent = fpct(d.turnout_2023); $('l-t23').textContent = '2023';
  }
}

/* ---------- headline cards ---------- */
function renderHeads() {
  const el = $('heads'), d = S.data;
  if (isPend()) {
    el.innerHTML = [['PP', 'Partido Popular', t('head_most')], ['PSOE', 'PSOE', t('head_most')], ['PP + VOX', 'PP + VOX', t('head_maj')]].map(([id, nm, sub]) =>
      `<div class="first pendcard"><div class="lbl">${esc(nm)}</div><div class="big num dim">—</div><div class="mut">${esc(sub)} · ${esc(t('pend_s'))}</div></div>`).join('');
    return;
  }
  const pf = d.p_first || {};
  let h = ['PP', 'PSOE'].filter(id => pf[id] != null).map(id => {
    const top = pf[id] === Math.max(pf.PP || 0, pf.PSOE || 0);
    return `<div class="first${top ? ' lead' : ''}"><div class="lbl">${esc(pname(id))}</div><div class="big num" style="color:${pcol(id)}">${fnum(pf[id] * 100, 1)} %</div><div class="mut">${esc(t('head_most'))}${d.n_sims ? ' · ' + fnum(d.n_sims) + ' ' + t('head_sims') : ''}</div></div>`;
  }).join('');
  const r = calcFor({ PP: 'yes', VOX: 'yes' });
  if (r) h += `<div class="first"><div class="lbl">${esc(t('head_maj_s'))}</div><div class="big num">${fnum(r.pAbs * 100, 0)} %</div><div class="mut">${esc(t('head_maj'))} · ${r.yes[0]}–${r.yes[2]} ${esc(t('hemi_c'))}</div></div>`;
  el.innerHTML = h;
}

/* ---------- seat accessors ---------- */
function natSeats(p, mode) {
  const v = mode === 'off' ? p.seats_official : mode === 'y23' ? p.seats_2023 : (p.seats_modal_sum != null ? p.seats_modal_sum : p.seats_proj);
  return v == null ? null : v;
}
function provSeats(x, mode) {
  const v = mode === 'off' ? x.seats_official : mode === 'y23' ? x.seats_2023 : x.seats_modal;
  return v == null ? null : v;
}
function provOrder(p) {
  return p.parties.slice().sort((a, b) => (b.seats_modal || 0) - (a.seats_modal || 0) || (b.pct_proj || 0) - (a.pct_proj || 0) || a.id.localeCompare(b.id));
}
function provAlloc(p, mode) {
  if (mode === 'y23') {
    const out = (p.parl_2023 && p.parl_2023.length ? p.parl_2023 : p.parties.filter(x => x.seats_2023 > 0).map(x => ({ id: x.id, seats: x.seats_2023 })))
      .map(o => ({ id: o.id, n: o.seats })).filter(o => o.n > 0).sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
    return { list: out, free: Math.max(0, p.seats - out.reduce((a, o) => a + o.n, 0)) };
  }
  const out = provOrder(p).map(x => ({ id: x.id, n: provSeats(x, mode) || 0 })).filter(o => o.n > 0);
  const used = out.reduce((a, o) => a + o.n, 0);
  return { list: out, free: Math.max(0, p.seats - used) };
}
function provLeader(p, mode) {
  if (!p) return null;
  const m = mode || S.pvMode;
  if (m === 'y23') { const a = provAlloc(p, 'y23').list[0]; return a ? { id: a.id } : null; }
  if (!p.parties || !p.parties.length) return null;
  const best = p.parties.slice().sort((a, b) => (provSeats(b, m) || 0) - (provSeats(a, m) || 0) || (b.pct_proj || 0) - (a.pct_proj || 0))[0];
  return m === 'off' && !(provSeats(best, m) > 0) ? null : best;
}

/* ---------- hemicycle ---------- */
function orderIdx(id) { const i = ORDER.indexOf(id); return i < 0 ? ORDER.indexOf('*') : i; }
function natList(mode) {
  const d = S.data;
  if (mode === 'y23' && d.parl_2023 && d.parl_2023.length) return d.parl_2023.map(x => ({ id: x.id, n: x.seats || 0 }));
  if (mode === 'proj' && isPend()) return [];
  return d.parties.map(p => ({ id: p.id, n: natSeats(p, mode) || 0 }));
}
function renderHemicycle() {
  const d = S.data, tot = total(), svg = $('hemi'), mode = S.hemiMode, pendProj = isPend() && mode === 'proj';
  const ROWS = 10, R0 = 125, R1 = 330, cx = 350, cy = 350;
  const radii = Array.from({ length: ROWS }, (_, i) => R0 + i * (R1 - R0) / (ROWS - 1));
  const sumR = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map(r => Math.round(tot * r / sumR));
  counts[ROWS - 1] += tot - counts.reduce((a, b) => a + b, 0);
  const pts = [];
  radii.forEach((r, i) => { const n = counts[i]; for (let j = 0; j < n; j++) pts.push({ a: Math.PI - j * Math.PI / (n - 1), r }); });
  pts.sort((p, q) => q.a - p.a || p.r - q.r);
  const list = natList(mode).filter(o => o.n > 0).sort((a, b) => orderIdx(a.id) - orderIdx(b.id) || a.id.localeCompare(b.id));
  const seq = []; list.forEach(o => { for (let k = 0; k < o.n && seq.length < tot; k++) seq.push(o.id); });
  const assigned = seq.length;
  const sr = Math.min(9, Math.PI * R0 / counts[0] * 0.44);
  let h = '';
  pts.forEach((p, i) => {
    const id = seq[i]; const x = cx + p.r * Math.cos(p.a), y = cy - p.r * Math.sin(p.a);
    h += `<circle class="hs${id ? '' : ' grey'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sr.toFixed(1)}" fill="${id ? pcol(id) : css('--grey')}"${id ? '' : ' fill-opacity=".55"'}><title>${id ? esc(pname(id)) : esc(t('pend'))}</title></circle>`;
  });
  const maj = majority();
  if (pts.length >= maj) {
    const am = (pts[maj - 2].a + pts[maj - 1].a) / 2, c = Math.cos(am), s = Math.sin(am);
    h += `<line x1="${cx + (R0 - 20) * c}" y1="${cy - (R0 - 20) * s}" x2="${cx + (R1 + 18) * c}" y2="${cy - (R1 + 18) * s}" stroke="${css('--ink')}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    h += `<text x="${cx + (R1 + 24) * c}" y="${cy - (R1 + 24) * s - 2}" font-size="13" font-weight="700" text-anchor="middle" fill="${css('--ink')}">${maj}</text>`;
  }
  h += `<text id="hemi-center" x="${cx}" y="${cy - 30}" text-anchor="middle" font-family="Georgia,serif" font-size="46" font-weight="700" fill="${css('--ink')}">${pendProj ? '—' : assigned}</text>`;
  h += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="14" fill="${css('--mut')}">${pendProj ? t('pend') + ' · ' : ''}${t('hemi_c')} · ${t('hemi_maj')}</text>`;
  svg.innerHTML = h;
  $('hemi-p').textContent = pendProj ? t('hemi_p_pend') : t('hemi_p_' + mode) + (mode === 'off' && assigned === 0 ? ' ' + t('off_none') : '');
  const lg = $('hemi-legend'); lg.innerHTML = '';
  if (pendProj) { lg.innerHTML = `<span><i class="sw" style="background:${css('--grey')}"></i>${esc(t('pend'))} <b class="num">${tot}</b></span>`; return; }
  list.forEach(o => lg.insertAdjacentHTML('beforeend', `<span><i class="sw" style="background:${pcol(o.id)}"></i>${esc(o.id)} <b class="num">${o.n}</b></span>`));
  if (assigned < tot) lg.insertAdjacentHTML('beforeend', `<span><i class="sw" style="background:${css('--grey')}"></i>${esc(mode === 'y23' ? t('hemi_y23_other') : t('hemi_unassigned'))} <b class="num">${tot - assigned}</b></span>`);
}

/* ---------- coalition calculator (joint simulations) ---------- */
function calcIds() { return (S.data.sims && S.data.sims.parties) || []; }
function ensureCalc() {
  const ids = calcIds();
  if (!S.calc) { S.calc = {}; (PRESETS.ppvox).forEach(id => { if (ids.includes(id)) S.calc[id] = 'yes'; }); }
  ids.forEach(id => { if (!S.calc[id]) S.calc[id] = 'no'; });
}
/* Nearest-rank quantile on a sorted array: index round(q * (n - 1)). */
const quant = (arr, q) => arr[Math.round(q * (arr.length - 1))];
function calcFor(state) {
  const sims = S.data.sims; if (!sims || !sims.rows || !sims.rows.length) return null;
  const ids = sims.parties, tot = total();
  const yesI = [], absI = [];
  ids.forEach((id, i) => { if (state[id] === 'yes') yesI.push(i); else if (state[id] === 'abs') absI.push(i); });
  const yes = [], no = [], abs = []; let pAbs = 0, pSimple = 0;
  sims.rows.forEach(r => {
    const y = yesI.reduce((a, i) => a + r[i], 0), a = absI.reduce((s, i) => s + r[i], 0), n = tot - y - a;
    yes.push(y); no.push(n); abs.push(a);
    if (y >= majority()) pAbs++;
    if (y > n) pSimple++;
  });
  const n = yes.length, sy = yes.slice().sort((a, b) => a - b), sn = no.slice().sort((a, b) => a - b), sa = abs.slice().sort((a, b) => a - b);
  return { n, yes: [quant(sy, .05), quant(sy, .5), quant(sy, .95)], no: quant(sn, .5), abs: quant(sa, .5), pAbs: pAbs / n, pSimple: pSimple / n };
}
function renderCalc() {
  const pre = $('calc-presets');
  if (isPend() || !S.data.sims) {
    pre.querySelectorAll('button').forEach(b => { b.disabled = true; });
    $('calc-chips').innerHTML = CALC_DEFAULT.map(id => `<button class="cchip no" disabled style="opacity:.55" title="${esc(id)}"><b>${esc(id)}</b><small>${esc(t('st_no'))}</small></button>`).join('');
    $('calc-out').innerHTML = `<div class="kp"><div class="lbl">${t('calc_yes')}</div><div class="big num dim">—</div><div class="mut">${esc(t('pend_calc'))}</div></div>` +
      `<div class="kp2"><div class="kp"><div class="lbl">${t('calc_abs1')}</div><div class="big num dim" id="calc-pabs">—</div><div class="mut">${t('calc_abs1_s')}</div></div>` +
      `<div class="kp"><div class="lbl">${t('calc_simple')}</div><div class="big num dim" id="calc-psimple">—</div><div class="mut">${t('calc_simple_s')}</div></div></div>`;
    return;
  }
  pre.querySelectorAll('button').forEach(b => { b.disabled = false; });
  ensureCalc();
  const ids = calcIds();
  const label = { yes: t('st_yes'), abs: t('st_abs'), no: t('st_no') };
  $('calc-chips').innerHTML = ids.map(id => {
    const st = S.calc[id], col = pcol(id);
    const style = st === 'yes' ? `background:${col};border-color:${col}` : st === 'abs' ? `border-color:${col};border-style:dashed;background:${col}22` : '';
    return `<button class="cchip ${st}" data-cparty="${esc(id)}" style="${style}" title="${esc(pname(id))}"><b>${esc(id)}</b><small>${label[st]}</small></button>`;
  }).join('');
  const r = calcFor(S.calc), out = $('calc-out');
  if (!r) { out.innerHTML = `<p class="mut">${t('calc_nosims')}</p>`; return; }
  const pc = v => fnum(v * 100, 0) + (S.lang === 'es' ? ' %' : '%');
  out.innerHTML =
    `<div class="kp"><div class="lbl">${t('calc_yes')}</div><div class="big num">${r.yes[1]}</div><div class="mut num">${r.yes[0]}–${r.yes[2]} · 90 %</div>` +
    `<div class="mbar">${ibar(r.yes[0], r.yes[1], r.yes[2], total(), css('--ink'), majority())}</div></div>` +
    `<div class="kp2"><div class="kp"><div class="lbl">${t('calc_abs1')}</div><div class="big num" id="calc-pabs">${pc(r.pAbs)}</div><div class="mut">${t('calc_abs1_s')}</div></div>` +
    `<div class="kp"><div class="lbl">${t('calc_simple')}</div><div class="big num" id="calc-psimple">${pc(r.pSimple)}</div><div class="mut">${t('calc_simple_s')}</div></div></div>` +
    `<div class="mut num">${t('calc_no')}: ${r.no} · ${t('calc_abs')}: ${r.abs} (${t('calc_med')}) · ${fnum(r.n)} sim.</div>`;
}
function applyPreset(k) {
  const ids = calcIds(); S.calc = {};
  ids.forEach(id => { S.calc[id] = PRESETS[k].includes(id) ? 'yes' : 'no'; });
  renderCalc();
}

/* ---------- interval bar + national table ---------- */
function ibar(lo, med, hi, max, color, maj) {
  const pc = v => Math.max(0, Math.min(100, v / max * 100));
  return `<div class="ib"><div class="rng" style="left:${pc(lo)}%;width:${Math.max(1, pc(hi) - pc(lo))}%;background:${color}"></div>` +
    `<div class="med" style="left:${pc(med)}%;background:${color}"></div>${maj != null ? `<div class="maj" style="left:${pc(maj)}%"></div>` : ''}</div>`;
}
const deltaCell = (v, d = 0) => v == null || isNaN(v) ? '–' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${fsigned(v, d)}</span>`;
function renderNat() {
  killChart('exp');
  const d = S.data, pend = isPend();
  $('nat-p').textContent = t(pend ? 'nat_pend' : 'nat_p_live');
  const hd = `<table class="t nat"><thead><tr><th>${t('th_party')}</th><th>${t('th_seats')}</th><th>${t('th_range')}</th><th>${t('th_vs23')}</th><th>${t('th_off')}</th><th>${t('th_pctproj')}</th><th>${t('th_part')}</th><th>${t('th_2023')}</th></tr></thead><tbody>`;
  if (pend || !d.parties.length) { $('nat-table').innerHTML = hd + `<tr class="pendrow"><td colspan="8">${esc(t('pend'))}</td></tr></tbody></table>`; return; }
  const ps = d.parties, max = Math.max(...ps.map(p => p.seats_hi), 1);
  let h = hd;
  ps.forEach(p => {
    const open = S.expParty === p.id;
    h += `<tr class="xr${open ? ' open' : ''}" data-pid="${esc(p.id)}" tabindex="0"><td class="pn"><i class="sw" style="background:${p.color}"></i> ${esc(p.id)}</td><td class="num"><b>${p.seats_proj}</b> <span class="iv">(${p.seats_lo}–${p.seats_hi})</span></td>` +
      `<td class="ibc">${ibar(p.seats_lo, p.seats_proj, p.seats_hi, max, p.color)}</td><td class="num">${p.seats_2023 == null ? '–' : deltaCell(p.seats_proj - p.seats_2023)}</td>` +
      `<td class="num">${p.seats_official == null ? '–' : p.seats_official}</td>` +
      `<td class="num"><b>${fnum(p.pct_proj, 1)}</b> <span class="iv">(${fnum(p.pct_lo, 1)}–${fnum(p.pct_hi, 1)})</span></td>` +
      `<td class="num">${fnum(p.pct_partial, 1)}</td><td class="num dim">${fnum(p.pct_2023, 1)}</td></tr>`;
    if (open) h += `<tr class="xd"><td colspan="8"><div class="xd-t">${esc(t('dist_for'))} <b>${esc(p.name || p.id)}</b></div><div class="chart-box short"><canvas id="exp-chart"></canvas></div></td></tr>`;
  });
  $('nat-table').innerHTML = h + '</tbody></table>';
  if (S.expParty) drawExp();
}
const charts = {};
function killChart(k) { if (charts[k]) { charts[k].destroy(); charts[k] = null; } }
function chartDefaults() { Chart.defaults.color = css('--ink2'); Chart.defaults.font.family = css('--sans'); Chart.defaults.borderColor = css('--line'); }
function drawExp() {
  killChart('exp');
  const p = S.data.parties.find(x => x.id === S.expParty), cv = $('exp-chart'); if (!p || !cv) return;
  chartDefaults();
  const keys = Object.keys(p.seat_dist || {}).map(Number).sort((a, b) => a - b); if (!keys.length) return;
  const labels = []; for (let k = keys[0]; k <= keys[keys.length - 1]; k++) labels.push(k);
  charts.exp = new Chart(cv, {
    type: 'bar',
    data: { labels, datasets: [{ data: labels.map(k => (p.seat_dist[String(k)] || 0) * 100), backgroundColor: labels.map(k => k >= p.seats_lo && k <= p.seats_hi ? p.color : p.color + '55'), borderRadius: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: it => it[0].label + ' ' + t('hemi_c'), label: c => fpct(c.parsed.y, 1) } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: t('dist_y') + ' (%)' }, ticks: { callback: v => v + '%' } }, x: { grid: { display: false }, ticks: { maxTicksLimit: 20 } } } }
  });
}

/* ---------- province section: cartogram / map ---------- */
function inPlayMarks(p) {
  const risk = p.parties.filter(x => (x.seats_modal || 0) > 0 && (x.p_down || 0) >= .25).sort((a, b) => b.p_down - a.p_down);
  const chall = p.parties.filter(x => (x.p_up || 0) >= .25).sort((a, b) => b.p_up - a.p_up);
  if (!risk.length && chall.length) {
    const alt = p.parties.filter(x => (x.seats_modal || 0) > 0).sort((a, b) => (b.p_down || 0) - (a.p_down || 0))[0];
    if (alt) risk.push(alt);
  }
  const m = {};
  risk.forEach((x, i) => { (m[x.id] = m[x.id] || []).push(chall[i] ? chall[i].id : null); });
  return m;
}
function dotsOf(p, mode) {
  const a = provAlloc(p, mode), dots = [];
  const marks = mode === 'proj' && !isPend() ? inPlayMarks(p) : {};
  a.list.forEach(o => {
    for (let k = 0; k < o.n; k++) dots.push({ id: o.id });
    if (marks[o.id]) { const r = dots.length - 1; dots[r].ring = true; dots[r].core = marks[o.id][0]; }
  });
  for (let k = 0; k < a.free; k++) dots.push({ id: null });
  return dots;
}
function ccaaCodes() { const c = (S.data.ccaa || []).find(x => x.name === S.selCcaa); return c ? c.provinces : null; }
function renderTiles() {
  const svg = $('tiles'), ps = S.data.provinces || [], mode = S.pvMode, CELL = 100, hl = ccaaCodes();
  let h = `<rect x="4" y="${8 * CELL + 2}" width="${2 * CELL - 8}" height="${CELL - 4}" fill="none" stroke="${css('--mut')}" stroke-width="2" stroke-dasharray="8 6" rx="6"/>`;
  ps.forEach(p => {
    const g = GRID[p.code]; if (!g) return;
    const x0 = g[0] * CELL, y0 = g[1] * CELL, sel = S.selProv === p.code, unsure = p.p_modal != null && 1 - p.p_modal >= .2 && mode === 'proj';
    const dim = hl && !hl.includes(p.code);
    h += `<g class="tile${sel ? ' sel' : ''}" data-code="${p.code}" tabindex="0" role="button" aria-label="${esc(provName(p))}"${dim ? ' opacity=".28"' : ''}>`;
    h += `<title>${esc(provName(p))} · ${p.seats} ${t('seats_of')}${p.p_modal != null ? ' · ' + t('p_change') + ': ' + fpct(p.p_modal * 100, 0) : ''}</title>`;
    h += `<rect x="${x0 + 3}" y="${y0 + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="6" fill="${css('--card')}" stroke="${sel ? css('--ink') : hl && !dim ? css('--ink2') : unsure ? css('--warn') : css('--line')}" stroke-width="${sel ? 4 : unsure || (hl && !dim) ? 3.5 : 1.5}"/>`;
    h += `<text class="lg" x="${x0 + 50}" y="${y0 + 22}" text-anchor="middle" font-size="15" font-weight="600" fill="${css('--ink2')}">${esc(SHORT[p.code] || provName(p))}</text>`;
    h += `<text class="sm" x="${x0 + 50}" y="${y0 + 24}" text-anchor="middle" font-size="21" font-weight="700" fill="${css('--ink2')}">${PLATE[p.code] || ''}</text>`;
    const dots = dotsOf(p, mode), n = dots.length;
    const cols = n <= 3 ? n : Math.max(2, Math.ceil(Math.sqrt(n * 1.6))), rows = Math.ceil(n / cols);
    const pitch = Math.min(80 / cols, 58 / rows, 20), rad = Math.min(pitch * .42, 9);
    const top = y0 + 30 + (62 - rows * pitch) / 2 + pitch / 2;
    dots.forEach((d, i) => {
      const r = Math.floor(i / cols), c = i % cols, inRow = r === rows - 1 ? n - r * cols : cols;
      const cx = x0 + 50 + (c - (inRow - 1) / 2) * pitch, cy = top + r * pitch;
      if (!d.id && isPend() && mode === 'proj') h += `<circle class="dot pend" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${css('--grey')}" fill-opacity=".6"/>`;
      else if (!d.id) h += `<circle class="dot empty" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="none" stroke="${css('--grey')}" stroke-width="1.6"/>`;
      else if (d.ring) {
        h += `<circle class="dot ring" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad * 1.05).toFixed(1)}" fill="${css('--card')}" stroke="${pcol(d.id)}" stroke-width="${Math.max(1.8, rad * .42).toFixed(1)}"><title>${esc(d.id)}</title></circle>`;
        if (d.core) h += `<circle class="core" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad * .42).toFixed(1)}" fill="${pcol(d.core)}"/>`;
      } else h += `<circle class="dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${pcol(d.id)}"/>`;
    });
    h += '</g>';
  });
  $('tiles').innerHTML = h;
}
function renderPvLegend() {
  const lg = $('pv-legend'); const ps = S.data.provinces || [];
  let h = '';
  if (S.pvView === 'tiles') {
    const tot = {};
    ps.forEach(p => provAlloc(p, S.pvMode).list.forEach(o => { tot[o.id] = (tot[o.id] || 0) + o.n; }));
    if (isPend() && S.pvMode === 'proj') h += `<span><i class="sw" style="background:${css('--grey')}"></i>${esc(t('pend'))} <b class="num">${ps.reduce((a, p) => a + p.seats, 0)}</b></span>`;
    else Object.keys(tot).sort((a, b) => tot[b] - tot[a]).slice(0, 8).forEach(id => { h += `<span><i class="sw" style="background:${pcol(id)}"></i>${esc(id)} <b class="num">${tot[id]}</b></span>`; });
    if (S.pvMode === 'proj' && !isPend()) {
      h += `<span class="lgk"><svg width="22" height="16" viewBox="0 0 22 16"><circle cx="11" cy="8" r="6" fill="${css('--card')}" stroke="${css('--ink2')}" stroke-width="2.4"/><circle cx="11" cy="8" r="2.4" fill="${css('--mut')}"/></svg>${esc(t('lg_ring'))}</span>`;
      h += `<span class="lgk"><svg width="18" height="16" viewBox="0 0 18 16"><rect x="2" y="2" width="14" height="12" rx="3" fill="none" stroke="${css('--warn')}" stroke-width="2.4"/></svg>${esc(t('lg_amber'))}</span>`;
    } else if (S.pvMode === 'off') h += `<span class="lgk"><svg width="18" height="16" viewBox="0 0 18 16"><circle cx="9" cy="8" r="5.5" fill="none" stroke="${css('--grey')}" stroke-width="1.8"/></svg>${esc(t('lg_empty'))}</span>`;
  } else {
    const seen = {};
    ps.forEach(p => { const l = provLeader(p); if (l) seen[l.id] = (seen[l.id] || 0) + 1; });
    Object.keys(seen).sort((a, b) => seen[b] - seen[a]).forEach(id => { h += `<span><i class="sw" style="background:${pcol(id)}"></i>${esc(id)} <b class="num">${seen[id]}</b></span>`; });
    if (!h) h = `<span><i class="sw" style="background:${css('--grey')}"></i>${esc(t('pend'))}</span>`;
  }
  lg.innerHTML = h;
  const none = S.pvMode === 'off' && !ps.some(p => provAlloc(p, 'off').list.length);
  $('pv-note').textContent = none ? t('off_none') : '';
}
function renderProvSection() {
  const tiles = S.pvView === 'tiles';
  $('tiles-wrap').hidden = !tiles; $('map').hidden = tiles;
  renderTiles(); renderPvLegend();
  if (!tiles) { ensureMap().then(() => { map.invalidateSize(); renderMap(); }); }
}
let map = null, geoLayer = null, geoJson = null, insetRect = null, mapBounds = null, mapPromise = null;
function ensureMap() {
  if (mapPromise) return mapPromise;
  mapPromise = (async () => {
    map = L.map('map', { zoomControl: true, attributionControl: false, zoomSnap: .25, minZoom: 4, maxZoom: 9 });
    map.setView([39.5, -4], 5);
    try { geoJson = await fetch('geo/provinces.json').then(r => r.json()); } catch (e) { console.error('geo load failed', e); return; }
    geoLayer = L.geoJSON(geoJson, {
      style: f => provStyle(f.properties.code),
      onEachFeature: (f, layer) => {
        layer.on('click', () => selectProv(f.properties.code));
        layer.on('mouseover', () => layer.setStyle({ weight: 2, color: css('--ink') }));
        layer.on('mouseout', () => layer.setStyle(provStyle(f.properties.code)));
        layer.bindTooltip(() => provTip(f.properties.code), { sticky: true });
      }
    }).addTo(map);
    const cb = L.latLngBounds([]), main = L.latLngBounds([]);
    geoJson.features.forEach(f => { const b = L.geoJSON(f).getBounds(); (f.properties.canary ? cb : main).extend(b); });
    insetRect = L.rectangle(cb.pad(.12), { color: css('--mut'), weight: 1, dashArray: '4 3', fill: false, interactive: false }).addTo(map);
    mapBounds = main.extend(insetRect.getBounds());
    map.invalidateSize(); map.fitBounds(mapBounds, { padding: [6, 6] });
  })();
  return mapPromise;
}
function provStyle(code) {
  const p = provData(code), sel = S.selProv === code, hl = ccaaCodes();
  const base = { weight: sel ? 2.5 : .8, color: sel ? css('--ink') : css('--card'), fillOpacity: .85 };
  if (!p) return Object.assign(base, { fillColor: css('--grey'), fillOpacity: .5 });
  const l = provLeader(p);
  if (!l) return Object.assign(base, { fillColor: css('--grey'), fillOpacity: .4 });
  const op = (isPend() || S.pvMode === 'y23') ? .85 : .25 + .7 * Math.max(0, Math.min(100, p.counted_pct || 0)) / 100;
  return Object.assign(base, { fillColor: pcol(l.id), fillOpacity: hl && !hl.includes(code) ? op * .3 : op });
}
function provTip(code) {
  const p = provData(code), f = geoJson && geoJson.features.find(x => x.properties.code === code);
  const name = p ? provName(p) : (f ? f.properties.name : code);
  if (isPend() || !p) return `<b>${esc(name)}</b><br>${esc(t('pend_s'))}`;
  const l = provLeader(p);
  return `<b>${esc(name)}</b><br>${l ? esc(l.id) + ' ' + t('map_leader') : ''} · ${fpct(p.counted_pct, 0)} ${t('counted_in')}`;
}
function renderMap() {
  if (!geoLayer) return;
  geoLayer.eachLayer(l => l.setStyle(provStyle(l.feature.properties.code)));
  if (insetRect) insetRect.setStyle({ color: css('--mut') });
}
function selectProv(code) {
  S.selProv = code;
  if (S.pvView === 'tiles') renderTiles(); else renderMap();
  renderProvPanel(); renderPlay();
}

/* ---------- province panel ---------- */
function strip(p, mode, label) {
  const a = provAlloc(p, mode);
  let sq = '';
  a.list.forEach(o => { for (let k = 0; k < o.n; k++) sq += `<i class="sq" style="background:${pcol(o.id)}" title="${esc(o.id)}"></i>`; });
  for (let k = 0; k < a.free; k++) sq += `<i class="sq empty"></i>`;
  const note = mode === 'proj' && isPend() ? t('pend_s') : mode === 'off' && !a.list.length ? t('strip_off_none') : '';
  return `<div class="strip"><div class="sl">${esc(label)}</div><div class="sqs">${sq}</div>${note ? `<div class="mut sn">${esc(note)}</div>` : ''}</div>`;
}
function spark(x) {
  const keys = Object.keys(x.seat_dist || {}).map(Number).sort((a, b) => a - b);
  if (!keys.length) return '';
  const lo = keys[0], hi = keys[keys.length - 1], n = hi - lo + 1, bw = Math.max(3, Math.min(12, Math.floor(84 / n))), W = bw * n, mx = Math.max(...keys.map(k => x.seat_dist[String(k)]));
  let b = '', tip = [];
  for (let k = lo; k <= hi; k++) {
    const v = x.seat_dist[String(k)] || 0, hgt = Math.max(1, v / mx * 20);
    b += `<rect x="${(k - lo) * bw + .5}" y="${22 - hgt}" width="${bw - 1}" height="${hgt}" fill="${pcol(x.id)}"${k === x.seats_modal ? '' : ' fill-opacity=".4"'}/>`;
    tip.push(`${k}: ${fnum(v * 100, 0)}%`);
  }
  return `<svg class="spark" width="${W}" height="24" viewBox="0 0 ${W} 24"><title>${esc(tip.join(' · '))}</title>${b}<line x1="0" x2="${W}" y1="22.5" y2="22.5" stroke="${css('--line')}"/></svg>`;
}
function renderProvPanel() {
  const el = $('prov-panel'), pend = isPend(), p = provData(S.selProv);
  const sel = `<select id="prov-select" aria-label="Province"><option value="">${esc(t('prov_select'))}</option>` +
    (S.data.provinces || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'es')).map(q => `<option value="${q.code}"${q.code === S.selProv ? ' selected' : ''}>${esc(provName(q))}</option>`).join('') + '</select>';
  if (!p) { el.innerHTML = `<div class="ph">${sel}</div><p class="mut">${esc(t('pick_prov'))}</p>`; return; }
  let h = `<div class="ph"><div><h3>${esc(provName(p))}</h3><div class="mut">${p.seats} ${t('seats_of')}${pend ? ' · ' + esc(t('pend_s')) : ' · ' + fpct(p.counted_pct, 1) + ' ' + t('counted_in')}${p.ccaa ? ' · ' + esc(p.ccaa) : ''}</div></div>${sel}</div>`;
  h += strip(p, 'proj', t('strip_proj')) + (pend ? '' : strip(p, 'off', t('strip_off'))) + strip(p, 'y23', t('strip_y23'));
  if (pend) {
    const c = provAlloc(p, 'y23').list;
    h += `<div class="tbl"><table class="t"><thead><tr><th>${t('comp_2023')}</th><th>${t('th_seats')}</th></tr></thead><tbody>` + c.map(o => `<tr><td class="pn"><i class="sw" style="background:${pcol(o.id)}"></i> ${esc(o.id)}</td><td class="num"><b>${o.n}</b></td></tr>`).join('') + '</tbody></table></div>';
    h += `<div class="cs">${esc(t('panel_pend'))}</div>`;
    el.innerHTML = h; $('prov-select').addEventListener('change', e => { if (e.target.value) selectProv(e.target.value); }); return;
  }
  h += `<div class="tbl"><table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('th_part')}</th><th>${t('th_pctfc')}</th><th>${t('th_2023')}</th><th>${t('th_seats')}</th><th>${t('th_prob')}</th><th>${t('th_chg')}</th></tr></thead><tbody>`;
  p.parties.slice().sort((a, b) => (b.pct_proj || 0) - (a.pct_proj || 0)).forEach(x => {
    const dz = x.seats_2023 == null ? null : (x.seats_modal || 0) - x.seats_2023;
    h += `<tr><td class="pn"><i class="sw" style="background:${pcol(x.id)}"></i> ${esc(x.id)}</td><td class="num">${fnum(x.pct_partial, 1)}</td><td class="num"><b>${fnum(x.pct_proj, 1)}</b></td><td class="num dim">${fnum(x.pct_2023, 1)}</td>` +
      `<td class="num"><b>${x.seats_modal == null ? '–' : x.seats_modal}</b> <span class="iv">(${x.seats_lo}–${x.seats_hi})</span></td><td>${spark(x)}</td><td class="num">${dz == null ? '–' : deltaCell(dz)}</td></tr>`;
  });
  h += '</tbody></table></div>';
  const c = p.closest_seat;
  if (c) h += `<div class="cs">${t('last_seat')}: <b style="color:${pcol(c.last_party)}">${esc(c.last_party)}</b> ${t('vs')} <b style="color:${pcol(c.next_party)}">${esc(c.next_party)}</b>${c.margin_votes != null ? ` ${t('by')} <b class="num">${fnum(c.margin_votes)}</b> ${t('votes_word')}` : ''}</div>`;
  if (p.p_modal != null) h += `<div class="cs">${t('p_change')}: <b class="num">${fpct(p.p_modal * 100, 0)}</b></div>`;
  el.innerHTML = h;
  $('prov-select').addEventListener('change', e => { if (e.target.value) selectProv(e.target.value); });
}

/* ---------- seats in play ---------- */
function renderPlay() {
  if (isPend()) { $('play-p').textContent = t('play_pend'); $('play-list').innerHTML = `<p class="pendline">${esc(t('pend'))}</p>`; return; }
  const fc = false, ps = (S.data.provinces || []).filter(p => p.p_modal != null);
  $('play-p').textContent = t('play_p').replace('{n}', ps.filter(p => 1 - p.p_modal >= .2).length);
  const top = ps.slice().sort((a, b) => a.p_modal - b.p_modal).slice(0, 15);
  const pc = v => fpct(v * 100, 0);
  let h = `<table class="t play"><thead><tr><th>${t('th_prov')}</th><th>${t('th_dispute')}</th><th>${t('th_sit')}</th>${fc ? '' : `<th>${t('th_margin')}</th>`}</tr></thead><tbody>`;
  top.forEach(p => {
    const lose = p.parties.filter(x => (x.seats_modal || 0) > 0).sort((a, b) => (b.p_down || 0) - (a.p_down || 0))[0];
    const win = p.parties.slice().sort((a, b) => (b.p_up || 0) - (a.p_up || 0))[0];
    const hasL = lose && lose.p_down > 0, hasW = win && win.p_up > 0;
    const chip = x => `<b class="pch2" style="color:${pcol(x.id)}">${esc(x.id)}</b>`;
    const disp = (hasL ? chip(lose) : '–') + ' → ' + (hasW ? chip(win) : '–');
    let sit = hasL ? t('sit_lose').replace('{a}', `<b style="color:${pcol(lose.id)}">${esc(lose.id)}</b>`).replace('{p}', pc(lose.p_down)) + (hasW ? t('sit_win').replace('{b}', `<b style="color:${pcol(win.id)}">${esc(win.id)}</b>`).replace('{q}', pc(win.p_up)) : '')
      : hasW ? t('sit_win_only').replace('{b}', `<b style="color:${pcol(win.id)}">${esc(win.id)}</b>`).replace('{q}', pc(win.p_up)) : t('sit_none');
    const c = p.closest_seat;
    h += `<tr class="pr${p.code === S.selProv ? ' on' : ''}" data-code="${p.code}" tabindex="0"><td class="pn">${esc(provName(p))} <small class="mut">${p.seats}</small></td><td>${disp}</td><td class="sit">${sit}</td>` +
      (fc ? '' : `<td class="num">${c && c.margin_votes != null ? fnum(c.margin_votes) : '–'}</td>`) + '</tr>';
  });
  $('play-list').innerHTML = h + '</tbody></table>';
}

/* ---------- autonomous communities ---------- */
function renderCcaa() {
  const sec = $('sec-ccaa'), cc = S.data.ccaa || [];
  if (!cc.length) { $('ccaa-table').innerHTML = ''; sec.classList.add('nodata'); return; }
  sec.classList.remove('nodata');
  let h = `<table class="t ccaa"><thead><tr><th>${t('th_ccaa')}</th><th>${t('th_n')}</th><th class="l">${t('th_party')}</th></tr></thead><tbody>`;
  cc.slice().sort((a, b) => b.seats - a.seats).forEach(c => {
    const chips = c.parties.filter(x => (x.seats_modal || 0) > 0 || (x.seats_hi || 0) > 0).sort((a, b) => (b.seats_modal || 0) - (a.seats_modal || 0)).map(x => {
      const dz = x.seats_2023 == null ? null : (x.seats_modal || 0) - x.seats_2023;
      return `<span class="cc" style="border-color:${pcol(x.id)};background:${pcol(x.id)}1c"><i class="sw" style="background:${pcol(x.id)}"></i>${esc(x.id)} <b class="num">${x.seats_modal || 0}</b>` +
        `<small class="num">(${x.seats_lo}–${x.seats_hi})</small>${dz == null ? '' : `<small class="${dz > 0 ? 'pos' : dz < 0 ? 'neg' : ''} num">${fsigned(dz)}</small>`}</span>`;
    }).join('');
    h += `<tr class="cr${S.selCcaa === c.name ? ' on' : ''}" data-ccaa="${esc(c.name)}" tabindex="0"><td class="pn">${esc(c.name)}</td><td class="num">${c.seats}</td><td class="l">${chips ? `<div class="chipcell">${chips}</div>` : `<span class="mut">${esc(t('ccaa_pend'))}</span>`}</td></tr>`;
  });
  $('ccaa-table').innerHTML = h + '</tbody></table>';
}

/* ---------- count summary / turnout ---------- */
function renderSummary() {
  const pend = isPend(), d = S.data, sm = d.summary;
  $('sum-h').textContent = t('sum_h_live');
  $('sum-note').textContent = pend ? t('sum_note_pend') : '';
  let h = '';
  if (sm) {
    const rows = [['votantes', 'sum_votantes'], ['abstencion', 'sum_abst'], ['nulos', 'sum_nulos'], ['blancos', 'sum_blancos']];
    h += `<table class="t"><thead><tr><th></th>${pend ? '' : `<th>${t('th_now')}</th><th>${t('th_pct')}</th>`}<th>${t('th_y2023')}</th><th>${t('th_pct23')}</th>${pend ? '' : `<th>${t('th_dpp')}</th>`}</tr></thead><tbody>`;
    rows.forEach(([k, lab]) => { const r = sm[k]; if (!r) return;
      h += `<tr><td class="pn">${t(lab)}</td>` + (pend ? '' : `<td class="num">${fnum(r.now)}</td><td class="num"><b>${fnum(r.pct, 2)}</b></td>`) + `<td class="num dim">${fnum(r.y2023)}</td><td class="num dim">${fnum(r.pct_2023, 2)}</td>` +
        (pend ? '' : `<td class="num">${deltaCell(r.pct == null || r.pct_2023 == null ? null : r.pct - r.pct_2023, 2)}</td>`) + '</tr>'; });
    h += '</tbody></table>';
  }
  $('sum-table').innerHTML = h;
  const av = d.turnout_avances || [];
  $('avance-table').innerHTML = av.length ? `<table class="t"><thead><tr><th>${t('th_hora')}</th><th>${t('th_2026')}</th><th>${t('th_y2023')}</th><th>${t('th_dpp')}</th></tr></thead><tbody>` +
    av.map(a => `<tr><td class="pn">${esc(a.hora)}</td><td class="num"><b>${fpct(a.pct, 2)}</b></td><td class="num dim">${fpct(a.pct_2023, 2)}</td><td class="num">${deltaCell(a.pct - a.pct_2023, 1)}</td></tr>`).join('') + '</tbody></table>'
    : (h ? '' : `<p class="mut">${t('no_sum')}</p>`);
}

/* ---------- municipality search ---------- */
async function loadMunis() {
  if (S.munisState !== 'idle') return;
  S.munisState = 'loading'; muniMsg(t('muni_loading'));
  try {
    const base = await dataBase();
    const r = await fetch(base + 'munis.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' });
    if (!r.ok) throw new Error('munis ' + r.status);
    const arr = await r.json();
    arr.forEach(m => { m._k = norm(m.n); });
    S.munis = arr; S.munisState = 'ok'; muniMsg(''); muniSuggest();
  } catch (e) { console.warn('munis load failed', e); S.munisState = 'idle'; muniMsg(t('muni_err')); }
}
function muniMsg(txt) { $('muni-out').dataset.msg = txt || ''; if (!S.muniSel) $('muni-out').innerHTML = txt ? `<p class="mut">${esc(txt)}</p>` : ''; }
function muniSuggest() {
  const q = norm($('muni-q').value.trim()), ul = $('muni-list');
  if (!S.munis || !q) { ul.hidden = true; ul.innerHTML = ''; return; }
  const starts = [], inc = [];
  for (const m of S.munis) { if (m._k.startsWith(q)) starts.push(m); else if (m._k.includes(q)) inc.push(m); if (starts.length >= 8) break; }
  const res = starts.concat(inc).slice(0, 8);
  S.muniRes = res;
  ul.innerHTML = res.length ? res.map((m, i) => `<li><button type="button" data-muni="${i}"><b>${esc(pretty(m.n))}</b> <small class="mut">${esc(provNameByCode(m.p))}</small></button></li>`).join('') : `<li class="mut">${esc(t('muni_none'))}</li>`;
  ul.hidden = false;
}
const provNameByCode = c => { const p = provData(c); return p ? provName(p) : c; };
function renderMuniOut() {
  const out = $('muni-out'), m = S.muniSel; if (!m) return;
  const r = m.r || {}, a = m.a || {}, hasR = Object.keys(r).length > 0;
  const ids = Array.from(new Set(Object.keys(r).concat(Object.keys(a)))).sort((x, y) => Math.max(r[y] || 0, a[y] || 0) - Math.max(r[x] || 0, a[x] || 0));
  let h = `<div class="mres"><h3>${esc(pretty(m.n))}</h3><div class="mut">${esc(provNameByCode(m.p))}${hasR && m.c != null ? ' · ' + fpct(m.c, 1) + ' ' + t('counted_in') : ''}</div>` +
    `<table class="t"><thead><tr><th>${t('th_party')}</th><th>${t('muni_2026')}</th><th>${t('muni_2023')}</th></tr></thead><tbody>` +
    ids.map(id => `<tr><td class="pn"><i class="sw" style="background:${pcol(id)}"></i> ${esc(id)}</td><td class="num">${hasR ? (r[id] != null ? '<b>' + fnum(r[id], 1) + '</b>' : '–') : `<span class="mut">${esc(t('muni_nodata'))}</span>`}</td><td class="num dim">${a[id] != null ? fnum(a[id], 1) : '–'}</td></tr>`).join('') + '</tbody></table></div>';
  out.innerHTML = h;
}

/* ---------- Senate ---------- */
function senBar(list, tot) {
  const sum = list.reduce((s, x) => s + x.seats, 0);
  const segs = list.filter(x => x.seats > 0).sort((a, b) => b.seats - a.seats).map(x => `<div class="sseg" style="width:${x.seats / tot * 100}%;background:${x.color || pcol(x.id)}" title="${esc(x.id)} ${x.seats}"></div>`).join('');
  const chips = list.filter(x => x.seats > 0).sort((a, b) => b.seats - a.seats).map(x => `<span><i class="sw" style="background:${x.color || pcol(x.id)}"></i>${esc(x.id)} <b class="num">${x.seats}</b></span>`).join('');
  return `<div class="sbar">${segs}<div class="sfree" style="flex:1"></div></div><div class="legend l">${chips}<span class="mut">${sum} ${t('sen_total')}</span></div>`;
}
function renderSenate() {
  const el = $('sen-out'), s = S.data.senate;
  if (!s) { el.innerHTML = `<p class="mut">${esc(t('sen_none'))}</p>`; return; }
  const tot = s.total || 208, cur = (s.parties || []).filter(x => x.seats > 0), old = s.parties_2023 || [];
  let h = '';
  if (cur.length && !isPend()) h += `<div class="sen"><div class="lbl">${esc(t('sen_2026'))}${s.counted_pct != null ? ' · ' + fpct(s.counted_pct) + ' ' + t('counted_in') : ''}</div>${senBar(cur, tot)}</div>`;
  else h += `<div class="sen"><div class="lbl">${esc(t('sen_pend'))}</div></div>`;
  if (old.length) h += `<div class="sen"><div class="lbl">${esc(t('sen_2023'))}</div>${senBar(old, tot)}</div>`;
  el.innerHTML = h;
}

/* ---------- history ---------- */
function renderHist() {
  killChart('hist');
  const empty = isPend() || !S.hist.length;
  $('hist-box').hidden = empty; $('hist-empty').hidden = !empty;
  if (empty) return;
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
}
function renderMethod() { $('method-p').textContent = t('method_live'); }

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const row = e.target.closest('tr.pr[data-code], #tiles [data-code]');
  if (row) { selectProv(row.dataset.code); if (row.classList.contains('pr')) $('sec-prov').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const cr = e.target.closest('tr.cr[data-ccaa]');
  if (cr) { S.selCcaa = S.selCcaa === cr.dataset.ccaa ? null : cr.dataset.ccaa; renderCcaa(); renderProvSection(); return; }
  const xr = e.target.closest('tr.xr[data-pid]');
  if (xr) { S.expParty = S.expParty === xr.dataset.pid ? null : xr.dataset.pid; renderNat(); return; }
  const mb = e.target.closest('button[data-muni]');
  if (mb) { S.muniSel = S.muniRes[+mb.dataset.muni]; $('muni-q').value = pretty(S.muniSel.n); $('muni-list').hidden = true; renderMuniOut(); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.lang) { S.lang = b.dataset.lang; try { localStorage.setItem('es26_lang', S.lang); } catch (x) {} render(); muniSuggest(); }
  else if (b.dataset.hm) { S.histMode = b.dataset.hm; applyI18n(); renderHist(); }
  else if (b.dataset.hmode) { S.hemiMode = b.dataset.hmode; applyI18n(); renderHemicycle(); }
  else if (b.dataset.pvmode) { S.pvMode = b.dataset.pvmode; applyI18n(); renderProvSection(); renderMap(); }
  else if (b.dataset.pvview) { S.pvView = b.dataset.pvview; applyI18n(); renderProvSection(); }
  else if (b.dataset.cparty) { const id = b.dataset.cparty; S.calc[id] = ({ no: 'yes', yes: 'abs', abs: 'no' })[S.calc[id] || 'no']; renderCalc(); renderHeads(); }
  else if (b.dataset.preset) { applyPreset(b.dataset.preset); renderHeads(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const tr = e.target.closest && e.target.closest('tr[data-pid],tr[data-ccaa],tr.pr,#tiles [data-code]');
  if (tr && (e.target === tr || tr.closest('#tiles'))) { e.preventDefault(); tr.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
$('muni-q').addEventListener('focus', () => { loadMunis(); });
$('muni-q').addEventListener('input', () => { S.muniSel = null; if (S.munisState === 'ok') $('muni-out').innerHTML = ''; loadMunis().then(muniSuggest); muniSuggest(); });
$('muni-q').addEventListener('keydown', e => { if (e.key === 'Enter' && S.muniRes && S.muniRes[0]) { S.muniSel = S.muniRes[0]; $('muni-q').value = pretty(S.muniSel.n); $('muni-list').hidden = true; renderMuniOut(); } });
document.addEventListener('click', e => { if (!e.target.closest('.msearch')) $('muni-list').hidden = true; });

applyI18n();
(async () => { await load(); setInterval(load, POLL_MS); })();
