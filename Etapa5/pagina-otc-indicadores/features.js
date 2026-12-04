/* Herramientas nuevas: Simulador, Staffing y Pronóstico de banca (el mapa de red está en network.js y el CRM en crm.js). Todo corre en el navegador con los datos embebidos. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, D2 = O.D2, $ = O.$, esc = O.esc, mon = O.mon, chip = O.chip, nb = O.nb, tp = O.tp;
const kpi = O.kpi, ben = O.ben, pain = O.pain, banner = O.banner, meter = O.meter, tbl = O.tbl, V_ = O.V_, ACT = O.ACT;
const LVN = ['No evaluado', 'Básico', 'Intermedio', 'Avanzado', 'Experto'], W = [0, .25, .5, .85, 1];
const CUT = '2026-11-17';

/* ---------------- modelo común ---------------- */
const ppl = {}; D.C.forEach(c => { ppl[c.id] = Object.assign({}, c, D2.P[c.id] || { sk: {}, eq: [], cost: D2.avgAll }); });
const skByCode = {}; D.H.forEach(h => { skByCode[h.cod] = h; });
const shortT = t => t.replace('Oracle eBS', 'eBS').replace('Oracle Fusion Cloud', 'Cloud').replace('Plataformas Tecnológicas', 'Plataf.');
const skName = c => { const h = skByCode[c]; return h ? `${shortT(h.tec)} ${h.d}` : c; };
const findSk = (tec, d) => { const h = D.H.find(h => h.tec.startsWith(tec) && h.d.toUpperCase() === d.toUpperCase()); return h ? h.cod : null; };
const SK = (tec, d) => findSk(tec, d);
const banca = () => ACT.filter(c => c.s !== 'P');
const projIdx = D.P.map((p, i) => i);
const pLabel = p => `${p.pr} · ${p.cl}`;
const pStatus = p => p.v ? 'bad' : p.est === 'EN CURSO' ? (p.sp ? 'bad' : 'ok') : 'gray';
const needsStaff = p => p.sp && !p.com;
const projKey = i => D.P[i];
const mon0 = n => '$' + Math.round(n).toLocaleString('en-US');

const PROF = [
  [/ams manufactura/i, 'Funcional eBS (finanzas y compras)', [['Oracle eBS', 'GL'], ['Oracle eBS', 'AP'], ['Oracle eBS', 'AR'], ['Oracle eBS', 'PO'], ['Oracle eBS', 'ORACLE EBS']]],
  [/oracle cloud/i, 'Funcional Oracle Cloud financiero', [['Oracle Fusion Cloud', 'GL'], ['Oracle Fusion Cloud', 'AP'], ['Oracle Fusion Cloud', 'AR'], ['Oracle Fusion Cloud', 'PO']]],
  [/dba/i, 'DBA Oracle', [['Plataformas', 'DBA'], ['Oracle eBS', 'ORACLE EBS']]],
  [/shine/i, 'Apoyo eBS con inglés', [['Oracle eBS', 'ORACLE EBS'], ['Idiomas', 'NIVEL DE INGLES']]],
  [/hosting/i, 'Hosting eBS (DBA + eBS)', [['Plataformas', 'DBA'], ['Oracle eBS', 'ORACLE EBS']]],
  [/indicadores/i, 'Desarrollo de indicadores (BI)', [['Plataformas', 'OBI'], ['Plataformas', 'PLSQL'], ['Plataformas', 'PUBLISHER'], ['Plataformas', 'REPORTS']]],
  [/ebs temporal/i, 'Funcional eBS (inventarios y órdenes)', [['Oracle eBS', 'ORACLE EBS'], ['Oracle eBS', 'INV'], ['Oracle eBS', 'OM']]],
  [/funcional-t/i, 'Funcional-técnico eBS', [['Oracle eBS', 'ORACLE EBS'], ['Plataformas', 'PLSQL'], ['Plataformas', 'FORMS']]],
  [/migraci/i, 'Técnico eBS', [['Oracle eBS', 'ORACLE EBS'], ['Plataformas', 'PLSQL'], ['Plataformas', 'FORMS PERSONALIZADOS']]],
  [/marazzi/i, 'Funcional Cloud y eBS', [['Oracle eBS', 'ORACLE EBS'], ['Oracle Fusion Cloud', 'GL']]],
];
function profileFor(p) {
  const f = PROF.find(x => x[0].test(p.pr)) || [null, 'Perfil general eBS', [['Oracle eBS', 'ORACLE EBS']]];
  return { name: f[1], req: f[2].map(x => SK(x[0], x[1])).filter(Boolean) };
}
function rank(req, minLv, pool) {
  return pool.map(p => {
    const sk = p.sk || {}, det = req.map(c => ({ c, l: sk[c] || 0 }));
    const sc = det.length ? det.reduce((s, x) => s + W[x.l], 0) / det.length * 100 : 0;
    return { p, det, sc, ok: det.filter(x => x.l >= minLv).length };
  }).sort((a, b) => b.sc - a.sc || b.ok - a.ok || (b.p.hab || 0) - (a.p.hab || 0));
}
function why(r, minLv) {
  const strong = r.det.filter(x => x.l >= minLv).map(x => `${LVN[x.l]} en ${skName(x.c)}`);
  const mid = r.det.filter(x => x.l > 0 && x.l < minLv).map(x => `${skName(x.c)} (${LVN[x.l].toLowerCase()})`);
  const none = r.det.filter(x => x.l === 0).map(x => skName(x.c));
  const parts = [];
  parts.push(strong.length ? `Cumple ${r.ok} de ${r.det.length} habilidades requeridas: ${strong.join(', ')}.` : `No llega al nivel mínimo en ninguna habilidad requerida.`);
  if (mid.length) parts.push(`Le falta nivel en ${mid.join(', ')}.`);
  if (none.length) parts.push(`Sin evaluación o sin conocimiento en ${none.join(', ')}.`);
  parts.push(r.p.s === 'BC' ? 'Está en banca de consultoría.' : r.p.s === 'BN' ? 'Está en banca no consultiva (perfil administrativo o comercial).' : r.p.s === 'BS' ? 'Está en banca sin puesto registrado: conviene confirmar su perfil.' : 'Ya trabaja en un proyecto.');
  parts.push(r.p.hp ? `Matriz confiable (${r.p.hab} habilidades evaluadas).` : `Matriz poco confiable (${r.p.hab} evaluadas): validar con la persona.`);
  return parts.join(' ');
}
function skChips(r, minLv) { return r.det.map(x => `<span class="chip pill ${x.l >= minLv ? 'c-ok' : x.l > 0 ? 'c-warn' : 'c-gray'}" ${tp(`${skName(x.c)}: ${LVN[x.l]}`)}>${esc(skName(x.c))} · ${x.l ? LVN[x.l][0] : '—'}</span>`).join(' '); }

/* estado */
const SIM = { mv: {}, tarifa: 520, horas: 160, pct: 100, per: 2 };
const STF = { pi: Math.max(0, D.P.findIndex(p => /dba/i.test(p.pr))), req: null, minLv: 3, onlyC: false };
function initStf() { if (!STF.req) STF.req = profileFor(D.P[STF.pi]).req.slice(); }
initStf();

const notYet = (title, items) => `<div class="empty-state"><i class="fa-solid fa-ban"></i><div><b>No existe hoy en el ERP</b><div class="fine">${title}</div></div></div>${pain(items)}`;

/* ===================== 1. SIMULADOR ===================== */
function simCalc() {
  const ids = Object.keys(SIM.mv).filter(id => SIM.mv[id] !== '' && ppl[id]);
  const n = ids.length, moved = ids.reduce((s, id) => s + ppl[id].cost, 0);
  const util = (O.conAsg + n) / ACT.length * 100;
  const bancaNew = Math.max(0, O.bancaCost - moved);
  const peso = bancaNew / O.nomTot * 100;
  const enc = O.enCurso, covered0 = enc.filter(p => !p.sp).length;
  const tg = new Set(ids.map(id => +SIM.mv[id])), newCov = enc.filter((p, i) => p.sp && tg.has(D.P.indexOf(p))).length;
  const cov = (covered0 + newCov) / enc.length * 100;
  const rev = n * SIM.tarifa * SIM.horas * SIM.pct / 100, mg = rev - moved;
  const need = Math.max(0, Math.ceil(.85 * ACT.length) - O.conAsg - n);
  const byP = {}; ids.forEach(id => { const k = SIM.mv[id]; (byP[k] = byP[k] || []).push(id); });
  return { ids, n, moved, util, bancaNew, peso, cov, covered0, newCov, rev, mg, mgp: rev ? mg / rev * 100 : 0, need, byP, bancaN: ACT.length - O.conAsg - n };
}
/* ===================== 1. COSTO DE UN PROYECTO (simulador) ===================== */
const CALC = { pi: -1, lines: [], tarifa: 520, horas: 160 };
const PUESTOS = (() => { const m = {}; ACT.forEach(c => { if (!c.pu) return; const o = m[c.pu] = m[c.pu] || { n: c.pu, k: 0, s: 0 }; o.k++; o.s += ppl[c.id].cost; }); return Object.values(m).map(o => ({ n: o.n, k: o.k, cost: Math.round(o.s / o.k / 500) * 500 })).sort((a, b) => a.n.localeCompare(b.n)); })();
const tcase = s => String(s || '').toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/g, 'DBA');
const lineInfo = l => { if (l.k[0] === 'p') { const p = ppl[l.k.slice(2)]; return { name: tcase(p.n), sub: tcase(p.pu || 'Sin puesto'), cost: p.cost, person: true }; } const r = PUESTOS.find(x => x.n === l.k.slice(2)); return { name: tcase(r ? r.n : l.k.slice(2)), sub: 'Cualquier persona de este puesto (promedio)', cost: r ? r.cost : D2.avgAll, person: false }; };
function calcLoad(pi) {
  CALC.pi = pi; CALC.lines = [];
  if (pi >= 0) { const ids = []; D.A.forEach(a => { const q = D.P[pi]; if (a.pr === q.pr && a.cl.toUpperCase().slice(0, 5) === q.cl.toUpperCase().slice(0, 5) && !ids.includes(a.id)) ids.push(a.id); }); ids.forEach(id => CALC.lines.push({ k: 'p:' + id, q: 1, pct: 100 })); }
}
function calcSuggest() {
  const pi = CALC.pi >= 0 ? CALC.pi : STF.pi, pf = profileFor(D.P[pi]);
  const have = new Set(CALC.lines.map(l => l.k)), pool = banca().map(c => ppl[c.id]).filter(p => p.s !== 'BN' && !have.has('p:' + p.id));
  rank(pf.req, 3, pool).slice(0, 2).forEach(r => CALC.lines.push({ k: 'p:' + r.p.id, q: 1, pct: 100 }));
}
function calcNums() {
  let fte = 0, cost = 0; CALC.lines.forEach(l => { const i = lineInfo(l), f = l.q * l.pct / 100; fte += f; cost += i.cost * f; });
  const hrs = CALC.horas, perHour = fte ? cost / (fte * hrs) : 0, income = fte * hrs * CALC.tarifa, gain = income - cost;
  return { fte, cost, hrs, perHour, hourTeam: hrs ? cost / hrs : 0, income, gain, mg: income ? gain / income * 100 : 0, even: perHour, t30: perHour / .7 };
}
function calcOut() {
  const el = $('#calcOut'); if (!el) return; const n = calcNums();
  if (!CALC.lines.length) { el.innerHTML = `<div class="sim-v idle"><i class="fa-solid fa-hand-pointer"></i><div><b>Todavía no hay equipo.</b><span>Elige un proyecto arriba, o agrega puestos o personas, y aquí verás cuánto cuesta cada hora.</span></div></div>`; return; }
  const p = CALC.pi >= 0 ? D.P[CALC.pi] : null, good = n.gain >= 0;
  el.innerHTML = `<div class="cx-big"><div class="cx-b main"><span>Este equipo te cuesta</span><b>${mon0(n.hourTeam)}</b><em>por cada hora de trabajo juntos</em></div><div class="cx-b"><span>Al mes</span><b>${mon0(n.cost)}</b><em>${n.fte.toFixed(1)} ${n.fte === 1 ? 'persona' : 'personas'} de tiempo completo</em></div><div class="cx-b"><span>Por persona y por hora</span><b>${mon0(n.perHour)}</b><em>cobra al menos esto para no perder</em></div></div>
  <div class="cx-say"><i class="fa-solid fa-lightbulb"></i><div>Si cobras <b>${mon0(CALC.tarifa)}</b> por hora por persona, ingresas <b>${mon0(n.income)}</b> al mes y te quedan <b style="color:${good ? 'var(--ok)' : 'var(--bad)'}">${mon0(n.gain)}</b> (${n.mg.toFixed(0)}% de margen). ${good ? '' : 'Estarías perdiendo dinero: sube la tarifa o baja el costo del equipo. '}Para ganar 30% tendrías que cobrar <b>${mon0(n.t30)}</b> por hora.${p && p.cm ? ` Hoy este proyecto cuesta ${mon0(p.cm)} al mes según el ERP.` : ''}</div></div>`;
  const ti = $('#cxTar'), hi = $('#cxHor'); if (ti && ti.value !== String(CALC.tarifa) && document.activeElement !== ti) ti.value = CALC.tarifa; if (hi && document.activeElement !== hi) hi.value = CALC.horas;
  document.querySelectorAll('[data-cxcost]').forEach(c => { const l = CALC.lines[+c.dataset.cxcost]; if (l) c.textContent = mon0(lineInfo(l).cost * l.q * l.pct / 100 / CALC.horas) + ' /h'; });
}
V_.sim = () => {
  if (O.getV() === 'a') return notYet('calcular cuánto cuesta por hora un proyecto y cuánto margen deja', [['¿Cuánto me cuesta por hora este equipo?', 'La nómina no se cruza con asignaciones; se arma en Excel.'], ['¿A cuánto debo cobrar?', 'La tarifa de venta no existe en el ERP.'], ['¿Qué margen deja?', 'No hay costo por proyecto.']]);
  const selP = `<select class="sel" style="width:100%" data-cx="pi" aria-label="Proyecto"><option value="-1" ${CALC.pi === -1 ? 'selected' : ''}>Proyecto nuevo (empiezo desde cero)</option>${D.P.map((q, i) => `<option value="${i}" ${CALC.pi === i ? 'selected' : ''}>${esc(q.pr)} · ${esc(tcase(q.cl))}${q.n ? ` (${q.n} personas)` : needsStaff(q) ? ' ★ sin personal' : ''}</option>`).join('')}</select>`;
  const rows = CALC.lines.map((l, i) => { const f = lineInfo(l); return `<tr><td><b>${esc(f.name)}</b><span class="sm">${esc(f.sub)}</span></td><td class="r">${f.person ? '1' : `<select class="sel" data-cx="q" data-i="${i}" style="width:68px">${[1, 2, 3, 4, 5, 6].map(x => `<option ${l.q === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`}</td><td><select class="sel" data-cx="pct" data-i="${i}" style="width:90px">${[25, 50, 75, 100].map(x => `<option value="${x}" ${l.pct === x ? 'selected' : ''}>${x}%</option>`).join('')}</select></td><td class="r"><b data-cxcost="${i}">${mon0(f.cost * l.q * l.pct / 100 / CALC.horas)} /h</b></td><td class="r"><button class="x-btn" data-cx-del="${i}" aria-label="Quitar"><i class="fa-solid fa-xmark"></i></button></td></tr>`; }).join('');
  return `<div class="how"><div class="how-t"><i class="fa-solid fa-circle-question"></i> ¿Para qué sirve?</div><p>Responde <b>“¿cuánto me cuesta por hora este proyecto y a cuánto tengo que cobrar?”</b>. Armas el equipo (el que ya tiene el proyecto, personas de la banca o puestos genéricos) y la calculadora te dice el costo por hora, por mes y el margen con tu tarifa. Es solo una prueba: no cambia nada del ERP.</p>
    <div class="steps"><div><span>1</span>Elige el proyecto</div><div><span>2</span>Arma o ajusta el equipo</div><div><span>3</span>Lee cuánto cuesta y cuánto ganas</div></div></div>
  <div class="card"><h3>Paso 1 · ¿De qué proyecto?</h3>${selP}<p class="fine" style="margin-top:8px">Si el proyecto ya tiene gente, aparece cargada. Los marcados con ★ no tienen a nadie.</p></div>
  <div class="card"><h3>Paso 2 · El equipo</h3>
    ${CALC.lines.length ? tbl('<th>Persona o puesto</th><th class="r">Cantidad</th><th>Dedicación</th><th class="r">Cuesta por hora</th><th></th>', rows) : '<p class="fine" style="margin-bottom:8px">Aún no hay nadie en el equipo.</p>'}
    <div class="cx-add"><select class="sel" data-cx="addr" aria-label="Agregar puesto"><option value="">+ Agregar un puesto…</option>${PUESTOS.map(r => `<option value="${esc(r.n)}">${esc(tcase(r.n))} · ${mon0(r.cost / CALC.horas)}/h</option>`).join('')}</select>
      <select class="sel" data-cx="addp" aria-label="Agregar persona de la banca"><option value="">+ Agregar a alguien de la banca…</option>${banca().filter(c => c.s !== 'BN').map(c => `<option value="${c.id}">${esc(tcase(c.n))}${c.pu ? ' · ' + esc(tcase(c.pu).split(' ').slice(0, 4).join(' ')) : ''}</option>`).join('')}</select>
      <button class="btn dark" data-cx-act="suggest"><i class="fa-solid fa-wand-magic-sparkles"></i> Sugerir 2 de la banca</button><button class="btn slate" data-cx-act="reset"><i class="fa-solid fa-rotate-left"></i> Vaciar</button></div>
    <p class="fine" style="margin-top:8px">El costo de cada persona es el promedio de su puesto (no su sueldo). Dedicación: cuánto de su tiempo pasa en este proyecto.</p></div>
  <div class="card"><h3>Paso 3 · Cuánto cuesta y cuánto ganas</h3>
    <div class="cx-in"><label>Tarifa que cobras por hora, por persona <input class="in" type="number" min="0" step="10" id="cxTar" value="${CALC.tarifa}" data-cx="tarifa"></label><label>Horas que se trabajan al mes <input class="in" type="number" min="40" max="240" step="5" id="cxHor" value="${CALC.horas}" data-cx="horas"></label><span class="fine" style="flex:1;min-width:200px">El ERP no guarda la tarifa, por eso es un supuesto que puedes cambiar. Hoy una hora de consultor cuesta en promedio $349.9.</span></div>
    <div id="calcOut"></div></div>`;
};

/* ===================== 2. STAFFING ===================== */
const LVF = { 2: 'Que lo conozca', 3: 'Que lo domine bien', 4: 'Que sea experto' };
const fitTxt = sc => sc >= 80 ? ['ok', 'Muy buena opción'] : sc >= 55 ? ['ok', 'Buena opción'] : sc >= 35 ? ['warn', 'Con capacitación'] : ['bad', 'Le falta mucho'];
const skLine = (x, lv) => x.l >= lv ? `<li class="y"><i class="fa-solid fa-circle-check"></i> ${esc(skName(x.c))} <em>${LVN[x.l].toLowerCase()}</em></li>` : x.l > 0 ? `<li class="m"><i class="fa-solid fa-circle-half-stroke"></i> ${esc(skName(x.c))} <em>solo ${LVN[x.l].toLowerCase()}</em></li>` : `<li class="n"><i class="fa-solid fa-circle-xmark"></i> ${esc(skName(x.c))} <em>no evaluado</em></li>`;
V_.staff = () => {
  if (O.getV() === 'a') return notYet('proponer candidatos de la banca para una vacante', [['¿Quién de la banca sirve para este proyecto?', 'Se busca a mano en una matriz de 2,305 celdas.'], ['¿Por qué esa persona?', 'No queda registro del criterio.'], ['¿Qué perfil pide el proyecto?', 'El ERP no guarda el perfil requerido.']]);
  initStf();
  const p = D.P[STF.pi], prof = profileFor(p);
  let pool = banca().map(c => ppl[c.id]); if (STF.onlyC) pool = pool.filter(x => x.s === 'BC');
  const rk = rank(STF.req, STF.minLv, pool).slice(0, 6), ready = rank(STF.req, STF.minLv, pool).filter(r => r.sc >= 55).length;
  const opts = D.H.slice().sort((a, b) => a.tec.localeCompare(b.tec) || a.d.localeCompare(b.d));
  return `<div class="how"><div class="how-t"><i class="fa-solid fa-circle-question"></i> ¿Para qué sirve?</div><p>Elige un proyecto que necesita gente y te muestro <b>quién de las personas sin proyecto encaja mejor</b>, y por qué. No asigna a nadie: solo recomienda.</p>
    <div class="steps"><div><span>1</span>Elige el proyecto</div><div><span>2</span>Revisa qué debe saber la persona</div><div><span>3</span>Mira a los mejores candidatos</div></div></div>
  <div class="grid gw">
    <div class="card"><h3>Paso 1 · ¿Para qué proyecto buscas gente?</h3>
      <select class="sel" style="width:100%;margin-bottom:10px" data-stf="pi" aria-label="Proyecto">${D.P.map((q, i) => `<option value="${i}" ${i === STF.pi ? 'selected' : ''}>${esc(q.pr)} · ${esc(q.cl)}${needsStaff(q) ? ' ★ sin personal' : ''}</option>`).join('')}</select>
      <div style="margin-bottom:14px">${chip(pStatus(p), p.v ? 'Vencido' : p.est === 'EN CURSO' ? (p.sp ? 'Sin personal' : p.n + ' personas') : 'Por iniciar')} <span class="fine">Tipo de trabajo: <b>${esc(prof.name)}</b></span></div>
      <h3>Paso 2 · ¿Qué debe saber la persona?</h3>
      <p class="fine" style="margin-bottom:6px">Ya puse lo habitual para este tipo de proyecto. Quita (✕) o agrega lo que quieras.</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 8px">${STF.req.map(c => `<button class="chip pill c-blue" style="cursor:pointer" data-stf-rm="${c}" title="Quitar">${esc(skName(c))} ✕</button>`).join('') || '<span class="muted">Agrega al menos una habilidad</span>'}</div>
      <select class="sel" style="width:100%" data-stf="add" aria-label="Agregar habilidad"><option value="">+ Agregar otra habilidad…</option>${opts.map(h => `<option value="${h.cod}">${esc(shortT(h.tec))} · ${esc(h.d)}</option>`).join('')}</select>
      <div class="sl" style="margin-top:12px"><label>¿Qué tan bueno debe ser?</label><div class="pills" style="margin-top:6px">${[2, 3, 4].map(l => `<button class="${STF.minLv === l ? 'on' : ''}" data-stf-lv="${l}">${LVF[l]}</button>`).join('')}</div></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-size:.88rem"><input type="checkbox" data-stf="onlyC" ${STF.onlyC ? 'checked' : ''}> Solo consultores (sin personal administrativo)</label>
      <details class="adj" style="margin-top:12px"><summary>¿Cómo se calcula el porcentaje?</summary><p class="fine" style="margin-top:6px">Se promedia el nivel de la persona en cada habilidad que pediste: Experto vale 100%, Avanzado 85%, Intermedio 50% y Básico 25%. Lo que no está evaluado vale 0. El ERP todavía no guarda qué perfil pide cada proyecto; el que ves es una propuesta inicial.</p></details>
    </div>
    <div class="card"><h3>Paso 3 · Los mejores candidatos ${nb}</h3>
      <div class="stf-sum"><b>${ready}</b> ${ready === 1 ? 'persona está' : 'personas están'} lista${ready === 1 ? '' : 's'} hoy para <b>${esc(p.pr)}</b>${ready ? '' : '. Habría que capacitar o contratar'}.</div>
      ${rk.length ? rk.map((r, i) => { const f = fitTxt(r.sc); return `<div class="cand"><div class="cand-h"><span class="rank">${i + 1}</span><div><b>${esc(tcN(r.p.n))}</b><div class="fine">${esc(tcN(r.p.pu || 'Sin puesto registrado'))}</div></div><div class="score" style="color:${r.sc >= 70 ? 'var(--ok)' : r.sc >= 40 ? 'var(--warn)' : 'var(--bad)'}">${Math.round(r.sc)}%<small>${f[1]}</small></div></div>
        ${meter(Math.min(100, r.sc), null, f[0])}<ul class="skl">${r.det.map(x => skLine(x, STF.minLv)).join('')}</ul>${r.p.hp ? '' : '<p class="fine">Ojo: tiene pocas habilidades evaluadas; conviene confirmar con la persona.</p>'}
        <button class="btn dark" style="padding:6px 12px;font-size:.78rem" data-stf-asg="${r.p.id}"><i class="fa-solid fa-flask"></i> Probarla en el simulador</button></div>`; }).join('') : '<p class="muted">No hay candidatos con este filtro.</p>'}
    </div>
  </div>`;
};
const tcN = s => String(s || '').toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase());

/* ===================== 3. PRONÓSTICO ===================== */
function forecast() {
  const by = {}; D.A.forEach(a => { (by[a.id] = by[a.id] || []).push(a); });
  const ev = [], indef = [];
  Object.keys(by).forEach(id => {
    const L = by[id], fin = L.every(a => a.dd != null);
    if (fin) { const a = L.slice().sort((x, y) => y.dd - x.dd)[0]; ev.push({ id, n: ppl[id].n, day: a.dd, pr: a.pr, cl: a.cl, cost: ppl[id].cost }); } else indef.push(id);
  });
  ev.sort((a, b) => a.day - b.day);
  return { ev, indef };
}
function dateOf(day) { const d = new Date(CUT + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + day); return d.toISOString().slice(0, 10); }
V_.pron = () => {
  if (O.getV() === 'a') return notYet('anticipar cuántas personas quedan en banca en los próximos meses', [['¿Quién queda libre en 30, 60 o 90 días?', 'Las fechas de fin existen pero nadie las cruza.'], ['¿Cuánto crece la banca?', 'No se calcula el costo futuro.'], ['¿Qué asignaciones no tienen fin?', '24 personas están en asignaciones sin fecha de fin.']]);
  const { ev, indef } = forecast(), base = ACT.length - O.conAsg, atD = d => ev.filter(e => e.day <= d);
  const B = [['Ya terminaron', 'Su asignación ya venció: están libres o por confirmarse.', e => e.day < 0], ['En los próximos 30 días', '', e => e.day >= 0 && e.day <= 30], ['De 31 a 60 días', '', e => e.day > 30 && e.day <= 60], ['De 61 a 90 días', '', e => e.day > 60 && e.day <= 90], ['Más adelante', 'Terminan en más de 90 días.', e => e.day > 90]];
  const steps = [['Hoy', 0], ['En 30 días', 30], ['En 60 días', 60], ['En 90 días', 90]].map(([l, d]) => { const k = atD(d).length; return `<div class="pr-s"><span>${l}</span><b>${base + k}</b><em>${k ? '+' + k + ' ' + (k === 1 ? 'persona se libera' : 'personas se liberan') : 'sin cambios'}</em></div>`; }).join('<i class="fa-solid fa-arrow-right pr-a"></i>');
  const c90 = atD(90).reduce((s, e) => s + e.cost, 0);
  return `<div class="how"><div class="how-t"><i class="fa-solid fa-circle-question"></i> ¿Para qué sirve?</div><p>Cada asignación tiene una <b>fecha de fin</b>. Cuando llega, la persona queda libre y se suma a la banca (gente sin proyecto que cuesta dinero). Aquí ves <b>cuánta gente se va a liberar y cuándo</b>, para buscarles proyecto antes de que pase.</p></div>
  <div class="card"><h3>¿Cuánta gente estará sin proyecto?</h3><div class="pr-steps">${steps}</div>
    <p class="fine" style="margin-top:12px">${atD(90).length ? `En 90 días se suman <b>${atD(90).length}</b> personas más a la banca y costarían unos <b>${mon0(c90)}</b> al mes.` : 'En los próximos 90 días no se libera nadie con fecha conocida.'} ${indef.length ? `Además, <b>${indef.length}</b> personas están en asignaciones sin fecha de fin: no se puede saber cuándo se liberan.` : ''}</p></div>
  ${B.map(([t, d, f]) => { const L = ev.filter(f); return L.length ? `<div class="card"><h3>${t} <span class="chip c-gray">${L.length}</span></h3>${d ? `<p class="fine" style="margin-bottom:6px">${d}</p>` : ''}${tbl('<th>Persona</th><th>Proyecto</th><th>Termina</th><th>Cuándo</th>', L.map(e => `<tr><td><b>${esc(tcase(e.n))}</b></td><td>${esc(e.pr)}<span class="sm">${esc(tcase(e.cl))}</span></td><td style="white-space:nowrap">${dateOf(e.day)}</td><td>${e.day < 0 ? chip('bad', 'Hace ' + (-e.day) + ' días') : chip(e.day <= 30 ? 'warn' : 'gray', 'En ' + e.day + ' días')}</td></tr>`).join(''))}</div>` : ''; }).join('')}
  <div class="card"><h3>Sin fecha de fin <span class="chip c-warn">${indef.length} personas</span></h3><p class="fine" style="margin-bottom:8px">Su asignación no dice cuándo termina, así que no entran al pronóstico. La solución es capturar la fecha de fin en el ERP.</p><div class="pchips">${indef.map(id => `<span>${esc(tcase(ppl[id].n))}</span>`).join('')}</div></div>`;
};

/* ---------------- eventos ---------------- */
document.addEventListener('input', e => {
  const d = e.target.dataset || {};
  if (d.cx === 'tarifa') { CALC.tarifa = Math.max(0, +e.target.value || 0); calcOut(); }
  if (d.cx === 'horas') { CALC.horas = Math.max(40, +e.target.value || 160); calcOut(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset || {};
  if (d.cx === 'pi') { calcLoad(+t.value); O.render(true); }
  if (d.cx === 'q') { CALC.lines[+d.i].q = +t.value; calcOut(); }
  if (d.cx === 'pct') { CALC.lines[+d.i].pct = +t.value; calcOut(); }
  if (d.cx === 'addr' && t.value) { CALC.lines.push({ k: 'r:' + t.value, q: 1, pct: 100 }); O.render(true); }
  if (d.cx === 'addp' && t.value) { if (!CALC.lines.some(l => l.k === 'p:' + t.value)) CALC.lines.push({ k: 'p:' + t.value, q: 1, pct: 100 }); O.render(true); }
  if (d.stf === 'pi') { STF.pi = +t.value; STF.req = null; initStf(); O.render(true); }
  if (d.stf === 'add' && t.value) { if (!STF.req.includes(t.value)) STF.req.push(t.value); O.render(true); }
  if (d.stf === 'onlyC') { STF.onlyC = t.checked; O.render(true); }
});
document.addEventListener('click', e => {
  const t = e.target, c = n => t.closest('[' + n + ']');
  let el;
  if ((el = c('data-cx-act'))) { if (el.dataset.cxAct === 'suggest') calcSuggest(); else { CALC.lines = []; CALC.pi = -1; } O.render(true); }
  if ((el = c('data-cx-del'))) { CALC.lines.splice(+el.dataset.cxDel, 1); O.render(true); }
  if ((el = c('data-stf-rm'))) { STF.req = STF.req.filter(x => x !== el.dataset.stfRm); O.render(true); }
  if ((el = c('data-stf-lv'))) { STF.minLv = +el.dataset.stfLv; O.render(true); }
  if ((el = c('data-stf-asg'))) { const id = el.dataset.stfAsg; if (CALC.pi === -1 && !CALC.lines.length) CALC.pi = STF.pi; if (!CALC.lines.some(l => l.k === 'p:' + id)) CALC.lines.push({ k: 'p:' + id, q: 1, pct: 100 }); O.go('sim'); O.toast('Agregada al equipo de la calculadora'); }
  if ((el = c('data-go-staff'))) { STF.pi = +el.dataset.goStaff; STF.req = null; initStf(); O.go('staff'); }
});
const obs = new MutationObserver(() => { if ($('#calcOut') && !$('#calcOut').dataset.init) { $('#calcOut').dataset.init = '1'; calcOut(); } });
obs.observe(document.getElementById('view'), { childList: true });


/* ===================== 5. VISTA POR DEPARTAMENTO ===================== */
const DEPN = D.DP.map(d => d.n).concat(['Sin departamento']);
const DEP = { sel: 'Operaciones y Soporte' };
const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const deptPeople = n => ACT.filter(c => n === 'Sin departamento' ? !c.dep : nrm(c.dep) === nrm(n));
function deptStat(n) {
  const L = deptPeople(n), P = L.filter(c => c.s === 'P').length, ids = new Set(L.map(c => c.id));
  const E = D.E.filter(x => ids.has(x.rid)), proj = {};
  D.A.filter(a => ids.has(a.id)).forEach(a => { proj[a.pr + ' · ' + a.cl] = (proj[a.pr + ' · ' + a.cl] || 0) + 1; });
  const sk = {}; L.forEach(c => Object.entries(ppl[c.id].sk || {}).forEach(([k, l]) => { if (l >= 3) sk[k] = (sk[k] || 0) + 1; }));
  return { L, n: L.length, P, B: L.length - P, util: L.length ? Math.round(P / L.length * 100) : 0, exp: L.filter(c => c.d === 7).length, E, proj, sk };
}
const stOf = (v, meta, hi) => (hi ? v >= meta : v <= meta) ? 'ok' : (hi ? v >= meta * .6 : v <= meta * 2) ? 'warn' : 'bad';
const bars = (rows, max, color) => `<div class="bars">${rows.map(r => `<div class="br"><span>${esc(r[0])}</span><div class="t"><i style="width:${max ? r[1] / max * 100 : 0}%;${color ? 'background:' + color : ''}"></i></div><b>${r[1]}</b></div>`).join('')}</div>`;
O.deptGrid = () => `<div class="dpg">${DEPN.map(n => { const s = deptStat(n), st = s.n ? stOf(s.util, 85, true) : 'plain'; return `<div class="dpc" data-dep="${esc(n)}">${s.n ? O.ring(s.util, st, 76, 'Utilización de ' + n) : '<div style="width:76px;height:76px;border-radius:50%;border:8px solid var(--track)"></div>'}<div><h4>${esc(n)}</h4><small>${s.n} activos · ${s.P} en proyecto · ${s.B} banca</small></div></div>`; }).join('')}</div>`;
O.openDept = n => { const m = DEPN.find(x => nrm(x) === nrm(n)); if (m) DEP.sel = m; O.go('depto'); };
V_.depto = () => {
  if (O.getV() === 'a') return notYet('ver cada departamento con sus personas, banca, proyectos, habilidades y equipos', [['¿Cómo va mi departamento?', 'Hay que filtrar a mano en varias pantallas.'], ['¿Quién de mi área está libre?', 'La banca no se ve por departamento.'], ['¿Qué equipos tiene mi gente?', 'Los equipos no se cruzan con el departamento.']]);
  const n = DEP.sel, s = deptStat(n), dd = D.DP.find(d => d.n === n);
  const SK = Object.entries(s.sk).sort((a, b) => b[1] - a[1]).slice(0, 8), PJ = Object.entries(s.proj).sort((a, b) => b[1] - a[1]);
  const parts = [['En proyecto', s.P, '#3b82f6'], ['Banca de consultoría', s.L.filter(c => c.s === 'BC').length, '#dc2626'], ['Banca no consultiva', s.L.filter(c => c.s === 'BN').length, '#f59e0b'], ['Banca sin puesto', s.L.filter(c => c.s === 'BS').length, '#9ca3af']].map(x => ({ n: x[0], v: x[1], c: x[2] })).filter(x => x.v > 0);
  const bn = s.L.filter(c => c.s !== 'P').map(c => ppl[c.id]);
  const noCost = s.E.filter(x => x.cd).length, rec = s.E.filter(x => x.rec).length, expP = s.n ? Math.round(s.exp / s.n * 100) : 0;
  return `<div class="dp-pills">${DEPN.map(x => { const t = deptStat(x); return `<button data-dep="${esc(x)}" class="${x === n ? 'on' : ''}"><b>${esc(x)}</b><span>${t.n} activos · ${t.B} en banca</span></button>`; }).join('')}</div>
  ${s.n ? `<div class="grid g4">
    <div class="card"><div class="l" style="font-size:.8rem;color:var(--ink2)">Utilización</div>${O.ring(s.util, stOf(s.util, 85, true), 110, 'Utilización')}<div class="fine">${s.P} de ${s.n} en proyecto · meta 85%</div></div>
    ${kpi('Personas activas', s.n, dd ? esc(dd.obj.slice(0, 70)) + '…' : 'Sin departamento asignado', 'plain')}
    ${kpi('En banca', s.B, s.B ? 'Sin proyecto hoy' : 'Todos en proyecto', s.B ? stOf(s.B / s.n * 100, 15, false) : 'ok')}
    ${kpi('Expedientes completos', expP + '%', s.exp + ' de ' + s.n + ' · meta 100%', stOf(expP, 100, true))}
  </div>
  <div class="grid g2">
    <div class="card"><h3>Situación de las personas</h3><div class="donut-wrap">${O.donut(parts, s.n, 'activos', 190)}${O.legend(parts.map(p => ({ n: p.n + ' (' + p.v + ')', c: p.c })))}</div></div>
    <div class="card"><h3>Proyectos donde trabaja</h3>${PJ.length ? bars(PJ.slice(0, 8).map(x => [x[0], x[1]]), PJ[0][1]) : '<p class="fine">Nadie de este departamento está en un proyecto.</p>'}</div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>Banca del departamento (${bn.length})</h3>${bn.length ? `<div class="pchips">${bn.slice(0, 40).map(p => `<span ${tp(`<b>${esc(p.n)}</b><br>${esc(p.pu || 'Sin puesto')}`)}>${esc(p.n.split(' ').slice(0, 2).join(' '))}</span>`).join('')}</div>` : '<p class="fine">Nadie en banca.</p>'}</div>
    <div class="card"><h3>Habilidades fuertes del departamento</h3>${SK.length ? bars(SK.map(x => [O.tools.skName(x[0]), x[1]]), SK[0][1], 'var(--ok)') : '<p class="fine">Sin habilidades avanzadas evaluadas.</p>'}</div>
  </div>
  <div class="grid g4">
    ${kpi('Equipos a su nombre', s.E.length, 'Computadoras del departamento', 'plain')}
    ${kpi('Por recuperar', rec, 'A nombre de bajas', rec ? 'bad' : 'ok')}
    ${kpi('Sin costo registrado', noCost, 'Se guardaban como $0', noCost ? 'warn' : 'ok')}
    ${kpi('Con asignaciones', s.L.filter(c => c.s === 'P').length, 'Personas con proyecto', 'plain')}
  </div>
  <div class="panel"><h3 style="margin-bottom:8px">Personas del departamento</h3>${tbl('<th>Colaborador</th><th>Puesto</th><th>Situación</th><th>Expediente</th>', s.L.map(c => `<tr><td><b>${esc(c.n)}</b><span class="id">${c.id}</span></td><td style="font-size:.82rem">${esc(c.pu || '—')}</td><td>${c.s === 'P' ? chip('blue', 'En proyecto') : c.s === 'BC' ? chip('bad', 'Banca consultoría') : c.s === 'BN' ? chip('or', 'Banca no consultiva') : chip('gray', 'Banca sin puesto')}</td><td>${c.d} de 7</td></tr>`).join(''))}</div>` : `<div class="empty-state"><i class="fa-solid fa-users-slash"></i><div><b>${esc(n)} no tiene personas activas</b><div class="fine">${dd ? esc(dd.obj) : ''}</div></div></div>`}`;
};
document.addEventListener('click', e => { const d = e.target.closest && e.target.closest('[data-dep]'); if (d && !e.target.closest('#chatRoot')) { DEP.sel = d.dataset.dep; O.go('depto'); } });


/* API para el chatbot */
O.DEP = DEP; O.DEPN = DEPN;
O.tools = { deptStat, ppl, rank, why, profileFor, forecast, skName, shortT, LVN, SIM, STF, simCalc, dateOf };
})();
