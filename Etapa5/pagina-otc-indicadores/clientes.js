/* Clientes: tarjetas con salud, gente, costo, proyectos y oportunidades del CRM (integración visible). */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, esc = O.esc, mon = O.mon, chip = O.chip, nb = O.nb, tp = O.tp, S = O.S, kpi = O.kpi, V_ = O.V_, ACT = O.ACT, T = O.tools, pain = O.pain;
const tc = s => String(s || '').trim().replace(/è/g, 'é').toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bDe\b/g, 'de').replace(/\bRac\b/, 'RAC').replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/g, 'DBA').replace(/\bRpa\b/g, 'RPA').replace(/\bBi\b/g, 'BI').replace(/\bGl\b/g, 'GL').replace(/\bAms\b/g, 'AMS').replace(/\bRac\b/g, 'RAC').replace(/\bPm\b/g, 'PM');
const ck = s => String(s || '').trim().toUpperCase().slice(0, 5);
const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const CL = { f: 'all' };
const stCol = n => (O.crm.STAGES[O.crm.stIdx(n)] || [])[2] || 'gray';

function model() {
  const opps = O.crm.CRM.opps, ev = T.forecast().ev;
  const rows = D.CL.map(c => {
    const key = ck(c.n), ps = D.P.filter(p => ck(p.cl) === key), os = opps.filter(o => ck(o.cli) === key);
    const people = ps.reduce((s, p) => s + p.n, 0), cost = ps.reduce((s, p) => s + p.cm, 0);
    const open = os.filter(o => o.etapa !== 'Ganada' && o.etapa !== 'Perdida'), won = os.filter(o => o.etapa === 'Ganada');
    const pond = open.reduce((s, o) => s + (o.monto || 0) * o.prob / 100, 0);
    const bad = ps.filter(p => p.v).length, gap = ps.filter(p => p.est === 'EN CURSO' && p.sp).length;
    const lib = ev.filter(e => ck(e.cl) === key && e.day >= 0 && e.day <= 90);
    const health = bad ? ['bad', 'En riesgo'] : gap ? ['warn', 'Con huecos'] : ps.some(p => p.est === 'EN CURSO') ? ['ok', 'Sano'] : ['gray', 'Por arrancar'];
    return { c, ps, os, open, won, pond, people, cost, bad, gap, lib, health };
  });
  const matched = new Set(D.CL.map(c => ck(c.n)));
  return { rows, newOpps: opps.filter(o => o.cli && !matched.has(ck(o.cli))), opps };
}
const mon0 = n => '$' + Math.round(n).toLocaleString('en-US');

V_.clientes = () => {
  const V = O.getV();
  if (V === 'a') return `<div class="banner a">Así se ve hoy el catálogo de clientes: solo nombre, industria y una lista de proyectos con estatus, PM y fechas.</div>
  <div class="panel"><table><thead><tr><th>Código</th><th>Cliente</th><th>Industria</th><th>Proyectos</th></tr></thead><tbody>${D.CL.map(c => `<tr><td class="code">${c.cod}</td><td><b>${esc(c.n)}</b></td><td>${esc(c.ind)}</td><td>${c.np}</td></tr>`).join('')}</tbody></table></div>
  ${pain([['Sin cruce con ventas', 'No se ve qué oportunidades hay con cada cliente.'], ['6 de 12 proyectos sin PM', 'Nadie responde por el proyecto.'], ['Sin tarifa de venta', 'Se conoce el costo, pero no el margen.']])}`;
  const M = model(), q = nrm(S.clQ || '').trim(), crm = O.crm.CRM;
  const f = CL.f;
  let L = M.rows.filter(r => (!q || nrm(r.c.n + ' ' + r.ps.map(p => p.pr).join(' ') + ' ' + r.os.map(o => o.nom).join(' ')).includes(q)) && (f === 'all' || (f === 'risk' && (r.bad || r.gap)) || (f === 'opp' && r.open.length)));
  L = L.sort((a, b) => b.people - a.people || b.pond - a.pond);
  const pondAll = M.opps.filter(o => o.etapa !== 'Ganada' && o.etapa !== 'Perdida').reduce((s, o) => s + (o.monto || 0) * o.prob / 100, 0);
  const upsell = M.rows.reduce((s, r) => s + r.open.length, 0);
  const st = crm.mode === 'none' ? ['warn', 'CRM sin conectar', 'plug-circle-xmark'] : crm.mode === 'demo' ? ['blue', 'CRM en modo demostración · datos ficticios', 'flask'] : ['ok', 'CRM conectado · ' + esc(crm.srcName), 'plug-circle-check'];
  const head = `<div class="card crm-head cl-crm"><i class="fa-solid fa-${st[2]} crm-ic ${st[0]}"></i><div style="flex:1;min-width:220px"><h3 style="margin:0">Integrado con el CRM</h3><div class="fine">${crm.opps.length ? `${crm.opps.length} oportunidades cruzadas con los clientes del ERP · pronóstico ponderado ${mon0(pondAll)}` : 'Conecta el CRM o carga un archivo para ver las oportunidades de cada cliente aquí.'}</div></div>${chip(st[0], st[1])}<button class="btn dark" data-go="crm"><i class="fa-solid fa-plug"></i> Abrir módulo CRM</button></div>`;
  const kp = `<div class="grid g4">${kpi('Clientes activos', D.CL.length, `${M.rows.filter(r => r.ps.some(p => p.est === 'EN CURSO')).length} con proyectos en curso`, 'plain')}${kpi('Pronóstico de ventas (CRM)', mon0(pondAll), 'Monto abierto × probabilidad', 'ok')}${kpi('Oportunidades con clientes actuales', upsell, 'Crecer donde ya trabajamos', upsell ? 'ok' : 'plain')}${kpi('Clientes con riesgo', M.rows.filter(r => r.bad || r.gap).length, 'Vencidos o proyectos sin gente', 'bad')}</div>`;
  const pills = `<div class="pills">${[['all', 'Todos', M.rows.length], ['risk', 'Con riesgo', M.rows.filter(r => r.bad || r.gap).length], ['opp', 'Con oportunidades', M.rows.filter(r => r.open.length).length]].map(x => `<button data-clf="${x[0]}" class="${f === x[0] ? 'on' : ''}">${x[1]} ${x[2]}</button>`).join('')}<input class="in" data-q="cl" placeholder="Buscar cliente, proyecto u oportunidad" value="${esc(S.clQ || '')}" aria-label="Buscar" style="margin-left:auto;min-width:240px"></div>`;
  const card = r => `<div class="card cc"><div class="cc-h"><div><h3 style="margin:0">${esc(tc(r.c.n))}</h3><div class="fine">${esc(r.c.ind.trim())} · ${r.c.cod}</div></div>${chip(r.health[0], r.health[1])}</div>
    <div class="cc-n"><div><b>${r.ps.length}</b><span>proyectos</span></div><div><b>${r.people}</b><span>personas</span></div><div><b>${r.cost ? mon0(r.cost / 1000) + 'k' : '—'}</b><span>costo al mes</span></div><div class="crmn"><b>${r.open.length ? mon0(r.pond / 1000) + 'k' : '—'}</b><span>pronóstico CRM</span></div></div>
    <div class="cc-s">Proyectos</div>${r.ps.map(p => { const s = p.v ? ['bad', 'Vencido'] : p.est === 'EN CURSO' ? (p.sp ? ['bad', 'Sin personal'] : ['ok', p.n + ' personas']) : ['gray', 'Por iniciar']; return `<div class="cc-r"><span>${esc(p.pr)}</span>${chip(s[0], s[1])}</div>`; }).join('')}
    <div class="cc-s crm-s"><i class="fa-solid fa-plug"></i> Oportunidades del CRM ${r.os.length ? '' : '<em>(ninguna)</em>'}</div>${r.os.map(o => { const cv = o.etapa === 'Perdida' ? null : O.crm.cover(o); return `<div class="cc-o"><div><b>${esc(o.nom)}</b>${o.demo ? ' <em class="ej">ejemplo</em>' : ''}<div class="fine">${o.monto != null ? mon0(o.monto) : '—'} · ${o.prob}%${o.inicio ? ' · inicio ' + o.inicio : ''} · ${o.personas} pers.</div></div><div class="cc-oc">${chip(stCol(o.etapa), o.etapa)}${cv ? chip(cv[0], 'Banca: ' + cv[1].toLowerCase()) : ''}</div></div>`; }).join('')}
    ${(r.bad || r.lib.length || r.open.length) ? `<div class="cc-s">A futuro</div><ul class="cc-f">${r.bad ? `<li><i class="fa-solid fa-triangle-exclamation" style="color:var(--bad)"></i> ${r.bad} proyecto${r.bad > 1 ? 's' : ''} vencido${r.bad > 1 ? 's' : ''}: renovar o cerrar.</li>` : ''}${r.lib.length ? `<li><i class="fa-solid fa-user-clock" style="color:var(--s-bn)"></i> ${r.lib.length} persona${r.lib.length > 1 ? 's' : ''} se libera${r.lib.length > 1 ? 'n' : ''} en 90 días: buscarles proyecto.</li>` : ''}${r.open.length ? `<li><i class="fa-solid fa-arrow-trend-up" style="color:var(--ok)"></i> Si se gana lo abierto, pedirá ${r.open.reduce((s, o) => s + o.personas, 0)} ${r.open.reduce((s, o) => s + o.personas, 0) === 1 ? 'persona' : 'personas'}.</li>` : ''}</ul>` : ''}</div>`;
  const nw = M.newOpps.length ? `<div class="card"><h3>Prospectos del CRM que aún no son clientes del ERP <span class="chip c-gray">${M.newOpps.length}</span></h3>${O.tbl('<th>Cliente</th><th>Oportunidad</th><th>Etapa</th><th class="r">Monto</th><th class="r">Prob.</th>', M.newOpps.map(o => `<tr><td><b>${esc(o.cli)}</b>${o.demo ? ' <em class="ej">ejemplo</em>' : ''}</td><td>${esc(o.nom)}</td><td>${chip(stCol(o.etapa), o.etapa)}</td><td class="r">${o.monto != null ? mon0(o.monto) : '—'}</td><td class="r">${o.prob}%</td></tr>`).join(''))}<p class="fine" style="margin-top:8px">Si se ganan, se darían de alta como clientes nuevos.</p></div>` : '';
  return `${head}${O.crmWhy('cl')}${kp}${pills}<div class="grid g2 cc-grid">${L.map(card).join('') || '<div class="card"><p class="muted">Nada coincide.</p></div>'}</div>${nw}`;
};
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-clf]'); if (el) { CL.f = el.dataset.clf; O.render(true); } });
})();
