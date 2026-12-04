/* Integración CRM: pipeline de oportunidades (con secciones de IA y Comercios), ¿hay gente para lo que se vende?, importación CSV/JSON,
   mapeo y calidad de datos, bitácora y conector serverless (/api/crm). Los datos de ejemplo están marcados como ficticios.
   Ningún token ni llave vive en este archivo: el conector los lee de variables de entorno del servidor. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, $ = O.$, esc = O.esc, mon = O.mon, chip = O.chip, nb = O.nb, tp = O.tp, kpi = O.kpi, tbl = O.tbl, pain = O.pain, V_ = O.V_, ACT = O.ACT, T = O.tools, ppl = T.ppl;
const CUT = '2026-11-17', DAY = 864e5;
const dayOf = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(CUT + 'T00:00:00Z')) / DAY);
const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const nk = s => nrm(s).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const tc = s => String(s || '').trim().replace(/è/g, 'é').toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/g, 'DBA').replace(/\bRpa\b/g, 'RPA').replace(/\bBi\b/g, 'BI').replace(/\bGl\b/g, 'GL').replace(/\bAms\b/g, 'AMS').replace(/\bRac\b/g, 'RAC').replace(/\bPm\b/g, 'PM');

/* ---------- catálogos ---------- */
const STAGES = [['Prospecto', 10, 'gray'], ['Calificado', 25, 'blue'], ['Propuesta', 50, 'warn'], ['Negociación', 75, 'or'], ['Ganada', 100, 'ok'], ['Perdida', 0, 'bad']];
const stIdx = n => STAGES.findIndex(s => s[0] === n);
const SK = (tec, d) => { const h = D.H.find(h => h.tec.startsWith(tec) && h.d.toUpperCase() === d.toUpperCase()); return h ? h.cod : null; };
const PERF = {
  'ebs-fin': ['Funcional eBS (finanzas y compras)', [['Oracle eBS', 'GL'], ['Oracle eBS', 'AP'], ['Oracle eBS', 'AR'], ['Oracle eBS', 'PO'], ['Oracle eBS', 'ORACLE EBS']]],
  'cloud-fin': ['Funcional Oracle Cloud financiero', [['Oracle Fusion Cloud', 'GL'], ['Oracle Fusion Cloud', 'AP'], ['Oracle Fusion Cloud', 'AR'], ['Oracle Fusion Cloud', 'PO']]],
  'dba': ['DBA Oracle', [['Plataformas', 'DBA'], ['Oracle eBS', 'ORACLE EBS']]],
  'bi': ['Desarrollo de indicadores (BI)', [['Plataformas', 'OBI'], ['Plataformas', 'PLSQL'], ['Plataformas', 'PUBLISHER'], ['Plataformas', 'REPORTS']]],
  'ebs-tec': ['Técnico eBS', [['Oracle eBS', 'ORACLE EBS'], ['Plataformas', 'PLSQL'], ['Plataformas', 'FORMS']]],
  'ia': ['Datos e IA (integración y apps)', [['Plataformas', 'OCI'], ['Plataformas', 'ODI'], ['Plataformas', 'PLSQL'], ['Plataformas', 'JAVA'], ['Plataformas', 'APEX']]],
  'comercio': ['Funcional eBS de comercio (inventarios y ventas)', [['Oracle eBS', 'INV'], ['Oracle eBS', 'OM'], ['Oracle eBS', 'PO'], ['Oracle eBS', 'AR'], ['Oracle eBS', 'WMS']]],
  'general': ['Perfil general eBS', [['Oracle eBS', 'ORACLE EBS']]],
};
Object.keys(PERF).forEach(k => { PERF[k].req = PERF[k][1].map(x => SK(x[0], x[1])).filter(Boolean); });
const inferPerfil = t => { t = nrm(t); return /\bia\b|\bai\b|inteligencia artificial|machine learning|aprendizaje automatico|copiloto|chatbot|lenguaje natural|\bocr\b|prediccion|predictiv/.test(t) ? 'ia' : /tienda|retail|comercio|puntos? de venta|\bpos\b|inventario|sucursal|e-?commerce|omnicanal|farmacia|supermerc/.test(t) ? 'comercio' : /\bdba\b|base de datos|hosting/.test(t) ? 'dba' : /cloud|fusion/.test(t) ? 'cloud-fin' : /\bbi\b|indicador|obi|tablero|reporte/.test(t) ? 'bi' : /tecnic|plsql|forms|desarrollo/.test(t) ? 'ebs-tec' : /ebs|financ|contab|compras|manufactura|\bgl\b|\bap\b|\bar\b/.test(t) ? 'ebs-fin' : 'general'; };

/* ---------- líneas de negocio: las dos secciones nuevas del Pipeline (IA y Comercios) ---------- */
const LINEAS = [
  { k: 'ia', n: 'IA', ic: 'robot', t: 'Proyectos de inteligencia artificial', d: 'Tratos donde el cliente quiere IA: asistentes que contestan preguntas, lectura automática de facturas, predicciones. Es una línea nueva y casi todo está en etapas tempranas.', re: /\bia\b|\bai\b|inteligencia artificial|machine learning|aprendizaje automatico|copiloto|chatbot|lenguaje natural|\bocr\b|prediccion|predictiv|anomalias/ },
  { k: 'comercios', n: 'Comercios', ic: 'store', t: 'Clientes del sector comercio', d: 'Tiendas, farmacias, supermercados y comercios en línea: inventarios por sucursal, puntos de venta, conciliación diaria y tienda en línea conectada al ERP.', re: /comerci|retail|tienda|sucursal|puntos? de venta|\bpos\b|e-?commerce|supermerc|farmacia|minorist|mayorist|distribuidor|marketplace|omnicanal/ },
];
/* Un trato puede ser de las dos líneas (por ejemplo, IA para una cadena de tiendas). Si el CRM trae una columna de línea o sector se usa;
   si no, se deduce del nombre del trato y del cliente. */
const lineasOf = o => { const ex = nrm(o.linea || ''), t = ex || nrm((o.nom || '') + ' ' + (o.cli || '')); return LINEAS.filter(l => l.re.test(t) || (ex && ex.split(/[,;|\/\s]+/).includes(l.k))).map(l => l.k); };
const LINEA_COLS = ['linea', 'linea_de_negocio', 'sector', 'industria', 'industry', 'giro', 'vertical', 'segmento', 'line'];
const PROV = [
  { k: 'muestra', n: 'CRM de muestra', ic: 'fa-solid fa-flask', env: [], tip: 'Un CRM de ejemplo, de solo lectura, que responde por API como lo haría uno real.', ready: true },
  { k: 'hubspot', n: 'HubSpot', ic: 'fa-brands fa-hubspot', env: ['CRM_PROVIDER=hubspot', 'CRM_TOKEN', 'CRM_ACCESS_KEY'], tip: 'App privada con el permiso crm.objects.deals.read.', ready: true },
  { k: 'pipedrive', n: 'Pipedrive', ic: 'fa-solid fa-filter-circle-dollar', env: ['CRM_PROVIDER=pipedrive', 'CRM_TOKEN', 'CRM_ACCESS_KEY'], tip: 'Token personal de API de la cuenta.', ready: true },
  { k: 'salesforce', n: 'Salesforce', ic: 'fa-brands fa-salesforce', env: ['CRM_PROVIDER=salesforce', 'CRM_BASE_URL', 'CRM_TOKEN', 'CRM_ACCESS_KEY'], tip: 'URL de la instancia y token OAuth; consulta SOQL de Opportunity.', ready: true },
  { k: 'zoho', n: 'Zoho CRM', ic: 'fa-solid fa-plug', env: ['CRM_PROVIDER=rest', 'CRM_BASE_URL', 'CRM_PATH', 'CRM_FIELD_MAP', 'CRM_TOKEN', 'CRM_ACCESS_KEY'], opt: ['CRM_ARRAY_PATH', 'CRM_NEXT_PATH'], tip: 'Se conecta con el modo API / JSON y un mapa de campos.', ready: true },
  { k: 'dynamics', n: 'Dynamics 365', ic: 'fa-brands fa-microsoft', env: ['CRM_PROVIDER=rest', 'CRM_BASE_URL', 'CRM_PATH', 'CRM_FIELD_MAP', 'CRM_TOKEN', 'CRM_ACCESS_KEY'], opt: ['CRM_ARRAY_PATH', 'CRM_NEXT_PATH'], tip: 'Se conecta con el modo API / JSON y un mapa de campos.', ready: true },
  { k: 'rest', n: 'API / JSON', ic: 'fa-solid fa-code', env: ['CRM_PROVIDER=rest', 'CRM_BASE_URL', 'CRM_PATH', 'CRM_TOKEN', 'CRM_ACCESS_KEY'], opt: ['CRM_AUTH', 'CRM_FIELD_MAP', 'CRM_ARRAY_PATH', 'CRM_NEXT_PATH', 'CRM_PAGE_PARAM', 'CRM_HEADERS', 'CRM_METHOD'], tip: 'Cualquier CRM, incluido uno propio publicado en Vercel, que responda JSON con las oportunidades.', ready: true },
  { k: 'file', n: 'Archivo CSV / JSON', ic: 'fa-solid fa-file-csv', env: [], tip: 'Funciona hoy, sin servidor: exporta del CRM y súbelo aquí.', ready: true },
];
const FIELDS = [['cli', 'Cliente', 'Cuenta / Account / Empresa'], ['nom', 'Oportunidad', 'Nombre del trato / Deal'], ['etapa', 'Etapa', 'Etapa de venta / Stage'], ['monto', 'Monto', 'Importe / Amount'], ['prob', 'Probabilidad', 'Probabilidad de cierre'], ['cierre', 'Fecha de cierre', 'Cierre esperado / Close date'], ['inicio', 'Inicio del proyecto', 'Opcional; si falta: cierre + 30 días'], ['personas', 'Personas requeridas', 'Opcional; si falta: 1'], ['meses', 'Duración (meses)', 'Opcional; si falta: 6'], ['perfil', 'Perfil técnico', 'Opcional; se infiere del nombre']];
const ALIAS = { cli: ['cliente', 'cuenta', 'account', 'account_name', 'empresa', 'company', 'organizacion', 'org_name'], nom: ['oportunidad', 'nombre', 'deal', 'dealname', 'name', 'titulo', 'title', 'opportunity', 'nombre_oportunidad'], etapa: ['etapa', 'stage', 'stagename', 'dealstage', 'fase', 'estatus', 'status'], monto: ['monto', 'amount', 'valor', 'value', 'importe', 'total'], prob: ['probabilidad', 'probability', 'prob'], cierre: ['cierre', 'fecha_cierre', 'close_date', 'closedate', 'expected_close_date', 'fecha_estimada'], inicio: ['inicio', 'fecha_inicio', 'start', 'start_date', 'arranque'], personas: ['personas', 'headcount', 'recursos', 'consultores', 'fte'], meses: ['meses', 'duracion', 'duration', 'months'], perfil: ['perfil', 'skill', 'tecnologia', 'profile'] };

/* ---------- estado ---------- */
const CRM = { tab: 'conn', mode: 'none', prov: 'muestra', via: '', diff: null, opps: [], log: [], map: {}, minProb: 0, sel: '', key: '', test: null, srcName: '' };
const stamp = () => { const d = new Date(); return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); };
const logit = (t, k) => CRM.log.unshift({ t: stamp(), k: k || 'ok', m: t });

/* ---------- datos de ejemplo (ficticios) ---------- */
const DEMO = [
  ['Allegion', 'Soporte DBA Oracle 24x7', 'Negociación', 1680000, 75, '2026-12-10', '2027-01-04', 2, 12, 'dba'],
  ['Cliente Ejemplo B', 'Migración a Oracle Cloud financiero', 'Propuesta', 2450000, 50, '2027-01-20', '2027-02-15', 4, 8, 'cloud-fin'],
  ['METALSA', 'Ampliación de soporte eBS manufactura', 'Ganada', 2650000, 100, '2026-11-05', '2026-12-01', 3, 12, 'ebs-fin'],
  ['Parker Servicios de México', 'Tablero de indicadores BI', 'Calificado', 540000, 25, '2027-02-10', '2027-03-01', 2, 4, 'bi'],
  ['Grupo Daltile', 'Mejoras técnicas eBS (formas y reportes)', 'Propuesta', 980000, 50, '2026-12-20', '2027-01-15', 2, 6, 'ebs-tec'],
  ['Novocast', 'Hosting eBS', 'Prospecto', 1900000, 10, '2027-03-30', '2027-04-15', 2, 12, 'dba'],
  ['CITI', 'Implementación Cloud GL', 'Negociación', 1800000, 75, '2026-12-05', '2027-01-10', 3, 6, 'cloud-fin'],
  ['Cliente Ejemplo H', 'Apoyo funcional eBS temporal', 'Perdida', 300000, 0, '2026-10-30', '2026-11-20', 1, 3, 'ebs-fin'],
  ['Fanosa', 'Renovación de soporte DBA', 'Negociación', 900000, 75, '2027-01-30', '2027-02-20', 1, 12, 'dba'],
  ['Cliente Ejemplo J', 'Optimización de base de datos', 'Ganada', 350000, 100, '2026-11-10', '2026-11-30', 1, 3, 'dba'],
  // IA: asistentes, lectura de facturas, predicciones
  ['Grupo Daltile', 'Asistente de IA para consultas de compras y proveedores', 'Propuesta', 820000, 50, '2027-01-12', '2027-02-01', 2, 5, 'ia'],
  ['CITI', 'Lectura automática de facturas con IA (OCR)', 'Calificado', 1150000, 25, '2027-02-18', '2027-03-08', 2, 6, 'ia'],
  ['Allegion', 'Predicción de demanda de refacciones con aprendizaje automático', 'Prospecto', 1350000, 10, '2027-04-15', '2027-05-03', 3, 6, 'ia'],
  ['METALSA', 'Agente de IA para la mesa de ayuda de eBS', 'Negociación', 1450000, 75, '2026-12-18', '2027-01-11', 3, 6, 'ia'],
  ['Cliente Ejemplo L', 'Copiloto de datos para finanzas (preguntas en lenguaje natural)', 'Propuesta', 960000, 50, '2027-01-28', '2027-02-15', 2, 4, 'ia'],
  ['Parker Servicios de México', 'Detección de anomalías en pólizas contables con IA', 'Ganada', 690000, 100, '2026-11-12', '2026-12-07', 2, 4, 'ia'],
  ['Fanosa', 'Chatbot de IA para clientes y cobranza', 'Perdida', 520000, 0, '2026-11-03', '2026-11-24', 2, 4, 'ia'],
  // Comercios: tiendas, farmacias, comercio en línea
  ['Tiendas Ejemplo del Norte', 'Integración de puntos de venta con Oracle eBS', 'Negociación', 1750000, 75, '2026-12-14', '2027-01-11', 3, 8, 'comercio'],
  ['Súper Ejemplo', 'Inventarios por tienda y reabasto automático', 'Propuesta', 1320000, 50, '2027-01-22', '2027-02-15', 3, 6, 'comercio'],
  ['Farmacias Ejemplo', 'Conciliación diaria de ventas de sucursales', 'Ganada', 880000, 100, '2026-11-09', '2026-12-01', 2, 6, 'comercio'],
  ['Tienda en Línea Ejemplo', 'Tienda en línea conectada al ERP (e-commerce)', 'Calificado', 1560000, 25, '2027-02-26', '2027-03-15', 3, 7, 'comercio'],
  ['Cliente Ejemplo M (mayorista)', 'Cobranza y crédito a distribuidores', 'Prospecto', 740000, 10, '2027-04-02', '2027-04-26', 2, 5, 'ebs-fin'],
  ['Grupo Ejemplo Retail', 'Precios y promociones por sucursal', 'Propuesta', 1090000, 50, '2027-02-05', '2027-02-22', 2, 5, 'comercio'],
  ['Súper Ejemplo', 'Predicción de ventas por tienda con IA', 'Calificado', 1240000, 25, '2027-03-12', '2027-04-01', 3, 6, 'ia'],
  // Más ejemplos de soporte, bases de datos y tableros
  ['Rent A Center', 'Renovación de soporte eBS de cobranza', 'Negociación', 1100000, 75, '2026-12-22', '2027-01-18', 2, 12, 'ebs-fin'],
  ['Novocast', 'Mantenimiento de reportes y formas personalizadas', 'Calificado', 430000, 25, '2027-02-14', '2027-03-01', 1, 6, 'ebs-tec'],
  ['Cliente Ejemplo P', 'Migración de base de datos Oracle a la nube (OCI)', 'Propuesta', 2100000, 50, '2027-01-18', '2027-02-08', 3, 7, 'dba'],
  ['Allegion', 'Tablero de utilización y costos de proyectos', 'Ganada', 410000, 100, '2026-11-16', '2026-12-02', 1, 3, 'bi'],
].map((r, i) => ({ id: 'EJ-' + (i + 1), cli: r[0], nom: r[1], etapa: r[2], monto: r[3], prob: r[4], cierre: r[5], inicio: r[6], personas: r[7], meses: r[8], perfil: r[9], demo: true }));

/* ---------- lectura y normalización ---------- */
function parseCSV(t) {
  t = t.replace(/^﻿/, ''); const first = t.split(/\r?\n/)[0] || '', sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { r.push(c); c = ''; } else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else if (ch !== '\r') c += ch; }
  if (c !== '' || r.length) { r.push(c); rows.push(r); }
  return rows.filter(x => x.some(v => v.trim() !== ''));
}
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : null; };
function isoDate(v) {
  if (!v) return ''; v = String(v).trim(); let m;
  if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const stageOf = v => { const t = nrm(v); return /ganad|won|closed won|cerrad/.test(t) && !/perd|lost/.test(t) ? 'Ganada' : /perd|lost/.test(t) ? 'Perdida' : /negoci|negotiat|contract|contrato/.test(t) ? 'Negociación' : /propues|proposal|quote|cotiz/.test(t) ? 'Propuesta' : /califi|qualif/.test(t) ? 'Calificado' : 'Prospecto'; };
function toOpps(rows, srcMap) {
  const head = rows[0].map(nk), map = {};
  FIELDS.forEach(f => { const k = f[0], al = srcMap && srcMap[k] ? [nk(srcMap[k])] : ALIAS[k], i = head.findIndex(h => al.includes(h)); if (i >= 0) map[k] = rows[0][i]; });
  const idx = {}; FIELDS.forEach(f => { idx[f[0]] = map[f[0]] != null ? rows[0].indexOf(map[f[0]]) : -1; });
  const get = (r, k) => idx[k] >= 0 ? r[idx[k]] : '', li = head.findIndex(h => LINEA_COLS.includes(h));
  const opps = rows.slice(1).map((r, i) => {
    const etapa = stageOf(get(r, 'etapa')), cierre = isoDate(get(r, 'cierre')), nom = String(get(r, 'nom') || '').trim() || 'Sin nombre';
    const prob = num(get(r, 'prob')), pr = prob == null ? STAGES[stIdx(etapa)][1] : (prob <= 1 && prob > 0 ? prob * 100 : prob);
    const pr0 = String(get(r, 'perfil') || '').trim().toLowerCase(), perfil = PERF[pr0] ? pr0 : PERF[nk(pr0)] ? nk(pr0) : inferPerfil(nom + ' ' + pr0);
    return { id: 'IM-' + (i + 1), cli: String(get(r, 'cli') || '').trim(), nom, etapa, monto: num(get(r, 'monto')), prob: Math.max(0, Math.min(100, Math.round(pr))), cierre, inicio: isoDate(get(r, 'inicio')) || (cierre ? addDays(cierre, 30) : ''), personas: Math.max(1, Math.round(num(get(r, 'personas')) || 1)), meses: Math.max(1, Math.round(num(get(r, 'meses')) || 6)), perfil, linea: li >= 0 ? String(r[li] == null ? '' : r[li]).trim() : '', _miss: { monto: num(get(r, 'monto')) == null, cierre: !cierre, cli: !String(get(r, 'cli') || '').trim(), perfil: idx.perfil < 0 } };
  });
  return { opps, map };
}
function setOpps(opps, mode, src, map) { CRM.opps = opps; CRM.mode = mode; CRM.srcName = src; CRM.map = map || {}; CRM.sel = ''; CRM.tab = 'pipe'; CRM.via = ''; CRM.diff = null; }

/* ---------- cálculos ---------- */
const open = o => o.etapa !== 'Perdida';
const bancaPool = () => ACT.filter(c => c.s !== 'P').map(c => ppl[c.id]);
function cands(o, n) { const pf = PERF[o.perfil] || PERF.general; return T.rank(pf.req, 3, bancaPool()).slice(0, n || 3); }
function cover(o) { const c = cands(o, Math.max(o.personas, 1)); const strong = c.filter(x => x.sc >= 60).length, part = c.filter(x => x.sc >= 30).length; return strong >= o.personas ? ['ok', 'Cubierta', strong] : part >= 1 ? ['warn', 'Parcial', strong] : ['bad', 'Sin candidatos', 0]; }
function supplyDemand() {
  const bc = ACT.filter(c => c.s === 'BC').length, ev = T.forecast().ev, W = 30, win = [];
  for (let i = 0; i < 6; i++) {
    const a = i * W, b = a + W; let dem = 0, tot = 0;
    CRM.opps.filter(open).forEach(o => { if (!o.inicio) return; const s = dayOf(o.inicio), e = s + o.meses * 30; if (s < b && e >= a) { tot += o.personas; if (o.prob >= CRM.minProb) dem += o.personas * o.prob / 100; } });
    win.push({ i, lab: (+T.dateOf(a).slice(8, 10)) + ' ' + MES[+T.dateOf(a).slice(5, 7)], a, b, dem, tot, sup: bc + ev.filter(x => x.day <= b).length });
  }
  return win;
}
const MES = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];


/* ---------- explicación reutilizable: por qué conectar el CRM y qué se actualiza ---------- */
const WHY = [
  ['Oportunidades y montos', 'Cuánto se espera vender y a quién', 'Clientes · Resumen'],
  ['Etapa y probabilidad', 'Qué tan seguro es cada trato', 'Pronóstico de ventas'],
  ['Fecha de cierre e inicio', 'Cuándo se va a necesitar gente', '¿Hay gente? · Pronóstico'],
  ['Personas y perfil que pide el trato', 'Qué habilidades hacen falta', 'Asistente de staffing'],
  ['Monto ganado', 'Cuánto cobra OTC por el proyecto', 'Costo por hora (margen real)'],
  ['Prospectos nuevos', 'Clientes que aún no están en el ERP', 'Clientes (lista de prospectos)'],
];
O.crmWhy = (ctx) => {
  const m = CRM.mode, st = m === 'none' ? 'Hoy no hay datos del CRM cargados.' : m === 'demo' ? 'Ahora estás viendo datos de ejemplo (ficticios).' : 'Ahora hay datos reales cargados: ' + CRM.srcName + '.';
  return `<div class="card why"><div class="why-h"><i class="fa-solid fa-circle-info"></i><div><h3 style="margin:0">¿Por qué conectar el CRM?</h3><p>El ERP sabe <b>cuánto cuesta la gente</b>. El CRM sabe <b>cuánto se va a vender</b>, porque ahí vive casi todo el dinero: montos, probabilidades, fechas de firma y tarifas. Juntos responden lo que ninguno puede solo: <b>¿vamos a tener trabajo para la gente en banca y nos deja margen?</b></p></div></div>
  <details ${ctx === 'cl' ? 'open' : ''}><summary>Qué se actualiza solo al conectarlo</summary><div class="tw"><table><thead><tr><th>Dato que llega del CRM</th><th>Para qué sirve</th><th>Dónde se ve en esta página</th></tr></thead><tbody>${WHY.map(w => `<tr><td><b>${w[0]}</b></td><td>${w[1]}</td><td>${w[2]}</td></tr>`).join('')}</tbody></table></div>
  <p class="fine" style="margin-top:8px"><b>¿Cada cuánto?</b> Cada vez que pulsas “Sincronizar” (más adelante puede programarse cada noche). Con un archivo exportado se actualiza cuando lo vuelves a cargar. <b>Solo se lee</b>: esta página nunca escribe ni cambia nada en el CRM.</p></details>
  <details><summary>Cómo se conecta, paso a paso</summary><ol class="steps2"><li>Entra al módulo <a data-go="crm">Integración CRM</a> y elige tu CRM (HubSpot, Pipedrive, Salesforce u otro) o importa un archivo CSV.</li><li>En Vercel, abre el proyecto → <i>Settings → Environment Variables</i> y agrega el token del CRM y una clave de acceso (los nombres salen en la pantalla de conexión).</li><li>Vuelve a publicar el proyecto para que tome las variables y pulsa <b>Probar conexión</b>.</li><li>Pulsa <b>Sincronizar</b>. Las pantallas de Clientes, Pronóstico y Demanda se actualizan solas.</li></ol></details>
  <div class="why-s"><i class="fa-solid fa-circle-dot"></i> ${st}</div></div>`;
};


/* ---------- qué cambió en una sincronización de verdad ---------- */
const keyOf = o => nrm(o.cli) + '|' + nrm(o.nom);
function diffOpps(prev, next) {
  const pm = new Map(prev.map(o => [keyOf(o), o])), nm = new Map(next.map(o => [keyOf(o), o]));
  const nuevas = next.filter(o => !pm.has(keyOf(o))), quitadas = prev.filter(o => !nm.has(keyOf(o))), cambios = [];
  next.forEach(o => {
    const p = pm.get(keyOf(o)); if (!p) return; const c = [];
    if (p.etapa !== o.etapa) c.push('etapa: ' + p.etapa + ' → ' + o.etapa);
    if (p.prob !== o.prob) c.push('probabilidad: ' + p.prob + '% → ' + o.prob + '%');
    if ((p.monto || 0) !== (o.monto || 0)) c.push('monto: ' + mon(p.monto || 0) + ' → ' + mon(o.monto || 0));
    if (c.length) cambios.push({ o, c });
  });
  return { nuevas, quitadas, cambios, a: crmStats(prev), b: crmStats(next), first: !prev.length, at: stamp() };
}
function diffCard() {
  const d = CRM.diff; if (!d) return '';
  const n = d.nuevas.length + d.cambios.length + d.quitadas.length;
  const head = d.first ? `Primera carga: llegaron <b>${d.nuevas.length}</b> oportunidades.` : n ? `Cambió <b>${n}</b> ${n === 1 ? 'cosa' : 'cosas'} desde la sincronización anterior.` : 'Sin cambios desde la sincronización anterior.';
  const L = [].concat(d.nuevas.map(o => `<li><span class="chip c-blue">Nueva</span> <b>${esc(o.cli || 'Sin cliente')}</b> · ${esc(o.nom)} · ${o.monto != null ? mon(o.monto) : 'sin monto'} (${esc(o.etapa)})</li>`), d.cambios.map(x => `<li><span class="chip c-warn">Cambió</span> <b>${esc(x.o.cli || 'Sin cliente')}</b> · ${esc(x.o.nom)} — ${x.c.map(esc).join('; ')}</li>`), d.quitadas.map(o => `<li><span class="chip c-gray">Ya no viene</span> <b>${esc(o.cli || 'Sin cliente')}</b> · ${esc(o.nom)}</li>`));
  const rows = [['Venta esperada (Resumen)', mon(d.a.pond), mon(d.b.pond)], ['Personas que pedirán las ventas', Math.round(d.a.need), Math.round(d.b.need)], ['Oportunidades abiertas (Clientes)', d.a.nOpen, d.b.nOpen], ['Dinero ya ganado', mon(d.a.ganado), mon(d.b.ganado)]];
  return `<div class="sim-fx" id="crmDiff"><b>Qué trajo la última sincronización</b> <span class="fine">· ${d.at}</span><p class="fine">${head}${d.first || !n ? '' : ' Así cambiaron los números del ERP:'}</p>${L.length && !d.first ? `<ul class="ins" style="margin:6px 0 10px">${L.join('')}</ul>` : ''}${d.first || !n ? '' : `<div class="sim-rows">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]} → ${r[2]}</b></div>`).join('')}</div>`}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn slate" data-go="dash">Ver Resumen</button><button class="btn slate" data-go="clientes">Ver Clientes</button><button class="btn slate" data-go="ind">Ver Indicadores</button></div></div>`;
}

/* ---------- simulación de una sincronización (para mostrar cómo se actualizan los datos) ---------- */
function crmStats(list) {
  list = list || CRM.opps; const open_ = list.filter(o => o.etapa !== 'Ganada' && o.etapa !== 'Perdida'), won = list.filter(o => o.etapa === 'Ganada');
  return { pond: open_.reduce((s, o) => s + (o.monto || 0) * o.prob / 100, 0), need: open_.reduce((s, o) => s + o.personas * o.prob / 100, 0) + won.reduce((s, o) => s + o.personas, 0), nOpen: open_.length, nWon: won.length, ganado: won.reduce((s, o) => s + (o.monto || 0), 0) };
}
const SIMEV = [
  { t: 'Allegion cerró “Soporte DBA Oracle 24×7”', d: 'En el CRM el trato pasó de Negociación a Ganada.', f: () => { const o = CRM.opps.find(x => /Soporte DBA Oracle/.test(x.nom)); if (o) { o.etapa = 'Ganada'; o.prob = 100; } } },
  { t: 'Entró un trato nuevo: Fanosa, ampliación de soporte AMS', d: 'Se creó en el CRM en etapa Propuesta por $640,000.', f: () => CRM.opps.push({ id: 'EJ-S' + (CRM.simN || 0), cli: 'Fanosa', nom: 'Ampliación de soporte AMS', etapa: 'Propuesta', monto: 640000, prob: 50, cierre: '2027-01-25', inicio: '2027-02-10', personas: 2, meses: 6, perfil: 'ebs-fin', demo: true }) },
  { t: 'CITI subió la probabilidad de “Implementación Cloud GL”', d: 'En el CRM pasó de 75% a 90%.', f: () => { const o = CRM.opps.find(x => /Implementación Cloud GL/.test(x.nom)); if (o) o.prob = 90; } },
  { t: 'Entró un prospecto nuevo: Cliente Ejemplo K', d: 'Se creó en el CRM en etapa Prospecto por $1,200,000.', f: () => CRM.opps.push({ id: 'EJ-S' + (CRM.simN || 0), cli: 'Cliente Ejemplo K', nom: 'Implementación de BI', etapa: 'Prospecto', monto: 1200000, prob: 10, cierre: '2027-04-30', inicio: '2027-05-15', personas: 3, meses: 6, perfil: 'bi', demo: true }) },
  { t: 'Novocast canceló “Hosting eBS”', d: 'En el CRM el trato pasó a Perdida.', f: () => { const o = CRM.opps.find(x => /Hosting eBS/.test(x.nom)); if (o) { o.etapa = 'Perdida'; o.prob = 0; } } },
  { t: 'Entró un trato de IA: Cliente Ejemplo Q, agente de IA para cobranza', d: 'Se creó en el CRM en etapa Calificado por $890,000. Aparece en la sección IA del Pipeline.', f: () => CRM.opps.push({ id: 'EJ-S' + (CRM.simN || 0), cli: 'Cliente Ejemplo Q', nom: 'Agente de IA para seguimiento de cobranza', etapa: 'Calificado', monto: 890000, prob: 25, cierre: '2027-03-05', inicio: '2027-03-22', personas: 2, meses: 5, perfil: 'ia', demo: true }) },
  { t: 'Súper Ejemplo aceptó “Inventarios por tienda y reabasto automático”', d: 'En el CRM el trato pasó de Propuesta a Ganada. Aparece en la sección Comercios del Pipeline.', f: () => { const o = CRM.opps.find(x => /Inventarios por tienda/.test(x.nom)); if (o) { o.etapa = 'Ganada'; o.prob = 100; } } },
];
function simSync() {
  const a = crmStats(), ev = SIMEV[(CRM.simN || 0) % SIMEV.length]; CRM.simN = (CRM.simN || 0) + 1;
  ev.f(); const b = crmStats();
  CRM.last = { t: ev.t, d: ev.d, rows: [['Venta esperada (Resumen)', mon(a.pond), mon(b.pond)], ['Personas que pedirán las ventas', Math.round(a.need), Math.round(b.need)], ['Oportunidades abiertas (Clientes)', a.nOpen, b.nOpen], ['Dinero ya ganado', mon(a.ganado), mon(b.ganado)]], at: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) };
  logit('Simulación: ' + ev.t);
}
const simCard = () => `<div class="card sim-sync"><div class="why-h"><i class="fa-solid fa-rotate" style="color:var(--blue)"></i><div><h3 style="margin:0">Pruébalo: mira cómo se actualiza todo</h3><p class="fine" style="margin-top:4px">Con un CRM real conectado, cada sincronización trae cambios como estos y las pantallas se actualizan solas. Pulsa el botón para simular uno (con datos de ejemplo) y luego abre Resumen, Clientes o Indicadores. ¿Prefieres que sea de verdad? Elige <b>CRM de muestra</b> abajo y pulsa <b>Sincronizar</b>.</p></div></div>
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn blue" data-crm-act="simsync"><i class="fa-solid fa-rotate"></i> Simular una sincronización</button><button class="btn slate" data-crm-act="demo"><i class="fa-solid fa-rotate-left"></i> Volver a los datos de ejemplo</button></div>
  ${CRM.last ? `<div class="sim-fx"><b>${esc(CRM.last.t)}</b> <span class="fine">· ${CRM.last.at}</span><p class="fine">${esc(CRM.last.d)} Así cambiaron los números del ERP:</p><div class="sim-rows">${CRM.last.rows.map(r => `<div><span>${r[0]}</span><b>${r[1]} → ${r[2]}</b></div>`).join('')}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn slate" data-go="dash">Ver Resumen</button><button class="btn slate" data-go="clientes">Ver Clientes</button><button class="btn slate" data-go="ind">Ver Indicadores</button></div></div>` : ''}</div>`;

/* ---------- vistas ---------- */
const header = () => {
  const m = CRM.mode, c = m === 'none' ? ['warn', 'Sin datos del CRM', 'plug-circle-xmark'] : m === 'demo' && CRM.via ? ['ok', 'Conectado al CRM de muestra · datos de ejemplo', 'plug-circle-check'] : m === 'demo' ? ['blue', 'Modo demostración · datos ficticios', 'flask'] : m === 'live' ? ['ok', 'Conectado · ' + esc(CRM.srcName), 'plug-circle-check'] : ['ok', 'Archivo cargado · ' + esc(CRM.srcName), 'file-circle-check'];
  const n = CRM.opps.length, abiertas = CRM.opps.filter(o => open(o) && o.etapa !== 'Ganada');
  return `<div class="card crm-head"><i class="fa-solid fa-${c[2]} crm-ic ${c[0]}"></i><div style="flex:1;min-width:220px"><h3 style="margin:0">Integración con el CRM</h3><div class="fine">${n ? `${n} oportunidades · ${abiertas.length} abiertas · monto abierto ${mon(abiertas.reduce((s, o) => s + (o.monto || 0), 0))}` : 'Conecta tu CRM o carga un archivo para cruzar lo que se vende con la gente libre.'}</div></div>${chip(c[0] === 'ok' ? 'ok' : c[0] === 'blue' ? 'blue' : 'warn', c[1])}</div>
  <div class="nx-tabs crm-tabs" role="tablist">${[['conn', 'Conexión', 'plug'], ['pipe', 'Pipeline', 'filter-circle-dollar'], ['erp', 'Del CRM al ERP', 'wand-magic-sparkles'], ['dem', '¿Hay gente?', 'user-check'], ['map', 'Mapeo y calidad', 'list-check'], ['log', 'Bitácora', 'clock-rotate-left']].map(t => `<button role="tab" data-crm-tab="${t[0]}" class="${CRM.tab === t[0] ? 'on' : ''}"><i class="fa-solid fa-${t[2]}"></i> ${t[1]}</button>`).join('')}</div>`;
};
const emptyData = () => `<div class="card" style="text-align:center;padding:34px"><i class="fa-solid fa-inbox" style="font-size:2.2rem;color:var(--ink3)"></i><h3 style="margin:12px 0 4px;justify-content:center">Aún no hay oportunidades</h3><p class="fine" style="margin-bottom:16px">Carga los datos de ejemplo para ver cómo funciona, o importa un archivo exportado de tu CRM.</p><button class="btn red" data-crm-act="demo"><i class="fa-solid fa-flask"></i> Cargar datos de ejemplo</button> <button class="btn slate" data-crm-tab="conn"><i class="fa-solid fa-file-import"></i> Importar archivo</button></div>`;

const SAMPLE_JSON = '[\n  { "cliente": "Fanosa", "nombre": "Soporte DBA Oracle", "etapa": "Negociación",\n    "monto": 780000, "probabilidad": 75, "cierre": "2026-12-10",\n    "inicio": "2027-01-04", "personas": 2, "meses": 12, "perfil": "dba" }\n]';
const SAMPLE_ENV = 'CRM_PROVIDER=rest\nCRM_BASE_URL=https://mi-crm.vercel.app\nCRM_PATH=/api/oportunidades\nCRM_TOKEN=(el token de tu API)\nCRM_ACCESS_KEY=(una clave larga al azar)\n# Solo si hace falta:\nCRM_AUTH=bearer              # bearer | header | basic | query | none\nCRM_ARRAY_PATH=data.items    # si la lista viene dentro de otro objeto\nCRM_FIELD_MAP={"cli":"cuenta.nombre","nom":"titulo","etapa":"fase","monto":"importe","prob":"probabilidad","cierre":"fecha_cierre"}';
const FIELD_LBL = { cli: 'Cliente', nom: 'Oportunidad', etapa: 'Etapa', monto: 'Monto', prob: 'Probabilidad', cierre: 'Cierre', inicio: 'Inicio', personas: 'Personas', meses: 'Meses', perfil: 'Perfil' };
function apiGuide() {
  return `<details class="card api-g" style="margin:12px 0"${CRM.prov === 'rest' ? ' open' : ''}><summary><b>Cómo conectar una API / JSON (por ejemplo, un CRM propio en Vercel)</b></summary>
    <p class="fine" style="margin:8px 0">¿Quieres ver este conector funcionando sin tener todavía un CRM? Usa el <b>CRM de muestra</b> (primera opción): contesta con esta misma forma y se sincroniza igual.</p>
    <ol class="api-o"><li>En el CRM, publica una ruta de <b>solo lectura</b> que devuelva las oportunidades en JSON, protegida con un token.</li><li>En Vercel de <b>este</b> proyecto, agrega las variables de arriba. El token se queda ahí: nunca llega al navegador ni al chat.</li><li>Vuelve a desplegar, escribe aquí la clave de acceso y toca <b>Probar conexión</b>.</li><li>Toca <b>Ver los campos que trae</b>: te dice qué nombres de campo tiene tu CRM y cuáles ya entiende el tablero. Si algún nombre no coincide, ponlo en <code>CRM_FIELD_MAP</code>.</li><li>Toca <b>Sincronizar</b> y las oportunidades aparecen en Clientes, Resumen y Conclusiones.</li></ol>
    <div class="grid g2" style="margin-top:10px"><div><b class="fine">Así debería responder tu CRM (sin mapa)</b><pre class="api-p">${esc(SAMPLE_JSON)}</pre></div><div><b class="fine">Así se ven las variables en Vercel</b><pre class="api-p">${esc(SAMPLE_ENV)}</pre></div></div>
    <p class="fine" style="margin-top:8px">También entiende nombres en inglés (<code>account</code>, <code>name</code>, <code>stage</code>, <code>amount</code>, <code>probability</code>, <code>close_date</code>). La función solo lee: no escribe nada en el CRM. El código está en <code>api/_crm.js</code> con todas las opciones explicadas.</p></details>`;
}
function fieldsCard() {
  const f = CRM.fields; if (!f) return '';
  return `<div class="card" style="margin-top:12px;background:var(--surface2)"><h3>Lo que trae tu CRM <span class="fine">· ${f.count} registros</span></h3>
    <p class="fine" style="margin:4px 0 8px">Datos que el tablero ya reconoce (verde) y los que no encontró (gris):</p>
    <div class="api-chips">${Object.keys(FIELD_LBL).map(k => `<span class="chip c-${f.found[k] ? 'ok' : 'gray'}">${f.found[k] ? '✓' : '—'} ${FIELD_LBL[k]}</span>`).join('')}</div>
    <p class="fine" style="margin:10px 0 4px">Campos que llegan en cada registro (úsalos en <code>CRM_FIELD_MAP</code>):</p>
    <div class="crm-env">${(f.keys || []).map(k => `<code>${esc(k)}</code>`).join('') || '<span class="fine">El CRM no devolvió registros.</span>'}</div></div>`;
}
function tabConn() {
  const p = PROV.find(x => x.k === CRM.prov) || PROV.find(x => x.k === 'file');
  const cards = `<div class="crm-prov">${PROV.map(x => `<button class="crm-pc ${x.k === CRM.prov ? 'on' : ''}" data-crm-prov="${x.k}"><i class="${x.ic}"></i><b>${x.n}</b><span>${x.k === 'file' ? 'Disponible hoy' : x.k === 'muestra' ? 'Funciona ya, sin configurar' : 'Vía /api/crm'}</span></button>`).join('')}</div>`;
  let body;
  if (p.k === 'muestra') body = `<h3>CRM de muestra <span class="chip c-ok" style="margin-left:6px">Funciona ya, sin configurar</span></h3>
    <p class="fine" style="margin-bottom:10px">Es un CRM <b>de ejemplo</b> (datos ficticios, solo lectura) que contesta por API con la misma forma que lo haría uno de verdad. La página lo consulta con el <b>mismo conector</b> (<code>/api/crm</code>) que usará el CRM real: lee la lista, entiende los campos, pide la siguiente página y calcula lo que cambió. No necesita variables, token ni clave porque no hay nada que proteger.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn blue" data-crm-act="ping"><i class="fa-solid fa-satellite-dish"></i> Probar conexión</button><button class="btn green" data-crm-act="sync"><i class="fa-solid fa-rotate"></i> Sincronizar</button><button class="btn slate" data-crm-act="fields"><i class="fa-solid fa-table-list"></i> Ver los campos que trae</button><a class="btn slate" href="/api/demo-crm?per_page=3" target="_blank" rel="noopener" style="text-decoration:none"><i class="fa-solid fa-code"></i> Ver la respuesta cruda</a></div>
    ${CRM.test ? `<div class="crm-test ${CRM.test.ok ? 'ok' : 'bad'}"><i class="fa-solid fa-${CRM.test.ok ? 'circle-check' : 'circle-exclamation'}"></i> ${esc(CRM.test.msg)}</div>` : ''}${CRM.diff ? diffCard() : ''}${CRM.fields ? fieldsCard() : ''}
    <h3 style="margin-top:16px">Del CRM de muestra a tu CRM real: qué cambia</h3>
    ${tbl('<th></th><th>CRM de muestra (hoy)</th><th>Tu CRM (cuando lo conectes)</th>', [['Dirección', 'La trae este proyecto', '<code>CRM_BASE_URL</code> y <code>CRM_PATH</code> en Vercel'], ['Llave del CRM', 'No hace falta', '<code>CRM_TOKEN</code> (de solo lectura) en Vercel'], ['Clave de esta página', 'No hace falta', '<code>CRM_ACCESS_KEY</code> en Vercel'], ['Datos', 'Ejemplo (ficticios)', 'Los de la empresa'], ['Esta pantalla y el resto del tablero', 'Igual', 'Igual']].map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join(''))}
    <p class="fine" style="margin-top:10px">Los clientes con nombre real (Allegion, METALSA, CITI…) salen del ERP; los demás son nombres inventados («Cliente Ejemplo», «Súper Ejemplo»…). Hay tratos de soporte, bases de datos, tableros, <b>IA</b> y <b>Comercios</b>. Después de <b>Sincronizar</b> mira Resumen, Clientes, Indicadores, Alertas y el Asistente: todo usa estas oportunidades.</p>`;
  else if (p.k === 'file') body = `<h3>Importar oportunidades desde un archivo</h3><p class="fine" style="margin-bottom:12px">Exporta las oportunidades de tu CRM como CSV o JSON. Se lee en tu navegador y no se sube a ningún servidor. Detecto las columnas por nombre (Cliente, Oportunidad, Etapa, Monto, Probabilidad, Cierre…).</p><input type="file" id="crmFile" accept=".csv,.json,.txt" class="in"> <button class="btn slate" data-crm-act="tpl"><i class="fa-solid fa-download"></i> Descargar plantilla</button> <button class="btn dark" data-crm-act="demo"><i class="fa-solid fa-flask"></i> Usar datos de ejemplo</button>`;
  else body = `<h3>${esc(p.n)} <span class="chip c-warn" style="margin-left:6px">Requiere configurar en Vercel</span></h3><p class="fine" style="margin-bottom:10px">${esc(p.tip)} El navegador nunca ve el token: lo lee la función <code>/api/crm</code> desde las variables de entorno del proyecto en Vercel (Settings → Environment Variables).</p>
    <div class="crm-env">${p.env.map(e => `<code>${esc(e)}</code>`).join('')}</div>${p.opt ? `<p class="fine" style="margin:8px 0 4px">Opcionales:</p><div class="crm-env opt">${p.opt.map(e => `<code>${esc(e)}</code>`).join('')}</div>` : ''}${p.env.includes('CRM_PROVIDER=rest') ? apiGuide() : ''}
    <p class="fine" style="margin:10px 0">Como la página es pública, la función exige además una <b>clave de acceso</b> (<code>CRM_ACCESS_KEY</code>). Escríbela aquí; solo vive en la memoria de esta pestaña.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="in" type="password" id="crmKey" placeholder="Clave de acceso (CRM_ACCESS_KEY)" value="${esc(CRM.key)}" autocomplete="off" style="min-width:240px"><button class="btn blue" data-crm-act="ping"><i class="fa-solid fa-satellite-dish"></i> Probar conexión</button><button class="btn green" data-crm-act="sync"><i class="fa-solid fa-rotate"></i> Sincronizar</button>${p.env.includes('CRM_PROVIDER=rest') ? '<button class="btn slate" data-crm-act="fields"><i class="fa-solid fa-table-list"></i> Ver los campos que trae</button>' : ''}</div>
    ${CRM.test ? `<div class="crm-test ${CRM.test.ok ? 'ok' : 'bad'}"><i class="fa-solid fa-${CRM.test.ok ? 'circle-check' : 'circle-exclamation'}"></i> ${esc(CRM.test.msg)}</div>` : ''}${CRM.fields ? fieldsCard() : ''}
    <p class="fine" style="margin-top:10px">Sin probar contra un CRM real todavía: la primera sincronización conviene hacerla con una cuenta de pruebas. Mientras tanto puedes usar un archivo o los datos de ejemplo.</p>`;
  return `${O.crmWhy('crm')}${simCard()}<div class="grid gw crm-main"><div class="card"><h3>1. Elige cómo traer los datos</h3>${cards}</div><div class="card"><h3>Qué cambia al conectarlo</h3><div class="crm-flow"><span class="chip c-gray">CRM</span><i class="fa-solid fa-arrow-right"></i><span class="chip c-blue">Oportunidad ganada</span><i class="fa-solid fa-arrow-right"></i><span class="chip c-or">Demanda de personal</span><i class="fa-solid fa-arrow-right"></i><span class="chip c-ok">Staffing con la banca</span></div><ul class="ins" style="margin-top:14px"><li>Ventas deja de ser una caja negra: ves cuántas personas pedirá lo que se está vendiendo.</li><li>La banca se vuelve una ventaja: se propone a quién colocar antes de que arranque el proyecto.</li><li>Se detectan huecos de habilidades con meses de anticipación.</li></ul></div></div>
  <div class="card">${body}</div>${CRM.mode !== 'none' ? `<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><b>${CRM.opps.length} oportunidades cargadas</b><span class="fine">${esc(CRM.srcName)}</span><span style="flex:1"></span><button class="btn slate" data-crm-tab="pipe">Ver pipeline</button><button class="btn dark" data-crm-act="clear"><i class="fa-solid fa-trash"></i> Limpiar</button></div>` : ''}`;
}

const tagChips = o => lineasOf(o).map(k => { const l = LINEAS.find(x => x.k === k); return `<span class="crm-tag t-${k}"><i class="fa-solid fa-${l.ic}"></i> ${l.n}</span>`; }).join('');
function oppCard(o) {
  const cv = cover(o), pf = PERF[o.perfil] || PERF.general, tg = tagChips(o);
  return `<div class="crm-c ${CRM.sel === o.id ? 'sel' : ''}" data-crm-opp="${esc(o.id)}" tabindex="0" role="button"><div class="cc1"><b>${esc(o.nom)}</b></div><div class="fine">${esc(o.cli || 'Sin cliente')}${o.demo ? ' <em>· ejemplo</em>' : ''}</div><div class="cc2"><span>${o.monto != null ? mon(o.monto) : '—'}</span><span>${o.prob}%</span></div><div class="cc3"><span>${o.personas} pers. · ${esc(pf[0].split(' (')[0])}</span></div>${tg ? `<div class="cc5">${tg}</div>` : ''}<div class="cc4">${o.etapa === 'Perdida' ? '' : chip(cv[0], cv[1])}<span class="fine">${o.cierre ? 'cierre ' + o.cierre.slice(5) : 'sin fecha'}</span></div></div>`;
}
/* Cifras de un grupo de tratos (todo el pipeline, solo IA o solo Comercios) */
function grpStats(L) {
  const ab = L.filter(o => open(o) && o.etapa !== 'Ganada'), gan = L.filter(o => o.etapa === 'Ganada');
  return { n: L.length, ab, gan, monto: ab.reduce((s, o) => s + (o.monto || 0), 0), pond: ab.reduce((s, o) => s + (o.monto || 0) * o.prob / 100, 0), ganado: gan.reduce((s, o) => s + (o.monto || 0), 0), need: ab.reduce((s, o) => s + o.personas * o.prob / 100, 0) + gan.reduce((s, o) => s + o.personas, 0) };
}
const ORD = { 'Ganada': 0, 'Negociación': 1, 'Propuesta': 2, 'Calificado': 3, 'Prospecto': 4, 'Perdida': 5 };
function lineaSection(l) {
  const L = CRM.opps.filter(o => lineasOf(o).includes(l.k)), s = grpStats(L);
  const head = `<div class="sech" id="crm-${l.k}"><b><em class="fa-solid fa-${l.ic}"></em></b><div><h3 style="margin:0">${l.n}</h3><div class="fine">${l.t}</div></div><i></i></div>`;
  if (!L.length) return `${head}<div class="card"><p class="fine">${esc(l.d)}</p><p class="fine" style="margin-top:8px">Todavía no hay tratos de ${l.n} en el CRM. Cuando entren, aparecen aquí solos.</p></div>`;
  const rows = L.slice().sort((a, b) => ORD[a.etapa] - ORD[b.etapa] || (b.monto || 0) - (a.monto || 0)).map(o => { const cv = cover(o), pf = PERF[o.perfil] || PERF.general; return `<tr class="crm-r ${CRM.sel === o.id ? 'sel' : ''}" data-crm-opp="${esc(o.id)}" tabindex="0" role="button"><td><b>${esc(o.nom)}</b><span class="sm">${esc(o.cli || 'Sin cliente')}${o.demo ? ' · ejemplo' : ''}${lineasOf(o).length > 1 ? ' · también en ' + LINEAS.filter(x => x.k !== l.k && lineasOf(o).includes(x.k)).map(x => x.n).join(', ') : ''}</span></td><td>${chip(STAGES[stIdx(o.etapa)][2], o.etapa)}</td><td class="r">${o.monto != null ? mon(o.monto) : '—'}</td><td class="r">${o.prob}%</td><td class="r">${o.personas}</td><td>${o.etapa === 'Perdida' ? '<span class="muted">—</span>' : chip(cv[0], cv[1])}</td></tr>`; }).join('');
  return `${head}<div class="card"><p class="fine" style="margin-bottom:10px">${esc(l.d)}</p>
    <div class="grid g4">${kpi('Tratos de ' + l.n, s.n, s.ab.length + ' abiertos · ' + s.gan.length + (s.gan.length === 1 ? ' ganado' : ' ganados'), 'plain')}${kpi('Monto abierto', mon(s.monto), 'Lo que todavía se puede cerrar', 'plain')}${kpi('Venta esperada', mon(s.pond), 'Monto × probabilidad', 'ok')}${kpi('Personas que pedirá', Math.round(s.need * 10) / 10, 'Ganados + abiertos ponderados', 'warn')}</div>
    <div style="margin-top:12px">${tbl('<th>Trato</th><th>Etapa</th><th class="r">Monto</th><th class="r">Prob.</th><th class="r">Personas</th><th>Se puede cubrir</th>', rows)}</div>
    <p class="fine" style="margin-top:8px">Toca un trato para ver quién de la banca podría cubrirlo. Un trato entra en esta sección solo: si su nombre o su cliente hablan de ${l.k === 'ia' ? 'IA, inteligencia artificial, asistentes, predicciones o lectura automática' : 'tiendas, sucursales, farmacias, puntos de venta o comercio en línea'}, o si el CRM trae una columna <b>Línea</b> o <b>Sector</b> con «${l.n}». Un mismo trato puede estar en las dos secciones.</p></div>`;
}
function tabPipe() {
  if (!CRM.opps.length) return emptyData();
  const O_ = CRM.opps, S = grpStats(O_), abiertas = S.ab, pond = S.pond, gan = S.gan, need = S.need;
  const k = `<div class="grid g4">${kpi('Monto abierto', mon(S.monto), `${abiertas.length} oportunidades`, 'plain')}${kpi('Pronóstico ponderado', mon(pond), 'Monto × probabilidad', 'ok')}${kpi('Ganadas', gan.length, mon(S.ganado), 'ok')}${kpi('Personas que pedirá', Math.round(need * 10) / 10, 'Ganadas + abiertas ponderadas', need > ACT.filter(c => c.s === 'BC').length ? 'bad' : 'warn')}</div>`;
  const jump = `<div class="pills crm-jump"><span class="fine">Ir a:</span><button data-crm-jump="board">Todo el pipeline <b>${O_.length}</b></button>${LINEAS.map(l => `<button data-crm-jump="${l.k}"><i class="fa-solid fa-${l.ic}"></i> ${l.n} <b>${O_.filter(o => lineasOf(o).includes(l.k)).length}</b></button>`).join('')}</div>`;
  const board = `<div class="crm-board">${STAGES.map(s => { const L = O_.filter(o => o.etapa === s[0]); return `<div class="crm-col"><div class="crm-ch"><span class="chip c-${s[2]}">${s[0]}</span><b>${L.length}</b><span class="fine">${mon(L.reduce((a, o) => a + (o.monto || 0), 0))}</span></div>${L.map(oppCard).join('') || '<div class="fine" style="padding:8px">—</div>'}</div>`; }).join('')}</div>`;
  return `${k}${jump}<div class="card" id="crm-board" style="padding:14px"><h3>Pipeline por etapa ${nb}</h3>${board}</div><div class="card" id="crmDet">${oppDetail()}</div>${LINEAS.map(lineaSection).join('')}`;
}
function oppDetail() {
  const o = CRM.opps.find(x => x.id === CRM.sel); if (!o) return `<h3>Detalle</h3><p class="fine">Haz clic en una oportunidad para ver quién de la banca podría cubrirla.</p>`;
  const pf = PERF[o.perfil] || PERF.general, c = cands(o, Math.max(3, o.personas)), cv = cover(o);
  return `<h3>${esc(o.nom)} ${chip(STAGES[stIdx(o.etapa)][2], o.etapa)} ${o.etapa === 'Perdida' ? '' : chip(cv[0], cv[1])}</h3><p class="fine">${esc(o.cli || 'Sin cliente')} · ${o.monto != null ? mon(o.monto) : 'sin monto'} · ${o.prob}% · inicio ${o.inicio || 'sin fecha'} · ${o.personas} persona(s) por ${o.meses} meses</p><p class="fine" style="margin:8px 0">Perfil requerido: <b>${esc(pf[0])}</b> · habilidades: ${pf.req.map(x => esc(T.skName(x))).join(', ')}</p>
  ${tbl('<th>Candidato de la banca</th><th>Encaje</th><th>Por qué</th>', c.map(r => `<tr><td><b>${esc(tc(r.p.n))}</b><span class="sm">${esc(tc(r.p.pu || 'Sin puesto'))}</span></td><td>${chip(r.sc >= 60 ? 'ok' : r.sc >= 30 ? 'warn' : 'gray', Math.round(r.sc) + '%')}</td><td class="fine">${esc(T.why(r, 3))}</td></tr>`).join(''))}`;
}
/* ¿Hay gente? Una sola pregunta: ¿las personas libres alcanzan para lo que se está vendiendo? (sin controles ni jerga) */
function demAll() {
  const st = crmStats(), libres = ACT.filter(c => c.s === 'BC').length, need = st.need, w = supplyDemand(), prof = {};
  CRM.opps.filter(o => o.etapa !== 'Perdida').forEach(o => { const k = PERF[o.perfil] ? o.perfil : 'general'; prof[k] = (prof[k] || 0) + (o.etapa === 'Ganada' ? o.personas : o.personas * o.prob / 100); });
  const rows = Object.keys(prof).sort((a, b) => prof[b] - prof[a]).map(k => { const pf = PERF[k], sup = T.rank(pf.req, 3, bancaPool()).filter(r => r.sc >= 60).length, d = prof[k]; return { k, n: pf[0].split(' (')[0], d, sup, falta: Math.max(0, Math.ceil(d - sup - 0.0001)) }; });
  return { st, libres, need, ok: libres >= need, rows, first: w.find(x => Math.ceil(x.dem - x.sup - 0.0001) > 0), w };
}
function demHTML() {
  const a = demAll(), nd = Math.round(a.need), top = a.rows.filter(r => r.falta > 0).slice(0, 3);
  const v = a.ok ? `<div class="hay-v ok"><i class="fa-solid fa-circle-check"></i><div><b>Sí hay gente</b><span>Sobrarían ${Math.floor(a.libres - a.need)} personas libres sin trabajo vendido.</span></div></div>` : `<div class="hay-v bad"><i class="fa-solid fa-triangle-exclamation"></i><div><b>Faltaría gente</b><span>Faltarían ${Math.ceil(a.need - a.libres)} personas para cubrir todo lo vendido.</span></div></div>`;
  const cuando = a.first ? `Si no se hace nada, el primer periodo de 30 días con faltantes empieza el <b>${a.first.lab}</b> (faltarían ${Math.ceil(a.first.dem - a.first.sup)}).` : 'En los próximos 6 meses ningún periodo de 30 días tiene faltantes.';
  const rows = a.rows.map(r => `<tr><td><b>${esc(r.n)}</b></td><td class="r">${Math.round(r.d * 10) / 10}</td><td class="r">${r.sup}</td><td>${r.falta ? chip(r.sup ? 'warn' : 'bad', r.sup ? 'Faltan ' + r.falta : 'Nadie lo domina') : chip('ok', 'Alcanza')}</td></tr>`).join('');
  return `<div class="card hay"><h3>¿Tenemos gente para lo que se está vendiendo?</h3>
    <p class="fine" style="margin:4px 0 12px">Una cuenta simple: se suman las personas que pedirían los tratos del CRM (los ganados completos y los abiertos según su probabilidad) y se comparan con las <b>personas libres</b>: gente en consultoría que hoy no está en ningún proyecto (en OTC le dicen banca).${a.st.nOpen === 0 && a.st.nWon === 0 ? ' Aún no hay tratos para contar.' : ''}</p>
    <div class="hay-g"><div class="hay-n"><span>Lo vendido pediría</span><b>${nd}</b><small>personas</small></div><div class="hay-n"><span>Hoy hay libres</span><b>${a.libres}</b><small>personas en consultoría</small></div>${v}</div>
    <p style="margin-top:12px">${cuando}</p>
    ${top.length ? `<p class="fine" style="margin-top:6px"><b>Qué hacer:</b> capacitar a la gente libre o contratar, empezando por ${top.map(r => '<b>' + esc(r.n) + '</b>').join(', ')}.</p>` : ''}</div>
  <div class="card"><h3>¿Qué perfiles se necesitan?</h3><p class="fine" style="margin:4px 0 10px">Cada fila es un tipo de persona que piden los tratos. «Libres que lo dominan» cuenta a quienes hoy están libres y tienen las habilidades; una misma persona puede dominar varios perfiles.</p>${tbl('<th>Perfil</th><th class="r">Lo vendido pide</th><th class="r">Libres que lo dominan</th><th>Resultado</th>', rows)}</div>`;
}
function tabDem() {
  if (!CRM.opps.length) return emptyData();
  const rowsT = CRM.opps.filter(o => o.etapa !== 'Perdida').sort((a, b) => (a.inicio || '9').localeCompare(b.inicio || '9')).map(o => { const cv = cover(o), c = cands(o, Math.min(2, o.personas)); return `<tr><td><b>${esc(o.nom)}</b><span class="sm">${esc(o.cli || '')} · ${o.prob}%</span></td><td class="r">${o.personas}</td><td style="white-space:nowrap">${o.inicio || '—'}</td><td class="fine">${c.map(r => esc(tc(r.p.n).split(' ').slice(0, 2).join(' '))).join(', ') || '—'}</td><td>${chip(cv[0], cv[1])}</td></tr>`; }).join('');
  return `${demHTML()}<details class="card"><summary><b>Ver los tratos uno por uno</b> <span class="fine">· quién de la gente libre podría cubrir cada uno</span></summary><div style="margin-top:10px">${tbl('<th>Trato</th><th class="r">Personas</th><th>Inicio</th><th>Podrían cubrirlo</th><th>¿Se puede?</th>', rowsT)}</div></details>`;
}

/* ---------- Del CRM al ERP: lo que se llenaría solo ---------- */
const addM = (iso, m) => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); };
function tabErp() {
  if (!CRM.opps.length) return emptyData();
  const L = CRM.opps.filter(o => o.etapa === 'Ganada' || o.etapa === 'Negociación' || o.etapa === 'Propuesta');
  const exist = o => D.CL.find(c => nrm(c.n).slice(0, 5) === nrm(o.cli).slice(0, 5));
  const card = o => {
    const ex = exist(o), pf = PERF[o.perfil] || PERF.general, cs = cands(o, Math.max(o.personas, 1)), costo = cs.reduce((s, r) => s + ((ppl[r.p.id] || {}).cost || 0), 0) / Math.max(cs.length, 1) * o.personas, tot = costo * o.meses, mg = o.monto != null ? o.monto - tot : null;
    const f = (a, b, c) => `<div class="er-f"><span>${a}</span><b>${b}</b><em class="${c || ''}">${c === 'auto' ? 'Se llena solo' : c === 'rev' ? 'Se revisa' : c === 'man' ? 'Lo captura una persona' : ''}</em></div>`;
    return `<div class="card er"><div class="er-h"><div><h3 style="margin:0">${esc(o.nom)}</h3><div class="fine">${esc(o.cli || 'Sin cliente')}${o.demo ? ' · <em class="ej">ejemplo</em>' : ''}</div></div>${chip(STAGES[stIdx(o.etapa)][2], o.etapa)}</div>
    <div class="er-g">${f('Cliente', ex ? 'Ya existe en el ERP' : 'Alta de cliente nuevo', 'auto')}${f('Proyecto', esc(o.nom), 'auto')}${f('Fechas', o.inicio ? o.inicio + ' → ' + addM(o.inicio, o.meses) : 'Sin fecha en el CRM', o.inicio ? 'auto' : 'man')}${f('Equipo pedido', o.personas + ' persona(s) · ' + esc(pf[0].split(' (')[0]), 'auto')}${f('Ingreso del trato', o.monto != null ? mon(o.monto) : 'Sin monto', o.monto != null ? 'auto' : 'man')}${f('Costo del equipo (banca)', mon(tot), 'auto')}${f('Margen estimado', mg == null ? '—' : (mg < 0 ? '−' : '') + mon(Math.abs(mg)) + ' (' + Math.round(mg / o.monto * 100) + '%)', 'auto')}${f('Responsable (PM)', 'Falta definir', 'man')}${f('Quién lo cubre', cs.slice(0, o.personas).map(r => esc(tc(r.p.n).split(' ').slice(0, 2).join(' '))).join(', ') || 'Sin candidatos', 'rev')}</div>
    <div class="er-b"><button class="btn dark" data-toast="Demo: aquí se crearía el borrador del proyecto en el ERP.">Crear borrador del proyecto</button></div></div>`;
  };
  return `<div class="card why"><div class="why-h"><i class="fa-solid fa-wand-magic-sparkles"></i><div><h3 style="margin:0">Del CRM al ERP: menos captura a mano</h3><p>Cuando un trato avanza en el CRM, el ERP puede armar solo el borrador del proyecto: cliente, nombre, fechas, personas que se piden, ingreso y costo del equipo. Nadie vuelve a teclear lo mismo dos veces; solo se revisa y se completa lo que el CRM no sabe (por ejemplo, el responsable).</p></div></div></div>
  <div class="er-leg"><span><i class="auto"></i>Se llena solo</span><span><i class="rev"></i>Se revisa</span><span><i class="man"></i>Lo captura una persona</span></div>
  <div class="grid g2 er-grid">${L.map(card).join('') || '<div class="card"><p class="muted">Aún no hay tratos avanzados.</p></div>'}</div>`;
}
function tabMap() {
  const O_ = CRM.opps, n = O_.length, miss = k => O_.filter(o => o._miss ? o._miss[k] : false).length;
  const sinC = O_.filter(o => o.cli && !o.demo && !D.CL.some(c => nrm(c.n).slice(0, 6) === nrm(o.cli).slice(0, 6)));
  const rows = FIELDS.map(f => { const src = CRM.map[f[0]]; const ok = CRM.mode === 'demo' ? true : !!src; return `<tr><td><b>${f[1]}</b></td><td class="fine">${f[2]}</td><td>${CRM.mode === 'demo' ? '<span class="muted">datos de ejemplo</span>' : src ? `<code>${esc(src)}</code>` : '<span class="muted">—</span>'}</td><td>${chip(ok ? 'ok' : (['inicio', 'personas', 'meses', 'perfil', 'prob'].includes(f[0]) ? 'warn' : n ? 'bad' : 'gray'), ok ? 'Detectado' : (['inicio', 'personas', 'meses', 'perfil', 'prob'].includes(f[0]) ? 'Se calcula' : n ? 'Falta' : 'Pendiente'))}</td></tr>`; }).join('');
  const checks = n ? [['Sin monto', miss('monto')], ['Sin fecha de cierre', miss('cierre')], ['Sin cliente', miss('cli')], ['Sin perfil técnico (se infiere del nombre)', miss('perfil')], ['Cliente que no existe en el ERP', sinC.length]] : [];
  return `<div class="card"><h3>Mapeo de campos</h3>${tbl('<th>Campo en OTC</th><th>Se espera del CRM</th><th>Columna detectada</th><th>Estado</th>', rows)}<p class="fine" style="margin-top:8px">Para otro CRM, el modo REST genérico acepta un mapa de campos (<code>CRM_FIELD_MAP</code>) con rutas como <code>Account.Name</code>.</p></div>
  ${n ? `<div class="card"><h3>Calidad de los datos ${nb}</h3><div class="crm-q">${checks.map(c => `<div class="crm-qi ${c[1] ? 'bad' : 'ok'}"><b>${c[1]}</b><span>${c[0]}</span></div>`).join('')}</div>${CRM.mode === 'demo' ? '<p class="fine" style="margin-top:8px">Los datos de ejemplo están completos a propósito.</p>' : ''}</div>` : emptyData()}`;
}
function tabLog() {
  return `<div class="grid gw"><div class="card"><h3>Bitácora de sincronización</h3>${CRM.log.length ? `<div class="crm-log">${CRM.log.map(l => `<div class="${l.k}"><time>${l.t}</time><span>${esc(l.m)}</span></div>`).join('')}</div>` : '<p class="fine">Todavía no hay eventos. Carga datos o prueba la conexión.</p>'}</div>
  <div class="card"><h3>Seguridad</h3><ul class="ins"><li>El token del CRM solo existe como variable de entorno en Vercel; nunca en el repositorio ni en el navegador.</li><li>La función exige una clave de acceso distinta, porque la página es pública.</li><li>Solo lee oportunidades (nunca escribe en el CRM) y no guarda nada: cada sincronización pide los datos de nuevo.</li><li>Los archivos importados se leen en el navegador y se pierden al cerrar la pestaña.</li></ul></div></div>`;
}
V_.crm = () => {
  if (O.getV() === 'a') return `<div class="empty-state"><i class="fa-solid fa-ban"></i><div><b>No existe hoy en el ERP</b><div class="fine">cruzar las ventas del CRM con la gente libre</div></div></div>${pain([['¿Cuántas personas pedirá lo que se está vendiendo?', 'Ventas y operación no comparten datos.'], ['¿Hay gente libre para lo que viene?', 'No se compara lo que se vende contra la gente disponible.'], ['¿Qué perfil falta contratar o formar?', 'Se descubre cuando el proyecto ya arrancó.']])}`;
  return header() + ({ conn: tabConn, pipe: tabPipe, erp: tabErp, dem: tabDem, map: tabMap, log: tabLog }[CRM.tab] || tabConn)();
};

/* ---------- acciones ---------- */
async function callApi(action) {
  const sample = CRM.prov === 'muestra';
  const r = await fetch('/api/crm?action=' + action + (sample ? '&demo=1' : ''), { headers: !sample && CRM.key ? { 'x-access-key': CRM.key } : {}, cache: 'no-store' });
  const ct = r.headers.get('content-type') || ''; if (!ct.includes('json')) throw new Error('La función /api/crm no existe en este servidor: funciona publicado en Vercel (o en tu computadora con node pruebas/servidor-local.js).');
  return r.json();
}
async function act(a) {
  if (a === 'demo') { setOpps(DEMO.map(x => Object.assign({}, x)), 'demo', 'Datos de ejemplo (ficticios)'); logit('Cargadas ' + DEMO.length + ' oportunidades de ejemplo (ficticias)'); CRM.last = null; CRM.simN = 0; }
  if (a === 'simsync') simSync();
  if (a === 'clear') { CRM.opps = []; CRM.mode = 'none'; CRM.srcName = ''; CRM.sel = ''; CRM.via = ''; CRM.diff = null; logit('Datos limpiados', 'warn'); }
  if (a === 'tpl') { const csv = 'Cliente,Oportunidad,Etapa,Monto,Probabilidad,Cierre,Inicio,Personas,Meses,Perfil\nCliente Ejemplo,Soporte DBA Oracle,Negociación,780000,75,2026-12-10,2027-01-04,2,12,dba\n'; const u = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = 'plantilla_oportunidades.csv'; l.click(); URL.revokeObjectURL(u); return; }
  if (a === 'ping' || a === 'sync' || a === 'fields') {
    CRM.test = { ok: false, msg: 'Consultando…' }; O.render(true);
    try {
      const j = await callApi(a === 'ping' ? 'ping' : a === 'fields' ? 'fields' : 'opps');
      if (!j.configured) CRM.test = { ok: false, msg: 'El servidor aún no tiene el CRM configurado. Agrega las variables de entorno indicadas arriba en Vercel y vuelve a desplegar.' };
      else if (j.locked) CRM.test = { ok: false, msg: j.error || 'Clave de acceso incorrecta.' };
      else if (!j.ok) CRM.test = { ok: false, msg: j.error || 'El CRM respondió con error.' };
      else if (a === 'ping') CRM.test = { ok: true, msg: j.demo ? 'Conexión correcta con el CRM de muestra: ' + (j.count || 0) + ' oportunidades de ejemplo.' : 'Conexión correcta con ' + (j.provider || 'el CRM') + '.' };
      else if (a === 'fields') { CRM.fields = { count: j.count || 0, keys: j.keys || [], found: j.found || {} }; CRM.test = { ok: true, msg: 'Listo: revisé el primer registro de ' + (j.count || 0) + '.' }; }
      else {
        const rows = (j.opps || []).map(o => [o.cli, o.nom, o.etapa, o.monto, o.prob, o.cierre, o.inicio, o.personas, o.meses, o.perfil]), r = toOpps([['Cliente', 'Oportunidad', 'Etapa', 'Monto', 'Probabilidad', 'Cierre', 'Inicio', 'Personas', 'Meses', 'Perfil']].concat(rows)), prev = CRM.opps.slice();
        if (j.demo) {   // CRM de muestra: son datos de ejemplo y así se marcan en todo el tablero
          r.opps.forEach(o => { o.demo = true; });
          const d = diffOpps(prev, r.opps); setOpps(r.opps, 'demo', 'CRM de muestra (por API) · datos de ejemplo', r.map); CRM.via = 'muestra'; CRM.diff = d; CRM.tab = 'conn';
          CRM.test = { ok: true, msg: r.opps.length + ' oportunidades sincronizadas desde el CRM de muestra' + (d.first ? '.' : ': ' + d.nuevas.length + ' nuevas, ' + d.cambios.length + ' con cambios, ' + d.quitadas.length + ' que ya no vienen.') };
        } else { setOpps(r.opps, 'live', j.provider || 'CRM', r.map); CRM.test = { ok: true, msg: r.opps.length + ' oportunidades sincronizadas.' }; }
      }
      logit(CRM.test.msg, CRM.test.ok ? 'ok' : 'bad');
    } catch (e) { CRM.test = { ok: false, msg: e.message }; logit(e.message, 'bad'); }
  }
  O.render(true);
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return; let el;
  if ((el = t.closest('[data-crm-tab]'))) { CRM.tab = el.dataset.crmTab; O.go('crm'); return; }
  if ((el = t.closest('[data-crm-prov]'))) { CRM.prov = el.dataset.crmProv; CRM.test = null; O.render(true); return; }
  if ((el = t.closest('[data-crm-act]'))) { act(el.dataset.crmAct); return; }
  if ((el = t.closest('[data-crm-jump]'))) { const d = document.getElementById('crm-' + el.dataset.crmJump); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if ((el = t.closest('[data-crm-opp]'))) { CRM.sel = CRM.sel === el.dataset.crmOpp ? '' : el.dataset.crmOpp; O.render(true); const d = $('#crmDet'); if (d && CRM.sel) d.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.crmOpp) e.target.click(); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'crmKey') CRM.key = t.value;
});
document.addEventListener('change', e => {
  if (e.target.id !== 'crmFile' || !e.target.files[0]) return;
  const f = e.target.files[0], rd = new FileReader();
  rd.onload = () => { try {
    let rows; if (/\.json$/i.test(f.name)) { const j = JSON.parse(rd.result), arr = Array.isArray(j) ? j : (Object.values(j).find(Array.isArray) || []); const hd = [...new Set(arr.flatMap(o => Object.keys(o || {})))]; rows = [hd].concat(arr.map(o => hd.map(h => (o[h] != null && typeof o[h] === 'object') ? '' : o[h]))); } else rows = parseCSV(String(rd.result));
    if (rows.length < 2) throw new Error('el archivo no tiene filas');
    const r = toOpps(rows); if (!Object.keys(r.map).length) throw new Error('no reconocí ninguna columna (usa Cliente, Oportunidad, Etapa, Monto…)');
    setOpps(r.opps, 'file', f.name, r.map); logit(`Importadas ${r.opps.length} oportunidades de ${f.name}`);
  } catch (err) { O.toast('No pude leer el archivo: ' + err.message); logit('Error al importar: ' + err.message, 'bad'); } O.render(true); };
  rd.readAsText(f);
});
/* Arranca con los datos de ejemplo cargados para que el cruce con el ERP se vea desde el principio (se pueden limpiar). */
CRM.opps = DEMO.map(x => Object.assign({}, x)); CRM.mode = 'demo'; CRM.srcName = 'Datos de ejemplo (ficticios)'; CRM.tab = 'pipe'; logit('Se cargaron ' + DEMO.length + ' oportunidades de ejemplo (ficticias)');
O.crm = { CRM, act, cover, PERF, open, STAGES, stIdx, stats: crmStats, LINEAS, lineasOf, grpStats, demAll, DEMO, fromRows: (rows, name) => { const r = toOpps(rows); if (!Object.keys(r.map).length) throw new Error('no reconocí ninguna columna de oportunidades'); setOpps(r.opps, 'file', name, r.map); logit('Importadas ' + r.opps.length + ' oportunidades de ' + name); return r.opps.length; } };
})();
