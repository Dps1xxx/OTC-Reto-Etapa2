/* Historial mensual: guarda "cortes" (fotos de las cifras clave) y cuenta en palabras simples qué mejoró, qué empeoró y qué sigue igual.
   Sin gráficas: una frase, tarjetas de cambios y una tabla. Se guarda en el navegador; se puede descargar y volver a cargar. */
(function () {
'use strict';
const O = window.OTCApp, A = window.OTCAlerts;
if (!O || !A) return;
const V_ = O.V_, esc = O.esc, chip = O.chip, ACT = O.ACT;
const KEY = 'otc_hist_v1', BASE_DATE = '2026-11-17', MAXC = 120;
if (!O.MODS.some(m => m.k === 'historial')) { const i = O.MODS.findIndex(m => m.k === 'ind'); O.MODS.splice(i + 1, 0, { k: 'historial', n: 'Historial mensual', t: 'Historial mensual de cifras clave', ic: 'clock-rotate-left', nw: 1 }); }

const LS = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
const NUMK = A.KPI.map(d => d.k).concat(['activos', 'nomina', 'valorRecuperar', 'proyectosCurso']);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MESES = ['', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fd = iso => { const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? (+m[3]) + ' ' + MESES[+m[2]] + ' ' + m[1] : iso; };
const today = () => { try { return new Date().toLocaleDateString('en-CA'); } catch (e) { return new Date().toISOString().slice(0, 10); } };

/* Meses de ejemplo (ficticios) para ver cómo se lee el historial con varios cortes */
const mk = (fecha, activos, enP, cb, nom, o) => Object.assign({ fecha, demo: true, activos, enProyecto: enP, banca: activos - enP, costoBanca: cb, nomina: nom, pesoBanca: cb / nom * 100, utilizacion: enP / activos * 100 }, o);
const DEMO = () => [
  mk('2026-08-31', 81, 24, 2310000, 4160000, { sinGente: 5, vencidos: 3, sinPM: 8, habSinExperto: 8, habRiesgo: 13, expPct: 47, equiposRecuperar: 4, asigSinRol: 31, valorRecuperar: 21000, proyectosCurso: 7 }),
  mk('2026-09-30', 81, 26, 2230000, 4130000, { sinGente: 5, vencidos: 3, sinPM: 7, habSinExperto: 7, habRiesgo: 12, expPct: 50, equiposRecuperar: 5, asigSinRol: 30, valorRecuperar: 25000, proyectosCurso: 7 }),
  mk('2026-10-31', 82, 28, 2150000, 4210000, { sinGente: 4, vencidos: 2, sinPM: 7, habSinExperto: 7, habRiesgo: 12, expPct: 52, equiposRecuperar: 7, asigSinRol: 29, valorRecuperar: 33000, proyectosCurso: 7 }),
];

const H = { list: LS.get(KEY, []), msg: '', confirm: false, date: today() };
if (!Array.isArray(H.list)) H.list = [];
function clean(x) {
  if (!x || !ISO.test(String(x.fecha))) return null;
  const o = { fecha: x.fecha, ts: +x.ts || 0 }; if (x.demo) o.demo = true;
  NUMK.forEach(k => { const v = Number(x[k]); if (x[k] != null && x[k] !== '' && isFinite(v)) o[k] = v; });
  return Object.keys(o).length > 3 ? o : null;
}
H.list = H.list.map(clean).filter(Boolean).slice(0, MAXC);
const persist = () => LS.set(KEY, H.list);

function baseCut() { const s = A.snapshot(O.D, O.D2, { fecha: BASE_DATE }); s.base = true; return s; }
function all() {
  const m = {}; [baseCut()].concat(H.list).forEach(x => { m[x.fecha] = x; });
  return Object.keys(m).sort().map(k => m[k]);
}
function crmForSave() {
  const C = O.crm && O.crm.CRM; if (!C || !C.opps.length || C.mode === 'demo') return null;
  const s = O.crm.stats(); return { n: C.opps.length, pond: s.pond, need: s.need, nOpen: s.nOpen, libres: ACT.filter(c => c.s === 'BC').length, mode: C.mode };
}
const sech = (ic, t, s) => `<div class="sech"><b><em class="fa-solid fa-${ic}"></em></b><div><h3 style="margin:0">${t}</h3><div class="fine">${s}</div></div><i></i></div>`;
const vchip = v => v === 'better' ? chip('ok', 'Mejoró') : v === 'worse' ? chip('bad', 'Empeoró') : chip('gray', 'Igual');
const arrow = d => d.dir === 'up' ? '▲' : d.dir === 'down' ? '▼' : '=';

function summary(cuts) {
  if (cuts.length < 2) return { html: `<div class="mh"><i class="fa-solid fa-flag"></i><div><b>Este es el primer corte: la base para comparar</b><p>Las cifras de abajo son las del ${fd(cuts[0].fecha)}. Guarda un corte al cerrar cada mes y aquí verás qué mejoró y qué empeoró. Si quieres ver cómo se lee con varios meses, toca “Ver con meses de ejemplo”.</p></div></div>`, diff: [] };
  const prev = cuts[cuts.length - 2], cur = cuts[cuts.length - 1], df = A.diff(prev, cur);
  const b = df.filter(x => x.verdict === 'better'), w = df.filter(x => x.verdict === 'worse'), s = df.length - b.length - w.length;
  const rel = x => Math.abs(x.dl) / (Math.abs(x.a) || 1);
  const top = (L, t) => L.length ? ` <b>${t}:</b> ${(L.slice().sort((p, q) => rel(q) - rel(p))[0]).l.toLowerCase()} (${(L.slice().sort((p, q) => rel(q) - rel(p))[0]).fa} → ${(L.slice().sort((p, q) => rel(q) - rel(p))[0]).fb}).` : '';
  const tone = w.length > b.length ? 'bad' : b.length > w.length ? 'ok' : 'warn';
  const html = `<div class="mh hs-${tone}"><i class="fa-solid fa-${tone === 'ok' ? 'arrow-trend-up' : tone === 'bad' ? 'arrow-trend-down' : 'scale-balanced'}"></i><div><b>Del ${fd(prev.fecha)} al ${fd(cur.fecha)}: ${b.length} ${b.length === 1 ? 'cifra mejoró' : 'cifras mejoraron'}, ${w.length} ${w.length === 1 ? 'empeoró' : 'empeoraron'} y ${s} ${s === 1 ? 'sigue igual' : 'siguen igual'}.</b><p>${top(b, 'Lo que más mejoró') || 'Nada mejoró todavía.'}${top(w, 'Lo que más empeoró')}${(prev.demo || cur.demo) ? ' <em class="ej">Incluye meses de ejemplo.</em>' : ''}</p></div></div>`;
  return { html, diff: df, b, w, s, prev, cur };
}
function moves(S) {
  if (!S.diff.length) return '';
  const L = S.diff.filter(x => x.verdict !== 'same').sort((a, b) => (a.verdict === 'worse' ? 0 : 1) - (b.verdict === 'worse' ? 0 : 1));
  if (!L.length) return `<div class="card"><p>Nada cambió entre estos dos cortes.</p></div>`;
  return `<div class="hs-moves">${L.map(x => `<div class="hs-m ${x.verdict}"><div class="hs-t"><b>${esc(x.l)}</b>${vchip(x.verdict)}</div><div class="hs-v"><span>${esc(x.fa)}</span><i class="fa-solid fa-arrow-right"></i><span>${esc(x.fb)}</span></div><div class="fine">${arrow(x)} ${esc(x.fd)} desde el ${fd(S.prev.fecha)}</div></div>`).join('')}</div>`;
}
function table(cuts) {
  const show = cuts.slice(-6), last = show[show.length - 1], prev = show.length > 1 ? show[show.length - 2] : null, dfm = {}; if (prev) A.diff(prev, last).forEach(x => { dfm[x.k] = x; });
  const head = '<th>Cifra</th>' + show.map(c => `<th class="r">${fd(c.fecha)}${c.demo ? '<span class="sm">ejemplo</span>' : c.base ? '<span class="sm">base real</span>' : ''}</th>`).join('') + (prev ? '<th>Último cambio</th>' : '');
  const rows = A.KPI.filter(d => show.some(c => c[d.k] != null)).map(d => `<tr><td><b>${esc(d.l)}</b>${d.crm ? '<span class="sm">viene del CRM</span>' : ''}</td>${show.map(c => `<td class="r">${c[d.k] != null ? esc(d.f(c[d.k])) : '—'}</td>`).join('')}${prev ? `<td>${dfm[d.k] ? vchip(dfm[d.k].verdict) + ' <span class="fine">' + esc(dfm[d.k].fd) + '</span>' : '—'}</td>` : ''}</tr>`).join('');
  return `${O.tbl(head, rows)}${cuts.length > 6 ? `<p class="fine" style="margin-top:6px">Se muestran los últimos 6 cortes de ${cuts.length}. Descarga el CSV para ver todos.</p>` : ''}`;
}
function rotation() {
  const BM = (O.D2.BM || []).map(b => `<tr><td><b>${esc(b.m)}</b></td><td class="r">${b.b}</td><td class="r">${b.hc}</td><td class="r">${b.rot}%</td><td>${chip(b.rot > 5 ? 'bad' : 'ok', b.rot > 5 ? 'Alta' : 'Normal')}</td></tr>`).join('');
  return `<div class="card"><h3>Rotación por mes <span class="chip c-ok" style="margin-left:6px">Dato real</span></h3><p class="fine" style="margin-bottom:8px">Sale de las bajas que sí tienen fecha. Octubre concentra 12 bajas y los demás meses casi ninguna. Solo se listan los meses con al menos una baja con fecha.</p>${O.tbl('<th>Mes</th><th class="r">Bajas</th><th class="r">Plantilla al inicio</th><th class="r">Rotación</th><th>Lectura</th>', BM)}</div>`;
}

V_.historial = () => {
  if (O.getV() === 'a') return `<div class="empty-state"><i class="fa-solid fa-ban"></i><div><b>No existe hoy en el ERP</b><div class="fine">comparar contra el mes pasado</div></div></div>${O.pain([['¿Mejoramos o empeoramos desde el mes pasado?', 'El ERP solo muestra el momento actual.'], ['¿Cuánto bajó la banca?', 'No se guarda ninguna foto mensual.'], ['¿Cuándo empezó el problema?', 'Nadie puede reconstruirlo.']])}`;
  const cuts = all(), S = summary(cuts), hasDemo = H.list.some(x => x.demo), saved = H.list.filter(x => !x.demo).length;
  return `${S.html}
  ${cuts.length > 1 ? `<div class="grid g4">${O.kpi('Mejoraron', S.b.length, 'Cifras que van mejor', 'ok')}${O.kpi('Empeoraron', S.w.length, 'Cifras que van peor', S.w.length ? 'bad' : 'ok')}${O.kpi('Siguen igual', S.s, 'Sin cambio', 'plain')}${O.kpi('Cortes guardados', cuts.length, hasDemo ? 'Con meses de ejemplo' : 'Desde ' + fd(cuts[0].fecha), 'plain')}</div>` : ''}
  ${cuts.length > 1 ? sech('shuffle', 'Lo que se movió', 'Primero lo que empeoró, para atenderlo antes.') + moves(S) : ''}
  ${sech('table-list', 'Todas las cifras, mes a mes', 'Cada columna es un corte. La última columna compara los dos más recientes.')}
  <div class="card">${table(cuts)}</div>
  ${sech('floppy-disk', 'Guardar un corte', 'Hazlo al cerrar cada mes, con las cifras que ves hoy en el tablero.')}
  <div class="card hs-act"><div class="hs-row"><label>Fecha del corte<input class="in" type="date" data-hs="date" value="${esc(H.date)}" max="${esc(today())}"></label><button class="btn red" data-hs-act="save"><i class="fa-solid fa-floppy-disk"></i> Guardar corte</button><span class="sp"></span>
    <button class="btn slate" data-hs-act="${hasDemo ? 'nodemo' : 'demo'}"><i class="fa-solid fa-${hasDemo ? 'eraser' : 'flask'}"></i> ${hasDemo ? 'Quitar meses de ejemplo' : 'Ver con meses de ejemplo'}</button></div>
    ${H.msg ? `<div class="crm-test ${H.msg[0] === '!' ? 'bad' : 'ok'}"><i class="fa-solid fa-${H.msg[0] === '!' ? 'circle-exclamation' : 'circle-check'}"></i> ${esc(H.msg.replace(/^!/, ''))}</div>` : ''}
    <p class="fine" style="margin-top:8px">Se guardan solo números (cuántas personas, cuánto cuesta, cuántos proyectos), nunca nombres. Los datos de ejemplo del CRM no se guardan; los del CRM real sí, cuando esté conectado.</p>
    <div class="hs-row" style="margin-top:12px"><button class="btn dark" data-hs-act="csv"><i class="fa-solid fa-file-csv"></i> Descargar CSV</button><button class="btn dark" data-hs-act="json"><i class="fa-solid fa-download"></i> Descargar copia</button><label class="btn slate hs-up"><i class="fa-solid fa-upload"></i> Cargar copia<input type="file" accept=".json,application/json" id="hsFile" hidden></label><span class="sp"></span><button class="btn ${H.confirm ? 'red' : 'slate'}" data-hs-act="wipe"${saved || hasDemo ? '' : ' disabled'}><i class="fa-solid fa-trash"></i> ${H.confirm ? '¿Seguro? Toca otra vez' : 'Borrar lo guardado'}</button></div></div>
  ${rotation()}
  ${sech('seedling', 'Cómo se va llenando', 'Hoy se guarda a mano; con el ERP conectado puede ser automático.')}
  <div class="cn-path">${[['hand-pointer', 'Hoy: a mano', 'Al cerrar el mes, toca “Guardar corte”. Queda en este navegador.'], ['download', 'Cuida tu copia', 'Descarga la copia de vez en cuando: si borras los datos del navegador, el historial se va.'], ['envelope', 'Se junta con las alertas', 'Cuando exista un historial, las alertas del lunes podrán contar también qué mejoró.'], ['database', 'Mañana: automático', 'Con el ERP y el CRM conectados, un proceso programado guardaría el corte solo el último día de cada mes en una base de datos.']].map(p => `<div class="cn-s"><i class="fa-solid fa-${p[0]}"></i><b>${p[1]}</b><span>${p[2]}</span></div>`).join('')}</div>`;
};

/* ---------- acciones ---------- */
const dl = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
function act(a) {
  H.msg = ''; if (a !== 'wipe') H.confirm = false;
  if (a === 'save') {
    if (!ISO.test(H.date)) H.msg = '!Elige la fecha del corte.';
    else if (H.date > today()) H.msg = '!El corte no puede ser de una fecha futura.';
    else {
      const s = A.snapshot(O.D, O.D2, { fecha: H.date, crm: crmForSave() }); delete s.base;
      const i = H.list.findIndex(x => x.fecha === H.date), same = H.date === BASE_DATE; H.list = H.list.filter(x => x.fecha !== H.date); H.list.push(s); H.list.sort((p, q) => p.fecha < q.fecha ? -1 : 1);
      H.list = H.list.slice(-MAXC);
      H.msg = (persist() ? 'Corte del ' + fd(H.date) + (i >= 0 ? ' actualizado.' : ' guardado.') : 'Se agregó, pero este navegador no permite guardarlo: descarga la copia.') + ' Como el tablero sigue usando los datos del ' + fd(BASE_DATE) + ', las cifras serán iguales a la base hasta que el ERP se actualice.' + (same ? ' (Es la misma fecha que la base.)' : '');
    }
  }
  if (a === 'demo') { const have = new Set(H.list.map(x => x.fecha)); H.list = H.list.concat(DEMO().filter(x => !have.has(x.fecha))).sort((p, q) => p.fecha < q.fecha ? -1 : 1); persist(); H.msg = 'Listo: agregué 3 meses de ejemplo (ficticios) antes del corte real. Quítalos cuando quieras.'; }
  if (a === 'nodemo') { H.list = H.list.filter(x => !x.demo); persist(); H.msg = 'Quité los meses de ejemplo.'; }
  if (a === 'wipe') { if (!H.confirm) { H.confirm = true; O.render(true); setTimeout(() => { if (H.confirm) { H.confirm = false; if (O.getM() === 'historial') O.render(true); } }, 6000); return; } H.confirm = false; H.list = []; persist(); H.msg = 'Listo, borré lo guardado. La base real del ' + fd(BASE_DATE) + ' se queda.'; }
  if (a === 'csv') {
    const cuts = all(), head = ['Fecha', 'Tipo'].concat(A.KPI.map(d => d.l)), q = v => '"' + String(v).replace(/"/g, '""') + '"';
    dl('historial-ot-consulting.csv', '﻿' + [head].concat(cuts.map(c => [c.fecha, c.demo ? 'ejemplo' : c.base ? 'base real' : 'guardado'].concat(A.KPI.map(d => c[d.k] != null ? Math.round(c[d.k] * 100) / 100 : '')))).map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    H.msg = 'Descargué el CSV con ' + cuts.length + ' cortes.';
  }
  if (a === 'json') { dl('historial-ot-consulting.json', JSON.stringify({ app: 'otc-indicadores', version: 1, cortes: H.list }, null, 1), 'application/json'); H.msg = 'Descargué la copia. Guárdala en un lugar seguro.'; }
  O.render(true);
}
async function load(file) {
  try {
    if (file.size > 2e6) throw new Error('El archivo es muy grande para ser una copia del historial.');
    const j = JSON.parse(await file.text()), arr = Array.isArray(j) ? j : j && j.cortes; if (!Array.isArray(arr)) throw new Error('No parece una copia del historial.');
    const ok = arr.map(clean).filter(x => x && !x.base), m = {}; H.list.concat(ok).forEach(x => { m[x.fecha] = x; });
    H.list = Object.keys(m).sort().map(k => m[k]).slice(-MAXC); persist(); H.msg = 'Cargué ' + ok.length + (ok.length === 1 ? ' corte.' : ' cortes.');
  } catch (e) { H.msg = '!' + (e.message || 'No pude leer ese archivo.'); }
  O.render(true);
}
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-hs-act]'); if (el && !el.disabled) act(el.dataset.hsAct); });
document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.hs === 'date') H.date = t.value; });
document.addEventListener('change', e => { const t = e.target; if (t && t.id === 'hsFile' && t.files && t.files[0]) load(t.files[0]); });
O.hist = { H, all, summary: () => summary(all()), fd };
})();
