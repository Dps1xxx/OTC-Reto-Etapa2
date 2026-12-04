/* Resumen, Indicadores y Por departamento: versión amable, sin gráficas, con el CRM a la vista. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, esc = O.esc, mon = O.mon, chip = O.chip, nb = O.nb, tp = O.tp, S = O.S, kpi = O.kpi, V_ = O.V_, ACT = O.ACT, T = O.tools, pain = O.pain, ben = O.ben, IND = O.IND, GROUPS = O.GROUPS, STL = O.STL;
const tc = s => String(s || '').trim().replace(/è/g, 'é').toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bDe\b/g, 'de').replace(/\bY\b/g, 'y').replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/g, 'DBA').replace(/\bRpa\b/g, 'RPA').replace(/\bBi\b/g, 'BI').replace(/\bGl\b/g, 'GL').replace(/\bAms\b/g, 'AMS').replace(/\bRac\b/g, 'RAC').replace(/\bPm\b/g, 'PM');
const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const first2 = n => tc(n).split(' ').slice(0, 2).join(' ');
const kM = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + ' M' : mon(n);
const k = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + ' millones' : mon(n);

/* ---------- datos del CRM para mostrarlos junto al ERP ---------- */
function crmNums() {
  const C = O.crm && O.crm.CRM, opps = C ? C.opps : [];
  const open = opps.filter(o => o.etapa !== 'Ganada' && o.etapa !== 'Perdida'), won = opps.filter(o => o.etapa === 'Ganada');
  const pond = open.reduce((s, o) => s + (o.monto || 0) * o.prob / 100, 0);
  const need = open.reduce((s, o) => s + o.personas * o.prob / 100, 0) + won.reduce((s, o) => s + o.personas, 0);
  const libres = ACT.filter(c => c.s === 'BC').length;
  const cov = open.filter(o => o.etapa !== 'Perdida').map(o => O.crm.cover(o)[0]);
  return { n: opps.length, open, won, pond, need, libres, mode: C ? C.mode : 'none', src: C ? C.srcName : '', covOk: cov.filter(x => x === 'ok').length, covAll: cov.length };
}
O.crmNums = crmNums;
const crmLine = (c) => c.n ? `Del CRM: se espera vender <b>${mon(c.pond)}</b> y esos tratos pedirían unas <b>${Math.round(c.need)} personas</b>. Hoy hay <b>${c.libres}</b> libres en consultoría, así que ${c.libres >= c.need ? '<b>alcanzan</b>' : '<b>faltarían</b>'}.${c.mode === 'demo' ? ' <em class="ej">datos de ejemplo</em>' : ''}` : 'Conecta el CRM para ver aquí cuánto dinero se espera vender y cuánta gente pedirá.';

/* ---------- tarjetas de departamento ---------- */
const SIT = { P: ['En proyecto', 'blue'], BC: ['Libre · consultoría', 'bad'], BN: ['Libre · área no consultiva', 'or'], BS: ['Libre · sin puesto', 'gray'] };
const dState = s => !s.n ? ['gray', 'Sin personas'] : s.util >= 70 ? ['ok', 'Bien ocupado'] : s.util >= 40 ? ['warn', 'Con gente libre'] : ['bad', 'Mucha gente libre'];
O.deptGrid = () => '';
const deptCards = (only) => `<div class="dp-cards">${O.DEPN.filter(n => !only || T.deptStat(n).n).map(n => { const s = T.deptStat(n), st = dState(s); return `<button class="dp-c ${st[0]}" data-dep="${esc(n)}"><div class="dp-t"><b>${esc(n)}</b>${chip(st[0], st[1])}</div><div class="dp-n"><span><b>${s.n}</b> ${s.n === 1 ? 'persona' : 'personas'}</span><span><b>${s.P}</b> en proyecto</span><span><b>${s.B}</b> ${s.B === 1 ? 'libre' : 'libres'}</span></div></button>`; }).join('')}</div>`;

/* ===================== RESUMEN ===================== */
V_.dash = () => {
  const V = O.getV(), segs = ['P', 'BC', 'BN', 'BS'];
  if (V === 'a') return `<div class="banner a">Así se ve hoy el Resumen: solo conteos de personas. No conecta personas con proyectos, nómina ni ventas.</div>
  <div class="grid g4"><div class="card kpi"><div class="l">Colaboradores en total</div><div class="v">${D.C.length}</div></div><div class="card kpi"><div class="l">Activos</div><div class="v" style="color:var(--ok)">${ACT.length}</div></div><div class="card kpi"><div class="l">Bajas</div><div class="v" style="color:var(--bad)">${O.BAJ.length}</div></div><div class="card kpi"><div class="l">Usuarios de la app</div><div class="v" style="color:var(--blue)">6</div></div></div>
  ${pain([['¿Cuántas personas están libres?', 'No aparece en ninguna pantalla.'], ['¿Cuánto cuesta tenerlas libres?', 'La nómina no se cruza con las asignaciones.'], ['¿Qué se está vendiendo?', 'Las ventas viven en el CRM y el ERP no las ve.']])}`;
  const c = crmNums();
  const urgent = [[O.enCurso.filter(p => p.sp).length, 'bad', 'proyectos en curso sin nadie asignado', 'AMS Manufactura, CITI, SHINE y Fanosa', 'clientes'], [O.vencidos.length, 'bad', 'proyectos vencidos que siguen abiertos', 'Marazzi y SHINE: cerrar o renovar', 'clientes'], [D.A.filter(a => !a.rol).length, 'warn', 'asignaciones sin rol', 'Sin rol no se puede costear', 'asig'], [18, 'warn', 'bajas sin fecha', 'No se puede medir cuánta gente se va', 'colab'], [9, 'warn', 'equipos a nombre de alguien que ya se fue', 'Valor conocido: ' + mon(40693), 'activos'], [D.H.filter(h => h.a === 0).length, 'warn', 'habilidades sin ningún experto activo', D.H.filter(h => h.a < 2).length + ' con menos de 2 expertos', 'matriz']];
  const sinPers = O.enCurso.filter(p => p.sp).length;
  return `<div class="hero"><div class="hero-t"><span class="hero-k">Así está OTC hoy</span><h2>${O.conAsg} de ${ACT.length} personas trabajan en un proyecto. Las otras ${O.banca} están libres y cuestan ${k(O.bancaCost)} al mes.</h2>
    <p>Mientras tanto, ${sinPers} proyectos en curso no tienen a nadie asignado. Es un problema de <b>asignar mejor</b>, no de tener poca gente.</p></div>
    <div class="hero-crm"><i class="fa-solid fa-plug"></i><div><b>Lo que viene del CRM</b><p>${crmLine(c)}</p></div><button class="btn dark" data-go="crm">Ver CRM</button></div></div>
  <div class="grid g4 kp4">
    <div class="card big ok" data-go="asig"><i class="fa-solid fa-briefcase"></i><b>${O.conAsg}</b><span>personas en proyecto</span><em>de ${ACT.length} activas · meta: 85%</em></div>
    <div class="card big bad" data-go="colab"><i class="fa-solid fa-user-clock"></i><b>${O.banca}</b><span>personas libres (banca)</span><em>${k(O.bancaCost)} al mes sin proyecto</em></div>
    <div class="card big bad" data-go="clientes"><i class="fa-solid fa-triangle-exclamation"></i><b>${sinPers}</b><span>proyectos sin gente</span><em>de ${O.enCurso.length} en curso</em></div>
    <div class="card big blue" data-go="clientes"><i class="fa-solid fa-hand-holding-dollar"></i><b>${c.n ? kM(c.pond) : '—'}</b><span>venta esperada (CRM)</span><em>${c.n ? c.open.length + ' oportunidades abiertas' : 'sin CRM conectado'}</em></div>
  </div>
  <div class="grid gw">
    <div class="card"><h3>Lo urgente hoy ${nb}</h3><p class="fine" style="margin-bottom:8px">Toca una línea para ir a resolverlo.</p>${urgent.map(a => `<div class="alert" data-go="${a[4]}"><b class="${a[1]}">${a[0]}</b><div><div class="t">${a[2]}</div><div class="s">${a[3]}</div></div></div>`).join('')}</div>
    <div class="card"><h3>¿A dónde se va la nómina? ${nb}</h3><p class="fine" style="margin-bottom:8px">Nómina activa: <b>${mon(O.nomTot)}</b> al mes.</p>
      ${segs.map(s => `<div class="nm"><span class="nm-d" style="background:${O.SEG[s][1]}"></span><div><b>${O.SEG[s][0]}</b><small>${O.segN(s)} personas</small></div><div class="r"><b>${mon(O.NOM[s])}</b><small>${(O.NOM[s] / O.nomTot * 100).toFixed(0)}% de la nómina</small></div></div>`).join('')}
      <div class="nm tot"><span></span><div><b>Total libres</b><small>${O.banca} personas · meta: 10% o menos</small></div><div class="r"><b>${mon(O.bancaCost)}</b><small>${(O.bancaCost / O.nomTot * 100).toFixed(0)}% de la nómina</small></div></div></div>
  </div>
  <div class="sech"><b><em class="fa-solid fa-sitemap"></em></b><h3>Cómo va cada departamento</h3><i></i></div>${deptCards(true)}
  ${ben('Qué gana OTC con este cambio', [['Ve la banca en un vistazo', O.banca + ' personas sin proyecto y cuánto cuestan, sin armar Excel.'], ['Ve el dinero de ventas junto a la gente', 'El CRM dice cuánto se vende y cuánta gente pedirá; el ERP dice quién está libre.'], ['Decide antes de que venza', 'Alertas de asignaciones por vencer y proyectos sin personal.']])}`;
};

/* ===================== INDICADORES ===================== */
const MAPGO = { resumen: 'dash', asignaciones: 'asig', colaboradores: 'colab', proyectos: 'clientes', activos: 'activos', habilidades: 'matriz' };
const GI = { 1: ['users', 'Qué tanta gente está trabajando y qué tan completos están sus datos.'], 2: ['sack-dollar', 'Cuánto cuesta la gente y qué parte del dinero se está desperdiciando.'], 3: ['diagram-project', 'Si los proyectos tienen gente, responsable y fechas reales.'], 4: ['star', 'Habilidades, equipos de cómputo y calidad de la información.'], 5: ['plug', 'Lo que viene del CRM: dinero esperado y gente que se va a necesitar.'] };
const FACE = { bad: ['circle-xmark', 'Urgente'], warn: ['circle-exclamation', 'Ojo'], ok: ['circle-check', 'Va bien'] };
function crmInd() {
  const c = crmNums(); if (!c.n) return [];
  const cl = D.CL.filter(x => c.open.some(o => nrm(o.cli).slice(0, 5) === nrm(x.n).slice(0, 5))).length;
  const alc = c.libres >= c.need;
  return [
    { g: 5, t: 'Venta esperada (CRM)', v: kM(c.pond), mt: 'Monto × probabilidad', st: 'ok', q: 'Dinero que se espera cerrar según las oportunidades abiertas del CRM, ya ajustado por la probabilidad de cada una.', f: 'suma de (monto × probabilidad) de las oportunidades abiertas', n: c.open.length + ' oportunidades abiertas', go: 'crm' },
    { g: 5, t: 'Personas que pedirán las ventas', v: Math.round(c.need), mt: 'Contra ' + c.libres + ' libres', st: alc ? 'ok' : 'bad', q: 'Cuánta gente necesitarían los tratos si se cierran. Si es mayor que las personas libres, habrá que contratar o capacitar.', f: 'suma de personas × probabilidad (abiertas) + personas de las ganadas', n: alc ? 'Sí hay gente libre para cubrirlo' : 'Faltaría gente', go: 'crm' },
    { g: 5, t: 'Tratos con candidatos listos', v: c.covOk + ' de ' + c.covAll, mt: 'Meta: todos', st: c.covOk === c.covAll ? 'ok' : c.covOk >= c.covAll / 2 ? 'warn' : 'bad', q: 'De los tratos abiertos, en cuántos ya hay en la banca personas con las habilidades que piden.', f: 'tratos con cobertura "Cubierta" ÷ tratos abiertos', n: 'Se calcula con la matriz de habilidades', go: 'crm' },
    { g: 5, t: 'Clientes actuales con oportunidades', v: cl + ' de ' + D.CL.length, mt: 'Crecer donde ya hay confianza', st: cl >= D.CL.length / 2 ? 'ok' : 'warn', q: 'Cuántos de los clientes que ya tenemos tienen un trato abierto. Vender a un cliente actual cuesta menos que conseguir uno nuevo.', f: 'clientes del ERP con al menos una oportunidad abierta ÷ clientes', n: 'Cruce ERP + CRM por nombre de cliente', go: 'clientes' },
  ];
}
V_.ind = () => {
  if (O.getV() === 'a') return `<div class="banner a">Hoy el ERP no calcula ningún indicador: no hay metas, fórmulas ni semáforos. Cada pantalla solo lista registros.</div>
  <div class="grid g3">${[['Utilización de la plantilla', 'Hay que contar a mano cuántos de los 75 activos tienen asignación.'], ['Costo de la banca', 'La nómina no se cruza con las asignaciones; se arma en Excel.'], ['Calidad de los datos', '61 contratos pendientes, 29 sin rol y 21 fechas de 1990: nadie lo mide.']].map(x => `<div class="card"><h3>${x[0]}</h3><p style="color:var(--ink2)">${x[1]}</p></div>`).join('')}</div>
  ${pain([['Sin metas', 'No se sabe qué cifra es buena o mala.'], ['Sin semáforo', 'Todo se ve igual de urgente.'], ['Sin fórmula documentada', 'Dos personas calculan distinto la misma cifra.']])}`;
  const ALL = IND.concat(crmInd()), cnt = s => ALL.filter(i => i.st === s).length, F = S.IF || 'all';
  const gap = i => i.p == null ? 0 : (i.st === 'bad' ? 2 : 1) * (i.meta <= 30 ? Math.max(0, i.p - i.meta) : Math.max(0, i.meta - i.p));
  const top = IND.filter(i => i.st === 'bad').sort((a, b) => gap(b) - gap(a)).slice(0, 3);
  const card = i => `<div class="ic ${i.st}"><div class="ic-h"><i class="fa-solid fa-${FACE[i.st][0]}"></i><b>${FACE[i.st][1]}</b><span>${i.mt}</span></div><h4>${i.t}</h4><div class="ic-v">${i.v}</div><p>${i.q || i.n}</p><div class="ic-f"><a data-go="${MAPGO[i.go] || i.go || 'dash'}">¿Qué hago? Ver en el módulo →</a><details><summary>Cómo se calcula</summary><span>${i.f}</span></details></div></div>`;
  return `<div class="hero ind-h"><div class="hero-t"><span class="hero-k">Indicadores</span><h2>${cnt('bad')} de ${ALL.length} indicadores necesitan acción urgente.</h2><p>${cnt('warn')} tienen ojo y ${cnt('ok')} van bien. Cada tarjeta explica en palabras qué mide y qué hacer; la fórmula queda escondida por si la quieres ver.</p></div></div>
  <div class="sech"><b><em class="fa-solid fa-fire"></em></b><h3>Lo que más urge</h3><i></i></div>
  <div class="grid g3">${top.map(card).join('')}</div>
  <div class="pills" style="margin-top:18px">${[['all', 'Todos', ALL.length], ['bad', 'Urgentes', cnt('bad')], ['warn', 'Con ojo', cnt('warn')], ['ok', 'Van bien', cnt('ok')]].map(x => `<button data-if="${x[0]}" class="${F === x[0] ? 'on' : ''}">${x[1]} ${x[2]}</button>`).join('')}</div>
  ${[1, 2, 3, 4, 5].map(g => { const L = ALL.filter(i => i.g === g && (F === 'all' || i.st === F)); return L.length ? `<div class="sech"><b><em class="fa-solid fa-${GI[g][0]}"></em></b><div><h3 style="margin:0">${GROUPS[g] || 'Ventas y CRM'}</h3><div class="fine">${GI[g][1]}</div></div><i></i></div><div class="grid g4 ic-g">${L.map(card).join('')}</div>` : ''; }).join('')}
  ${ben('Para qué sirven', [['Un número, una frase', 'Cada indicador dice con palabras si va bien o mal.'], ['Misma fórmula para todos', 'La cifra no cambia según quién la calcule.'], ['Dinero y gente juntos', 'Los indicadores de ventas vienen del CRM y se comparan con la banca del ERP.']])}`;
};

/* ===================== POR DEPARTAMENTO ===================== */
V_.depto = () => {
  const V = O.getV();
  if (V === 'a') return `<div class="empty-state"><i class="fa-solid fa-ban"></i><div><b>No existe hoy en el ERP</b><div class="fine">ver cada departamento con su gente, su banca, sus proyectos y sus equipos</div></div></div>${pain([['¿Cómo va mi departamento?', 'Hay que filtrar a mano en varias pantallas.'], ['¿Quién de mi área está libre?', 'La banca no se ve por departamento.'], ['¿Qué equipos tiene mi gente?', 'Los equipos no se cruzan con el departamento.']])}`;
  const n = O.DEP.sel, s = T.deptStat(n), dd = D.DP.find(d => d.n === n), st = dState(s);
  const libres = s.L.filter(c => c.s !== 'P').map(c => ({ c, p: T.ppl[c.id] }));
  const PJ = Object.entries(s.proj).sort((a, b) => b[1] - a[1]);
  const SK = Object.entries(s.sk).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const rec = s.E.filter(x => x.rec).length, nocost = s.E.filter(x => x.cd).length;
  const costLibres = libres.reduce((a, x) => a + (x.p.cost || 0), 0);
  const head = s.n ? `<div class="dd-h ${st[0]}"><div><span class="hero-k">${esc(n)}</span><h2>${s.n} personas: ${s.P} en proyecto y ${s.B} libres.</h2><p>${s.B ? `Tener ${s.B} personas libres cuesta ${mon(costLibres)} al mes. ${s.util >= 70 ? '' : 'Conviene buscarles proyecto pronto.'}` : 'Todo el departamento está en proyecto.'}</p>${dd ? `<p class="fine">${esc(dd.obj)}</p>` : ''}</div>${chip(st[0], st[1])}</div>` : `<div class="empty-state"><i class="fa-solid fa-users-slash"></i><div><b>${esc(n)} no tiene personas activas</b><div class="fine">${dd ? esc(dd.obj) : ''}</div></div></div>`;
  const body = !s.n ? '' : `<div class="grid g4">${kpi('Personas', s.n, 'activas en el departamento', 'plain')}${kpi('En proyecto', s.P, s.util + '% · meta 85%', s.util >= 85 ? 'ok' : s.util >= 50 ? 'warn' : 'bad')}${kpi('Libres', s.B, s.B ? mon(costLibres) + ' al mes' : 'Nadie sin proyecto', s.B ? 'bad' : 'ok')}${kpi('Expedientes completos', s.exp + ' de ' + s.n, 'Meta: todos', s.exp === s.n ? 'ok' : 'warn')}</div>
  <div class="card"><h3>Quiénes están libres ${nb}</h3>${libres.length ? `<div class="pcards">${libres.map(x => { const sk = Object.entries(x.p.sk || {}).filter(e => e[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3); return `<div class="pc"><div class="pc-t"><b>${esc(first2(x.p.n))}</b>${chip(SIT[x.c.s][1], SIT[x.c.s][0])}</div><div class="fine">${esc(tc(x.p.pu || 'Sin puesto registrado'))}</div><div class="pc-s">${sk.length ? sk.map(e => `<span>${esc(T.skName(e[0]))}</span>`).join('') : '<em>Sin habilidades fuertes evaluadas</em>'}</div></div>`; }).join('')}</div><p class="fine" style="margin-top:10px">¿A quién mandar a un proyecto nuevo? Usa el <a class="lnk" data-go="staff">Asistente de staffing</a>.</p>` : '<p class="fine">Nadie en banca.</p>'}</div>
  <div class="grid g2"><div class="card"><h3>En qué proyectos trabaja</h3>${PJ.length ? `<ul class="plain-l">${PJ.slice(0, 8).map(x => `<li><span>${esc(x[0])}</span><b>${x[1]} ${x[1] === 1 ? 'persona' : 'personas'}</b></li>`).join('')}</ul>` : '<p class="fine">Nadie de este departamento está en un proyecto.</p>'}</div>
  <div class="card"><h3>En qué es fuerte</h3>${SK.length ? `<div class="tags">${SK.map(x => `<span>${esc(T.skName(x[0]))} <b>${x[1]}</b></span>`).join('')}</div><p class="fine" style="margin-top:8px">El número es cuántas personas del departamento tienen nivel Avanzado o Experto.</p>` : '<p class="fine">Aún no hay habilidades avanzadas evaluadas.</p>'}</div></div>
  <div class="card"><h3>Equipos de cómputo</h3><p>${s.E.length} equipos a nombre del departamento${rec ? `, <b style="color:var(--bad)">${rec} a nombre de alguien que ya se fue</b>` : ''}${nocost ? `, ${nocost} sin costo registrado` : ''}.</p></div>`;
  return `<div class="dp-pills2">${O.DEPN.map(x => { const t = T.deptStat(x), q = dState(t); return `<button data-dep="${esc(x)}" class="${x === n ? 'on' : ''}"><i class="dot ${q[0]}"></i><span>${esc(x)}</span><small>${t.n}</small></button>`; }).join('')}</div>${head}${body}`;
};
})();
