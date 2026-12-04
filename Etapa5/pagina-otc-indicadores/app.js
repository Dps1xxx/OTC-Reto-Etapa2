/* OTC HR Management · demo de indicadores (estático, sin build). Datos en data.js */
(function () {
'use strict';
const D = window.OTC;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mon = n => '$' + Math.round(n).toLocaleString('en-US');
const monD = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const chip = (c, t) => `<span class="chip c-${c}">${esc(t)}</span>`;
const nb = '<span class="nb">NUEVO</span>';
const tp = h => `data-tip="${esc(h)}"`;
D.R.push({ cod: 'R0142', n: 'PENDIENTE', niv: 'Jefe de Área', dep: '', fam: '' });
D.CL.forEach(c => { c.n = c.n.trim(); c.ind = c.ind.trim(); });
const fx = t => t.replace(/\bAms\b/g, 'AMS').replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/g, 'DBA').replace(/\bShine\b/g, 'SHINE');
D.P.forEach(p => { p.cl = p.cl.trim(); p.pr = fx(p.pr); }); D.A.forEach(a => { a.pr = fx(a.pr); });

/* ---------------- cifras (corte 17-nov-2026) ---------------- */
const ACT = D.C.filter(c => c.act), BAJ = D.C.filter(c => !c.act);
const conAsg = ACT.filter(c => c.s === 'P').length, banca = ACT.length - conAsg;
const NOM = { P: 1924711, BC: 1086301, BN: 216982, BS: 690870 };
const nomTot = 3918864, bancaCost = 1994154;
const expOk = ACT.filter(c => c.d === 7).length;
const enCurso = D.P.filter(p => p.est === 'EN CURSO');
const sinPers = enCurso.filter(p => p.sp).length;
const vencidos = D.P.filter(p => p.v);
const sinPM = D.P.filter(p => !p.pm).length;
const habLow = D.H.filter(h => h.a < 2).length, habZero = D.H.filter(h => h.a === 0).length;
const sinRol = D.A.filter(a => !a.rol).length, f1990 = D.A.filter(a => a.fd).length;
const SEG = { P: ['En proyectos', 'var(--s-proy)'], BC: ['Banca consultoría', 'var(--s-bc)'], BN: ['Banca no consultiva', 'var(--s-bn)'], BS: ['Banca sin puesto', 'var(--s-bs)'] };
const segN = k => ACT.filter(c => c.s === k).length;
const STL = { bad: 'Fuera de meta', warn: 'En riesgo', ok: 'Cerca de la meta' };
const COL = { bad: 'var(--bad)', warn: '#d97706', ok: 'var(--ok)' };
const IND = [
  { g: 1, t: 'Tasa de utilización', v: '40%', p: 40, meta: 85, mt: 'Meta ≥ 85%', st: 'bad', f: 'activos con asignación ÷ activos × 100', n: '30 de 75 activos trabajan en un proyecto', go: 'asignaciones' },
  { g: 1, t: 'Personas en banca', v: '60%', p: 60, meta: 15, mt: 'Meta ≤ 15%', st: 'bad', f: 'activos sin asignación ÷ activos × 100', n: '45 personas sin proyecto registrado', go: 'colaboradores' },
  { g: 1, t: 'Expedientes completos', v: '55%', p: 54.7, meta: 100, mt: 'Meta 100%', st: 'warn', f: 'expedientes 7/7 ÷ activos × 100', n: '41 de 75; 61 contratos pendientes', go: 'colaboradores' },
  { g: 1, t: 'Bajas con fecha registrada', v: '44%', p: 43.8, meta: 100, mt: 'Meta 100%', st: 'bad', f: 'bajas con fecha ÷ bajas totales × 100', n: '14 de 32; sin fecha no se mide la rotación', go: 'colaboradores' },
  { g: 2, t: 'Peso de la banca en la nómina', v: '50.9%', p: 50.9, meta: 10, mt: 'Meta ≤ 10%', st: 'bad', f: 'costo de banca ÷ nómina activa × 100', n: '$1,994,154 de $3,918,864 al mes', go: 'resumen' },
  { g: 2, t: 'Nómina asignada a proyectos', v: '49.1%', p: 49.1, meta: 90, mt: 'Meta ≥ 90%', st: 'bad', f: 'costo asignado ÷ nómina activa × 100', n: '$1,924,711 al mes en proyectos', go: 'resumen' },
  { g: 2, t: 'Banca sin puesto', v: '35%', p: 34.6, meta: 0, mt: 'Meta 0%', st: 'bad', f: 'costo banca sin puesto ÷ costo de banca × 100', n: '15 personas, $690,870 sin poder clasificar', go: 'colaboradores' },
  { g: 2, t: 'Costo por hora promedio', v: '$349.9', p: null, mt: 'Meta: menor que la tarifa', st: 'warn', f: 'sueldo mensual ÷ horas laborables', n: 'Mediana $329.1 · 70 con sueldo · tarifa sin capturar', go: 'proyectos' },
  { g: 3, t: 'Cobertura de proyectos', v: '43%', p: 42.9, meta: 100, mt: 'Meta 100%', st: 'bad', f: 'en curso con personal ÷ en curso × 100', n: '3 de 7 proyectos en curso tienen gente', go: 'proyectos' },
  { g: 3, t: 'Proyectos con PM', v: '50%', p: 50, meta: 100, mt: 'Meta 100%', st: 'bad', f: 'proyectos con PM ÷ proyectos × 100', n: '6 de 12 proyectos sin responsable', go: 'proyectos' },
  { g: 3, t: 'Asignaciones completas', v: '6.5%', p: 6.5, meta: 100, mt: 'Meta 100%', st: 'bad', f: 'asignaciones con rol y vigencia ÷ total × 100', n: '2 de 31; 29 con rol PENDIENTE, 21 inician en 1990', go: 'asignaciones' },
  { g: 3, t: 'Proyectos vencidos abiertos', v: '2', p: null, mt: 'Meta 0', st: 'bad', f: 'proyectos en curso con fecha fin < hoy', n: 'Marazzi (−55 días) y SHINE (−18 días)', go: 'proyectos' },
  { g: 4, t: 'Cobertura de habilidades', v: '84.5%', p: 84.5, meta: 100, mt: 'Meta 100%', st: 'warn', f: 'habilidades con ≥ 2 avanzados ÷ habilidades × 100', n: '60 de 71; 6 sin ningún experto activo', go: 'habilidades' },
  { g: 4, t: 'Equipos por recuperar', v: '9', p: null, mt: 'Meta 0', st: 'bad', f: 'equipos a nombre de bajas sin devolución', n: '$40,693 en valor conocido; 5 sin costo', go: 'activos' },
  { g: 4, t: 'Equipos con costo conocido', v: '43%', p: 43.1, meta: 100, mt: 'Meta 100%', st: 'bad', f: 'equipos con costo ÷ equipos × 100', n: '53 de 123; 70 sin costo registrado', go: 'activos' },
  { g: 4, t: 'Validaciones de datos superadas', v: '96%', p: 96, meta: 100, mt: 'Meta 100%', st: 'ok', f: 'validaciones OK ÷ validaciones × 100', n: '24 de 25 tras corregir 60 hallazgos', go: 'resumen' },
];
const IQ = {"Tasa de utilización": "De cada 100 personas activas, cuántas están trabajando en un proyecto. Hoy son 40; la meta es 85.", "Personas en banca": "Banca = personas activas que no tienen proyecto. Hoy son 60 de cada 100; la meta es 15 o menos.", "Expedientes completos": "Cada persona debe tener 7 documentos básicos. Aquí se ve cuántas ya los tienen todos.", "Bajas con fecha registrada": "Si no sabemos cuándo se fue alguien, no podemos medir cuánta gente se va cada mes.", "Peso de la banca en la nómina": "De cada $100 de nómina, cuánto se paga a personas que no tienen proyecto.", "Nómina asignada a proyectos": "De cada $100 de nómina, cuánto se paga a gente que sí está en un proyecto.", "Banca sin puesto": "Parte de la banca que ni siquiera tiene puesto registrado, así que no sabemos qué puede vender.", "Costo por hora promedio": "Lo que cuesta una hora de una persona. Debe ser menor a lo que se cobra al cliente, pero esa tarifa aún no se captura.", "Cobertura de proyectos": "De los proyectos en curso, cuántos ya tienen gente asignada.", "Proyectos con PM": "Cada proyecto debe tener un responsable de OTC (PM). Aquí se ve cuántos sí lo tienen.", "Asignaciones completas": "Una asignación está completa si dice el rol y tiene fechas reales. Casi ninguna lo está.", "Proyectos vencidos abiertos": "Proyectos que siguen abiertos aunque su fecha de fin ya pasó.", "Cobertura de habilidades": "Habilidades con al menos 2 personas en nivel Avanzado o Experto. Si solo hay una y se va, se pierde la habilidad.", "Equipos por recuperar": "Computadoras que siguen a nombre de alguien que ya se dio de baja.", "Equipos con costo conocido": "De cuántos equipos sabemos cuánto costaron; el resto se guarda como $0.", "Validaciones de datos superadas": "Revisiones automáticas de calidad de datos que ya pasan sin errores."};
IND.forEach(i => { i.q = IQ[i.t] || ''; });
const GROUPS = { 1: 'Personas y utilización', 2: 'Costo y margen', 3: 'Proyectos y entrega', 4: 'Talento, activos y datos' };

const MXH = ['eBS GL', 'eBS AP', 'eBS AR', 'eBS PO', 'Cloud GL', 'Cloud AP', 'Cloud AR', 'Cloud PO', 'DBA', 'OBI', 'PLSQL', 'JAVA', 'Oracle EBS', 'Inglés'];
const MX = [
  ['Abraham G.', ['I','A','A','E','','','','','B','B','E','I','E','B']],
  ['Alberto B.', ['','','','','','','','','','','A','A','','I']],
  ['Alberto C.', ['B','I','I','E','','','','','I','','E','','E','E']],
  ['Alle R.',    ['B','','','','B','','','','B','B','A','','B','I']],
  ['Carlos V.',  ['E','E','E','A','','','','','B','','E','B','E','B']],
  ['Carlos I.',  ['I','I','I','I','A','A','A','A','','','E','','I','I']],
  ['Carlos P.',  ['','','','','I','A','A','A','','','B','','','I']],
  ['Claudio A.', ['E','E','E','E','A','A','A','B','A','I','E','I','E','A']],
  ['Fabian U.',  ['','','A','E','','','A','E','','','','','','A']],
];
const LV = { '': ['l0', 'No evaluado'], B: ['l1', 'Básico'], I: ['l2', 'Intermedio'], A: ['l3', 'Avanzado'], E: ['l4', 'Experto'] };
const CAND = [['Claudio A.', 'Avanzado', 'Consultor técnico Oracle EBS senior'], ['Gabriel G.', 'Experto', 'Consultor DBA Oracle senior'], ['Jesús H.', 'Avanzado', 'Sin puesto registrado']];

/* ---------------- helpers ---------------- */
function ring(p, st, size, label) {
  const r = size / 2 - 8, C = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p));
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke-width="9" class="ring-track"/><circle class="rarc" cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${COL[st]}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - v / 100)}" transform="rotate(-90 ${size/2} ${size/2})"/></svg>`;
}
function meter(p, meta, st, h) { return `<div class="meter" ${h ? `style="height:${h}px"` : ''}><i style="width:${Math.max(2, p)}%;background:${COL[st]}"></i>${meta != null ? `<u style="left:calc(${meta}% - 1px)" title="Meta"></u>` : ''}</div>`; }
function donut(parts, center, sub, size, pie) {
  size = size || 300; const c = size / 2, R = pie ? size * .25 : size * .32, sw = pie ? size * .5 : size * .17, tot = parts.reduce((s, p) => s + p.v, 0), C = 2 * Math.PI * R; let off = 0;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img">${parts.map(p => { const len = p.v / tot * C; const s = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="${p.c}" stroke-width="${sw}" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${c} ${c})" ${tp(`<b>${p.n}</b><br>${p.v} (${(p.v / tot * 100).toFixed(1)}%)`)} style="cursor:pointer"/>`; off += len; return s; }).join('')}${center != null ? `<text x="${c}" y="${c + 4}" text-anchor="middle" font-size="${size * .12}" font-weight="800" fill="var(--ink)">${center}</text><text x="${c}" y="${c + size * .09}" text-anchor="middle" font-size="${size * .045}" fill="var(--ink2)">${sub}</text>` : ''}</svg>`;
}
const legend = parts => `<div class="legend">${parts.map(p => `<span><i style="background:${p.c}"></i>${p.n}</span>`).join('')}</div>`;
const kpi = (l, v, m, st) => `<div class="card kpi ${st || 'plain'}"><div class="l">${l}</div><div class="v">${v}</div><div class="m">${m || ''}</div></div>`;
const act = '<td class="act"><i class="fa-solid fa-pen" title="Editar"></i><i class="fa-solid fa-trash" title="Eliminar"></i></td>';
function ben(title, list) { return `<div class="ben"><h3>${title}</h3><ul>${list.map(x => `<li><b>${x[0]}</b>${x[1]}</li>`).join('')}</ul></div>`; }
function pain(list) { return `<div class="pain"><h3>Lo que hoy no se puede responder</h3><ul>${list.map(x => `<li><b>${x[0]}</b>${x[1]}</li>`).join('')}</ul></div>`; }
const banner = (v, a, d) => `<div class="banner ${v}">${v === 'a' ? a : d}</div>`;
const tbl = (head, rows, empty) => `<div class="tw"><table><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td class="empty" colspan="12">${empty || 'Sin resultados.'}</td></tr>`}</tbody></table></div>`;
const selOpts = (id, opts, cur) => `<select class="sel" data-f="${id}">${opts.map(o => `<option value="${o[0]}" ${o[0] === cur ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
const toolbar = (id, ph, selects, btns) => `<div class="bar-t"><input class="in" data-q="${id}" placeholder="${ph}" value="${esc(S[id + 'Q'] || '')}" aria-label="${ph}">${selects}<span class="sp"></span>${btns}</div>`;
const B = (cls, ic, t) => `<button class="btn ${cls}" data-toast="Demo estático: esta acción existe en el sistema real."><i class="fa-solid fa-${ic}"></i> ${t}</button>`;
const pill = (cls, t) => `<span class="chip pill c-${cls}">${esc(t)}</span>`;

/* ---------------- estado ---------------- */
let M = 'dash', V = 'd';
const S = { colQ: '', colE: 'all', colSit: 'all', colTab: 'list', asgQ: '', asgE: 'all', asgT: 'all', asgC: 'all', asgF: 'all', hQ: '', hT: 'all', rQ: '', rT: 'all', dQ: '', dT: 'all', clQ: '', clT: 'all', clOpen: '', acQ: '', acE: 'all', acM: 'all', acTab: 'list', acAs: 'all', mxQ: '', mxE: 'all', mxF: 'all', mxN: 'all', IF: 'all', hov: '', hCov: 'all' };
const q0 = new URLSearchParams(location.search); if (q0.get('v')) V = q0.get('v') === 'a' ? 'a' : 'd';

const MODS = [
  { k: 'dash', n: 'Resumen', t: 'Módulo de Dashboard', ic: 'chart-pie' },
  { k: 'depto', n: 'Por departamento', t: 'Módulo por Departamento', ic: 'sitemap', nw: 1 },
  { k: 'ind', n: 'Indicadores', t: 'Módulo de Indicadores', ic: 'gauge-high', nw: 1 },
  { k: 'colab', n: 'Colaboradores', t: 'Módulo de Colaboradores', ic: 'users' },
  { k: 'matriz', n: 'Matriz de Habilidades', t: 'Módulo de Matriz', ic: 'table-cells' },
  { k: 'asig', n: 'Asignaciones', t: 'Módulo de Asignaciones', ic: 'user-check' },
  { sec: 'Herramientas' },
  { k: 'sim', n: 'Simulador ¿y si…?', t: 'Módulo de Simulador', ic: 'sliders', nw: 1 },
  { k: 'staff', n: 'Asistente de staffing', t: 'Módulo de Staffing', ic: 'user-plus', nw: 1 },
  { k: 'pron', n: 'Pronóstico de banca', t: 'Módulo de Pronóstico', ic: 'chart-line', nw: 1 },
  { k: 'red', n: 'Mapa de red', t: 'Módulo de Red', ic: 'diagram-project', nw: 1 },
  { k: 'carga', n: 'Cargar archivos', t: 'Módulo de Carga de Archivos', ic: 'file-csv', nw: 1 },
  { k: 'crm', n: 'Integración CRM', t: 'Módulo de Integración CRM', ic: 'plug', nw: 1 },
  { sec: 'Configuración' },
  { k: 'hab', n: 'Habilidades', t: 'Módulo de Habilidades', ic: 'star', sub: 1 },
  { k: 'roles', n: 'Roles', t: 'Módulo de Roles', ic: 'briefcase', sub: 1 },
  { k: 'clientes', n: 'Clientes', t: 'Módulo de Clientes', ic: 'handshake', sub: 1 },
  { k: 'activos', n: 'Inventario Activos', t: 'Módulo de Activos', ic: 'laptop', sub: 1 },
];
const V_ = {};

/* ===================== RESUMEN ===================== */
V_.dash = () => {
  const dep = {}; ACT.forEach(c => { const k = c.dep || 'Sin departamento'; dep[k] = (dep[k] || 0) + 1; });
  const DC = ['#3b82f6', '#ec4899', '#16a34a', '#f59e0b', '#8b5cf6', '#64748b', '#06b6d4'];
  const depParts = Object.entries(dep).sort((a, b) => b[1] - a[1]).map((e, i) => ({ n: e[0], v: e[1], c: DC[i % DC.length] }));
  const genParts = [{ n: 'Masculino', v: 77, c: '#3b82f6' }, { n: 'Femenino', v: 30, c: '#ec4899' }, { n: 'Otro', v: 0, c: '#64748b' }];
  const stParts = [{ n: 'Activos', v: ACT.length, c: '#16a34a' }, { n: 'Bajas', v: BAJ.length, c: '#dc2626' }];
  const base = `
  <div class="grid g4">
    <div class="card kpi"><div class="l">Total Colaboradores</div><div class="v" style="color:var(--ink)">${D.C.length}</div></div>
    <div class="card kpi"><div class="l">Colaboradores Activos</div><div class="v" style="color:#16a34a">${ACT.length}</div></div>
    <div class="card kpi"><div class="l">Bajas</div><div class="v" style="color:#dc2626">${BAJ.length}</div></div>
    <div class="card kpi"><div class="l">Usuarios App</div><div class="v" style="color:#2563eb">6</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>Estatus de Colaboradores</h3><div class="donut-wrap">${donut(stParts, null, '', 300)}</div>${legend(stParts)}</div>
    <div class="card"><h3>Distribución por Género</h3><div class="donut-wrap">${donut(genParts, null, '', 300, true)}</div>${legend(genParts)}</div>
  </div>`;
  if (V === 'a') return `${banner('a', 'Así se ve hoy el Resumen: conteos de personas y dos gráficas. No conecta personas con proyectos ni con nómina.')}${base}
  ${pain([['¿Cuántas personas están en banca?', 'No aparece en ninguna pantalla.'], ['¿Cuánto cuesta la banca?', 'La nómina no se cruza con asignaciones.'], ['¿Qué proyectos están en riesgo?', 'Proyectos sin personal o vencidos pasan inadvertidos.']])}`;
  const segs = ['P', 'BC', 'BN', 'BS'];
  const g = [
    ['Utilización', 40, 'bad', '40%', `${conAsg} de ${ACT.length} activos en proyecto · Meta ≥ 85%`],
    ['Peso de la banca', 50.9, 'bad', '50.9%', `${mon(bancaCost)} al mes · Meta ≤ 10%`],
    ['Cobertura de proyectos', 42.9, 'bad', `${enCurso.length - sinPers} de ${enCurso.length}`, `${sinPers} en curso sin personal · Meta 100%`],
    ['Expedientes completos', pct(expOk, ACT.length), 'warn', `${expOk} de ${ACT.length}`, `${Math.round(expOk / ACT.length * 100)}% con 7 de 7 documentos · Meta 100%`],
  ];
  return `${banner('d', '', 'Resumen con indicadores y metas. Todo sale de las mismas tablas que ya capturan; se calcula automático.')}
  <div class="grid g4">${g.map(x => `<div class="card kpi ${x[2]}" style="cursor:pointer" data-go="ind"><div class="l">${x[0]} ${nb}</div><div class="v">${x[3]}</div><div class="m">${x[4]}</div></div>`).join('')}</div>
  <div class="grid g2">
    <div class="card"><h3>Hoy contra la meta ${nb}</h3><p class="fine" style="margin-bottom:6px">La línea negra es la meta. Toca un indicador para ver su fórmula.</p>
      ${[['Utilización', 40, 85, '40%', 'bad'], ['Peso de la banca', 50.9, 10, '50.9%', 'bad'], ['Cobertura de proyectos', 42.9, 100, '43%', 'bad'], ['Asignaciones completas', 6.5, 100, '6.5%', 'bad'], ['Expedientes completos', 54.7, 100, '55%', 'warn'], ['Cobertura de habilidades', 84.5, 100, '84.5%', 'warn'], ['Equipos con costo', 43.1, 100, '43%', 'bad']].map(x => `<div class="gm" data-go="ind"><span>${x[0]}</span>${meter(x[1], x[2], x[4])}<span class="gv" style="color:${COL[x[4]]}">${x[3]}</span></div>`).join('')}</div>
    <div class="card"><h3>Semáforo de los 16 indicadores ${nb}</h3>
      <div class="ring" style="margin:6px 0 14px">${ring(100 * IND.filter(i => i.st === 'bad').length / IND.length, 'bad', 96, 'Indicadores fuera de meta')}<div><div class="rv">${IND.filter(i => i.st === 'bad').length} de ${IND.length}</div><div class="rm">indicadores fuera de meta hoy</div></div></div>
      <div class="stackb">${['bad', 'warn', 'ok'].map(k => `<div style="width:${IND.filter(i => i.st === k).length / IND.length * 100}%;background:${COL[k]}" ${tp(`<b>${STL[k]}</b><br>${IND.filter(i => i.st === k).length} indicadores`)}></div>`).join('')}</div>
      <div class="legend">${['bad', 'warn', 'ok'].map(k => `<span><i style="background:${COL[k]}"></i>${STL[k]} ${IND.filter(i => i.st === k).length}</span>`).join('')}</div>
      <p class="fine" style="margin:12px 0">Metas sugeridas por el equipo de consultoría; el semáforo usa los datos que ya captura el ERP.</p>
      <button class="btn red" data-go="ind">Ver los 16 indicadores</button></div>
  </div>
  <div class="grid gw">
    <div class="card"><h3>Nómina activa mensual: ${mon(nomTot)} ${nb}</h3>
      <div class="stackb" style="height:34px">${segs.map(k => { const w = NOM[k] / nomTot * 100; return `<div class="${k === 'BS' ? 'hatch' : ''}" style="width:${w}%;background-color:${SEG[k][1]}" ${tp(`<b>${SEG[k][0]}</b><br>${mon(NOM[k])} al mes · ${w.toFixed(1)}%<br>${segN(k)} personas`)}>${w > 9 ? `<span class="lbl">${w.toFixed(1)}%</span>` : ''}</div>`; }).join('')}</div>
      <div class="tw" style="margin-top:12px"><table><thead><tr><th>Concepto</th><th class="r">Personas</th><th class="r">Costo mensual</th><th class="r">% nómina</th></tr></thead><tbody>
      ${segs.map(k => `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:8px;background:${SEG[k][1]}"></i>${SEG[k][0]}</td><td class="r">${segN(k)}</td><td class="r">${mon(NOM[k])}</td><td class="r">${(NOM[k] / nomTot * 100).toFixed(1)}%</td></tr>`).join('')}
      <tr><td><b>Banca total</b></td><td class="r"><b>${banca}</b></td><td class="r"><b>${mon(bancaCost)}</b></td><td class="r"><b>50.9%</b> <span class="fine">meta ≤ 10%</span></td></tr></tbody></table></div></div>
    <div class="card"><h3>Alertas para actuar hoy ${nb}</h3>
      ${[[sinPers, 'bad', 'proyectos en curso sin personal', 'AMS Manufactura, CITI, SHINE y Fanosa', 'clientes'], [vencidos.length, 'bad', 'proyectos vencidos que siguen abiertos', 'Marazzi y SHINE: cerrar o renovar', 'clientes'], [sinRol, 'warn', 'asignaciones sin rol definido', 'Sin rol no hay costo por rol', 'asig'], [18, 'warn', 'bajas sin fecha', 'La rotación no se puede calcular', 'colab'], [9, 'warn', 'equipos a nombre de una baja', `Valor conocido: ${mon(40693)}`, 'activos'], [habZero, 'warn', 'habilidades sin experto activo', `${habLow} con menos de 2 personas Avanzado o Experto`, 'matriz']].map(a => `<div class="alert" data-go="${a[4]}"><b class="${a[1]}">${a[0]}</b><div><div class="t">${a[2]}</div><div class="s">${a[3]}</div></div></div>`).join('')}</div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>Estatus de Colaboradores</h3><div class="donut-wrap">${donut(stParts, null, '', 220)}<div class="dl">${stParts.map(p => `<div><i style="background:${p.c}"></i>${p.n}<b>${p.v}</b></div>`).join('')}</div></div></div>
    <div class="card"><h3>Distribución por Departamento ${nb}</h3><div class="donut-wrap">${donut(depParts, null, '', 220)}<div class="dl">${depParts.map(p => `<div><i style="background:${p.c}"></i>${p.n}<b>${p.v}</b></div>`).join('')}</div></div></div>
    <div class="card"><h3>Situación de los ${ACT.length} activos ${nb}</h3><div class="donut-wrap">${donut(segs.map(k => ({ n: SEG[k][0], v: segN(k), c: SEG[k][1] })), banca, 'en banca', 220)}<div class="dl">${segs.map(k => `<div><i style="background:${SEG[k][1]}"></i>${SEG[k][0]}<b>${segN(k)}</b></div>`).join('')}</div></div></div>
  </div>
  ${ben('Qué gana OTC con este cambio', [['Ve la banca en un vistazo', '45 personas sin proyecto y cuánto cuestan, sin armar Excel.'], ['Decide antes de que venza', 'Alertas de asignaciones por vencer, proyectos sin personal y equipos sin recuperar.'], ['Mide contra una meta', 'Cada indicador trae su meta y semáforo para dar seguimiento mes a mes.']])}`;
};

/* ===================== INDICADORES (nuevo) ===================== */
V_.ind = () => {
  if (V === 'a') return `${banner('a', 'Hoy el ERP no calcula ningún indicador: no hay metas, fórmulas ni semáforos. Cada pantalla solo lista registros.')}
  <div class="grid g3">${[['Utilización de la plantilla', 'Hay que contar a mano cuántos de los 75 activos tienen asignación.'], ['Costo de la banca', 'La nómina no se cruza con las asignaciones; se arma en Excel.'], ['Calidad de los datos', '61 contratos pendientes, 29 sin rol y 21 fechas de 1990: nadie lo mide.']].map(x => `<div class="card"><h3>${x[0]}</h3><p style="color:var(--ink2)">${x[1]}</p></div>`).join('')}</div>
  ${pain([['Sin metas', 'No se sabe qué cifra es buena o mala.'], ['Sin semáforo', 'Todo se ve igual de urgente.'], ['Sin fórmula documentada', 'Dos personas calculan distinto la misma cifra.']])}`;
  const MAPGO = { resumen: 'dash', asignaciones: 'asig', colaboradores: 'colab', proyectos: 'clientes', activos: 'activos', habilidades: 'matriz' };
  const cnt = s => IND.filter(i => i.st === s).length;
  return `${banner('d', '', '16 indicadores calculados con los datos reales del ERP, en 4 áreas. Cada uno trae fórmula, meta y semáforo.')}
  <div class="pills">${[['all', 'Todos', IND.length], ['bad', 'Fuera de meta', cnt('bad')], ['warn', 'En riesgo', cnt('warn')], ['ok', 'Cerca de la meta', cnt('ok')]].map(x => `<button data-if="${x[0]}" class="${S.IF === x[0] ? 'on' : ''}">${x[1]} ${x[2]}</button>`).join('')}</div>
  ${[1, 2, 3, 4].map(g => { const L = IND.filter(i => i.g === g && (S.IF === 'all' || i.st === S.IF)); return L.length ? `<div class="sech"><b>${g}</b><h3>${GROUPS[g]}</h3><i></i></div>
  <div class="grid g4">${L.map(i => `<div class="card ind ${i.st}"><div class="row"><h4>${i.t}</h4>${chip(i.st === 'bad' ? 'bad' : i.st === 'warn' ? 'warn' : 'ok', STL[i.st])}</div>
  <div class="row" style="align-items:flex-end"><div class="v">${i.v}</div><div class="mt">${i.mt}</div></div>
  ${i.p != null ? meter(i.p, i.meta, i.st) : '<div style="border-top:1px dashed var(--line)"></div>'}
  <div class="fm"><b>FÓRMULA</b><br>${i.f}</div><div class="nt">${i.n}</div><a data-go="${MAPGO[i.go] || 'dash'}">Ver en el módulo →</a></div>`).join('')}</div>` : ''; }).join('')}
  ${ben('Para qué sirven', [['Un número, una meta', 'Cada indicador dice si va bien o mal sin interpretarlo.'], ['Misma fórmula para todos', 'La cifra no cambia según quién la calcule.'], ['Seguimiento mensual', 'Se compara cada corte contra la meta y se ve la tendencia.']])}`;
};

/* ===================== COLABORADORES ===================== */
const sitChip = c => !c.act ? chip('gray', 'Fuera de plantilla') : c.s === 'P' ? chip('blue', 'En proyecto') : c.s === 'BC' ? chip('bad', 'Banca consultoría') : c.s === 'BN' ? chip('or', 'Banca no consultiva') : chip('gray', 'Banca sin puesto');
V_.colab = () => {
  const tabs = `<div class="tabs"><button data-tab="colTab:list" class="${S.colTab === 'list' ? 'on' : ''}"><i class="fa-solid fa-users"></i> Listado de Colaboradores</button><button data-tab="colTab:cost" class="${S.colTab === 'cost' ? 'on' : ''}"><i class="fa-solid fa-sack-dollar"></i> Consulta de Costos y Salarios</button></div>`;
  if (S.colTab === 'cost') {
    const rows = ['P', 'BC', 'BN', 'BS'];
    return `${tabs}<div class="panel"><div class="grid g4" style="margin:4px 0 14px">${[['Nómina activa mensual', mon(nomTot), '75 colaboradores activos'], ['En proyectos', mon(NOM.P), '30 personas · 49.1%'], ['Banca', mon(bancaCost), '45 personas · 50.9%'], ['Costo por hora promedio', '$349.9', 'Mediana $329.1 · 70 con sueldo']].map(x => `<div class="card kpi plain" style="box-shadow:none;border:1px solid var(--line)"><div class="l">${x[0]}</div><div class="v" style="font-size:1.5rem">${x[1]}</div><div class="m">${x[2]}</div></div>`).join('')}</div>
    ${tbl('<th>Situación</th><th class="r">Personas</th><th class="r">Costo mensual</th><th class="r">% de la nómina</th>', rows.map(k => `<tr><td>${sitChip({ act: true, s: k })}</td><td class="r">${segN(k)}</td><td class="r">${mon(NOM[k])}</td><td class="r">${(NOM[k] / nomTot * 100).toFixed(1)}%</td></tr>`).join(''))}
    <p class="foot-n">Se muestran totales por situación. Los sueldos individuales no se publican en esta demo.</p></div>`;
  }
  const q = S.colQ.trim().toLowerCase();
  const list = D.C.filter(c => (S.colE === 'all' || (S.colE === 'act' ? c.act : !c.act)) && (!q || (c.id + ' ' + c.n + ' ' + c.pu).toLowerCase().includes(q)) && (V === 'a' || S.colSit === 'all' || c.s === S.colSit || (S.colSit === 'banca' && c.act && c.s !== 'P')));
  const d = V === 'd';
  const head = `<th>ID</th><th>Nombre</th><th>Rol / Depto</th><th>Contacto</th><th>Estatus</th>${d ? `<th class="nu">Situación ${nb}</th><th class="nu">Expediente ${nb}</th><th class="nu">Equipos ${nb}</th>` : ''}<th>Acciones</th>`;
  const rows = list.map(c => `<tr><td>${c.id}</td><td><b>${esc(c.n)}</b></td>
    <td>${c.pu ? `<b style="font-size:.78rem">${esc(c.pu)}</b>` : `<b style="font-size:.78rem">${V === 'a' ? 'PENDIENTE' : ''}</b>${V === 'd' && !c.pu ? chip('bad', 'Puesto requerido') : ''}`}<span class="sm">${esc(c.dep || 'N/A')}</span></td>
    <td class="contact"><i class="fa-regular fa-envelope"></i> colaborador@otconsulting.com.mx<br><i class="fa-solid fa-phone"></i> 999999999</td>
    <td>${c.act ? chip('ok', 'Activo') : chip('bad', 'Baja')}${d && !c.act && !c.bf ? '<span class="sm" style="color:var(--bad)">Sin fecha de baja</span>' : ''}</td>
    ${d ? `<td>${sitChip(c)}</td><td><div class="mini">${meter(c.d / 7 * 100, null, c.d === 7 ? 'ok' : c.d >= 4 ? 'warn' : 'bad', 6)}<span>${c.d}/7</span></div></td><td>${c.eq || '<span class="muted">0</span>'}</td>` : ''}${act}</tr>`).join('');
  return `${V === 'a' ? banner('a', 'Así se ve hoy el listado: sin situación, sin avance de expediente y sin equipos a cargo.') : banner('d', '', 'El listado ahora muestra si cada persona está en proyecto o en banca, su expediente de 7 documentos y sus equipos.')}
  ${tabs}<div class="panel">${toolbar('col', 'Buscar ID, Nombre, Correo...', selOpts('colE', [['all', 'Todos'], ['act', 'Activos'], ['baja', 'Bajas']], S.colE) + (d ? selOpts('colSit', [['all', 'Toda la situación'], ['P', 'En proyecto'], ['banca', 'Toda la banca'], ['BC', 'Banca consultoría'], ['BS', 'Banca sin puesto']], S.colSit) : ''), B('slate', 'download', 'Plantilla') + B('blue', 'upload', 'Importar Masivo') + B('green', 'file-excel', 'Exportar') + B('red', 'plus', 'Nuevo Colaborador'))}
  ${tbl(head, rows, 'Nadie coincide con la búsqueda.')}</div>
  ${V === 'a' ? pain([['29 de 75 activos sin puesto', 'Sin puesto no hay costo por puesto ni clasificación de la banca.'], ['18 de 32 bajas sin fecha', 'No se puede calcular la rotación ni su motivo.'], ['Expediente sin avance visible', 'No se ve quién tiene los 7 documentos básicos completos.']]) : ben('Qué gana OTC con este cambio', [['Rotación medible', 'Fecha y motivo de baja obligatorios.'], ['Expediente a la vista', '41 de 75 completos hoy; el avance se ve por persona.'], ['Equipos que se recuperan', 'La baja no se cierra sin registrar la devolución.']])}`;
};

/* ===================== MATRIZ DE HABILIDADES ===================== */
V_.matriz = () => {
  const d = V === 'd', q = S.mxQ.trim().toLowerCase();
  const list = D.C.filter(c => c.hab > 0 && (S.mxE === 'all' || (S.mxE === 'act' ? c.act : !c.act)) && (!q || (c.id + ' ' + c.n).toLowerCase().includes(q)));
  const head = `<th>ID</th><th>Colaborador</th><th>Rol / Depto</th><th>Habilidades asignadas</th><th>Estatus</th>${d ? `<th class="nu">Matriz ${nb}</th>` : ''}<th>Acciones</th>`;
  const rows = list.map(c => `<tr><td>${c.id}</td><td><b>${esc(c.n)}</b></td><td style="font-size:.78rem;color:var(--ink2)">${esc(c.pu || 'PENDIENTE')}<span class="sm">${esc(c.dep || '')}</span></td><td class="blue-t">${c.hab} asignadas</td><td>${c.act ? chip('ok', 'Activo') : chip('bad', 'Baja')}</td>${d ? `<td>${c.hp ? chip('ok', 'Confiable') : chip('gray', 'Pocas evaluadas')}</td>` : ''}${act}</tr>`).join('');
  const cov = D.H.slice().sort((a, b) => a.a - b.a || a.d.localeCompare(b.d)).filter(h => h.a < 2);
  const shortT = t => t.replace('Oracle eBS', 'eBS').replace('Oracle Fusion Cloud', 'Cloud').replace('Plataformas Tecnológicas', 'Plataf.');
  const top = d ? `<div class="card"><h3>Habilidades en riesgo: ${cov.length} ${nb}</h3><p class="fine" style="margin-bottom:10px">Una habilidad es segura cuando al menos 2 personas activas la dominan (nivel Avanzado o Experto). Estas no lo cumplen: si alguien se va, se pierde.</p>
      <div class="risk-g"><div><h4 class="risk-t bad">Nadie la domina (${cov.filter(h => h.a === 0).length})</h4><div class="tags">${cov.filter(h => h.a === 0).map(h => `<span class="t-bad" ${tp(`<b>${esc(h.d)}</b><br>${h.ev} personas evaluadas`)}>${esc(shortT(h.tec))} ${esc(h.d)}</span>`).join('')}</div></div>
      <div><h4 class="risk-t warn">Solo una persona (${cov.filter(h => h.a === 1).length})</h4><div class="tags">${cov.filter(h => h.a === 1).map(h => `<span class="t-warn" ${tp(`<b>${esc(h.d)}</b><br>${h.ev} personas evaluadas`)}>${esc(shortT(h.tec))} ${esc(h.d)}</span>`).join('')}</div></div></div>
      <p class="fine" style="margin-top:12px">Para ver quién sí sabe, busca a la persona en la tabla de abajo. Para cubrir un hueco, usa el <a class="lnk" data-go="staff">Asistente de staffing</a>.</p></div>` : '';
  return `${banner(V, 'Así se ve hoy la matriz: una lista con el conteo de habilidades. Una celda vacía puede significar "no sabe" o "no evaluado".', 'Cobertura por habilidad con personal activo, mapa de calor y confiabilidad de la matriz de cada persona.')}
  ${d ? `<div class="grid g4">${kpi('Cobertura de habilidades', '84.5%', '60 de 71 con ≥ 2 personas Avanzado o Experto', 'warn')}${kpi('Bajo el mínimo', habLow, 'Menos de 2 personas activas en nivel alto', 'bad')}${kpi('Sin ningún experto', habZero, 'OPM, Taleo, OBI, FUSE y 2 blandas', 'bad')}${kpi('Matriz confiable', 24, 'En banca con ≥ 4 habilidades evaluadas', 'plain')}</div>` : ''}
  ${top}
  <div class="panel">${toolbar('mx', 'Buscar Colaborador...', selOpts('mxE', [['all', 'Estatus Colab: Todos'], ['act', 'Activos'], ['baja', 'Bajas']], S.mxE) + selOpts('mxF', [['all', 'Filtro: Todas las Habilidades']], 'all') + selOpts('mxN', [['all', 'Nivel: Todos'], ['3', 'Avanzado'], ['4', 'Experto']], 'all'), B('green', 'file-excel', 'Exportar MH a Excel') + B('red', 'plus', 'Asignar Habilidades'))}
  ${tbl(head, rows)}</div>
  ${V === 'a' ? pain([['2,305 celdas sin nivel', 'No se distingue "no sabe" de "no evaluado".'], ['Sin fecha de evaluación', 'No se sabe si el nivel sigue vigente.'], ['Cobertura mezclada con bajas', 'Los expertos que ya se fueron siguen contando.']]) : ben('Qué gana OTC con este cambio', [['Huecos de talento visibles', '6 habilidades sin experto activo y 5 con uno solo.'], ['Matriz confiable', 'Distingue "no sabe" de "no evaluado" y avisa cuando caducó.'], ['Base para staffing', 'Alimenta la sugerencia de candidatos de la banca por proyecto.']])}`;
};

/* ===================== ASIGNACIONES ===================== */
V_.asig = () => {
  const d = V === 'd', q = S.asgQ.trim().toLowerCase(), A = D.A;
  const cls = [...new Set(A.map(a => a.cl))];
  const list = A.filter(a => (S.asgT === 'all' || a.tipo === S.asgT) && (S.asgC === 'all' || a.cl === S.asgC) && (!q || (a.n + ' ' + a.id + ' ' + a.pr).toLowerCase().includes(q)) && (!d || S.asgF === 'all' || (S.asgF === 'rol' ? !a.rol : S.asgF === 'f90' ? a.fd : a.ev === 'VENCIDA')));
  const head = `<th>Colaborador</th><th>Cliente / Proyecto</th><th>Rol asignado</th><th>Fechas</th><th>Estatus</th>${d ? `<th class="nu">Vigencia ${nb}</th><th class="nu">Dedicación ${nb}</th>` : ''}<th>Acciones</th>`;
  const vig = a => a.ev === 'VENCIDA' ? chip('bad', `Vencida hace ${-a.dd} d`) : a.dd != null ? (a.dd <= 90 ? chip('warn', a.dd + ' d') : chip('ok', a.dd + ' d para el fin')) : chip('gray', 'Sin fecha fin');
  const rows = list.map(a => `<tr><td><b>${esc(a.n)}</b><span class="id">${a.id}</span></td><td><b style="font-size:.85rem">${esc(a.pr)}</b><span class="sm"><i class="fa-regular fa-building"></i> ${esc(a.cl)}</span></td>
   <td>${a.rol ? `<span class="blue-t" style="font-size:.8rem">${esc(a.rol)}</span>` : (d ? `${chip('bad', 'Rol por definir')}${a.sug ? `<span class="sm">Sugerido: ${esc(a.sug.toLowerCase())}</span>` : ''}` : '<span class="blue-t" style="font-size:.8rem">PENDIENTE</span>')}</td>
   <td style="font-size:.74rem">Ini: <b ${a.ini === '1990-01-01' ? `style="${d ? 'color:var(--bad)' : ''}"` : ''}>${a.ini}</b><br>Fin: <b>${a.fin}</b></td><td>${chip('blue', a.est)}<span class="sm">${a.tipo}</span></td>
   ${d ? `<td>${vig(a)}</td><td><div class="mini">${meter(a.pct * 100, null, 'ok', 6)}<b>${Math.round(a.pct * 100)}%</b></div></td>` : ''}${act}</tr>`).join('');
  return `${banner(V, 'Así se capturan hoy las asignaciones: el rol y las fechas quedan con valores de relleno.', 'Cada asignación exige rol, fechas reales y % de dedicación. Los días para el fin se calculan solos.')}
  ${d ? `<div class="grid g4">${kpi('Asignaciones', A.length, `${conAsg} personas distintas`, 'plain')}${kpi('Con rol PENDIENTE', `${sinRol} de ${A.length}`, 'Meta 0', 'bad')}${kpi('Inicio 01/01/1990', `${f1990} de ${A.length}`, 'Fecha de relleno', 'bad')}${kpi('Ya vencidas', A.filter(a => a.ev === 'VENCIDA').length, 'Las 3 de Marazzi (fin 23-sep-2026)', 'warn')}</div>` : ''}
  <div class="panel">${toolbar('asg', 'Buscar Colaborador...', selOpts('asgE', [['all', 'Estatus: Todos'], ['curso', 'En Curso']], S.asgE) + selOpts('asgT', [['all', 'Tipo: Todos'], ['Proyecto', 'Proyecto'], ['Asignación', 'Asignación']], S.asgT) + selOpts('asgC', [['all', 'Todos los Clientes'], ...cls.map(c => [c, c])], S.asgC) + (d ? selOpts('asgF', [['all', 'Toda la calidad'], ['rol', 'Sin rol'], ['f90', 'Inicio 1990'], ['venc', 'Vencidas']], S.asgF) : ''), B('green', 'file-excel', 'Exportar Asignaciones') + B('red', 'plus', 'Nueva Asignación'))}
  ${tbl(head, rows)}${d ? '<p class="foot-n">Dedicación repartida en partes iguales entre las asignaciones de cada persona hasta capturar el % real.</p>' : ''}</div>
  ${V === 'a' ? pain([['29 de 31 con rol PENDIENTE', 'No se puede costear por rol ni buscar perfiles.'], ['21 de 31 inician el 01/01/1990', 'Fecha de relleno: las duraciones son falsas.'], ['Sin dedicación ni facturable', 'No se sabe cuánto de su tiempo ni si el trabajo se cobra.']]) : ben('Qué gana OTC con este cambio', [['Costeo real por proyecto', 'Con dedicación y rol se calcula el costo sin suposiciones.'], ['Sin fechas falsas', 'La captura bloquea el 01/01/1990.'], ['Anticipa la banca', 'Los días para el fin muestran quién queda libre en 30, 60 y 90 días.']])}`;
};

/* ===================== CONFIGURACIÓN ===================== */
V_.hab = () => {
  const d = V === 'd', q = S.hQ.trim().toLowerCase();
  const list = D.H.filter(h => (S.hT === 'all' || h.tipo === S.hT) && (!q || (h.cod + ' ' + h.d + ' ' + h.tec).toLowerCase().includes(q)));
  const rows = list.map(h => `<tr><td class="code">${h.cod}</td><td><b>${esc(h.d)}</b></td><td style="color:var(--ink2);font-size:.82rem">${h.tipo}</td><td style="color:var(--ink2);font-size:.82rem">${esc(h.tec)}</td><td>${chip('ok', 'Activo')}</td>
   ${d ? `<td><div class="mini">${meter(Math.min(h.a, 2) * 50, 100, h.a === 0 ? 'bad' : h.a < 2 ? 'warn' : 'ok', 6)}<b>${h.a}</b></div></td>` : ''}${act}</tr>`).join('');
  return `${banner(V, 'Así se ve hoy el catálogo de habilidades.', 'El catálogo muestra cuántas personas activas dominan cada habilidad (Avanzado o Experto).')}
  <div class="panel">${toolbar('h', 'Buscar Código o Habilidad...', selOpts('hT', [['all', 'Todos'], ['HARD', 'HARD'], ['SOFT', 'SOFT']], S.hT), B('green', 'file-excel', 'Exportar Catálogo') + B('red', 'plus', 'Nueva Habilidad'))}
  ${tbl(`<th>Código</th><th>Descripción</th><th>Tipo</th><th>Tecnología</th><th>Estatus</th>${d ? `<th class="nu">Avanzados+ activos ${nb}</th>` : ''}<th>Acciones</th>`, rows)}</div>`;
};
V_.roles = () => {
  const d = V === 'd', q = S.rQ.trim().toLowerCase();
  const rStat = n => { const L = ACT.filter(c => c.pu === n); if (!L.length) return null; const cost = L.reduce((a, c) => a + (window.OTC2.P[c.id] || {}).cost, 0) / L.length; return { n: L.length, p: L.filter(c => c.s === 'P').length, h: cost / 160 }; };
  const list = D.R.filter(r => (S.rT === 'all' || r.niv === S.rT) && (!q || (r.cod + ' ' + r.n).toLowerCase().includes(q)));
  const niv = [...new Set(D.R.map(r => r.niv))];
  const rows = list.map(r => `<tr><td class="code">${r.cod}</td><td><b style="font-size:.85rem">${esc(r.n)}</b></td><td style="color:var(--ink2)">${esc(r.niv)}</td><td>${esc(r.dep)}</td><td style="font-size:.72rem;color:var(--ink3)">${esc(r.n)}</td><td>${chip('ok', 'Activo')}</td>${d ? (() => { const x = rStat(r.n); return x ? `<td><b>${mon(x.h)}</b><span class="sm">por hora</span></td><td>${meter(x.p / x.n * 100, null, x.p / x.n >= .7 ? 'ok' : x.p / x.n >= .4 ? 'warn' : 'bad', 6)}<span class="sm">${x.p} de ${x.n} en proyecto</span></td>` : '<td colspan="2"><span class="muted">Nadie ocupa este rol</span></td>'; })() : ''}${act}</tr>`).join('');
  return `${banner(V, 'Así se ve hoy el catálogo de roles.', 'Cada rol muestra cuánto cuesta una hora de quien lo ocupa y qué parte de esas personas está en proyecto, para ver qué roles se están desperdiciando en banca.')}
  <div class="panel">${toolbar('r', 'Buscar Código o Nombre...', selOpts('rT', [['all', 'Todos'], ...niv.map(n => [n, n])], S.rT), B('green', 'file-excel', 'Exportar Catálogo') + B('red', 'plus', 'Nuevo Rol'))}
  ${tbl(`<th>Código</th><th>Nombre del rol</th><th>Nivel</th><th>Departamento</th><th>Descripción</th><th>Estatus</th>${d ? `<th class="nu">Costo por hora ${nb}</th><th class="nu">Uso del rol ${nb}</th>` : ''}<th>Acciones</th>`, rows)}</div>`;
};
V_.deptos = () => {
  const d = V === 'd', q = S.dQ.trim().toLowerCase();
  const list = D.DP.filter(x => !q || (x.cod + ' ' + x.n).toLowerCase().includes(q));
  const rows = list.map(x => `<tr><td class="code">${x.cod}</td><td><b>${esc(x.n)}</b><span class="sm" style="max-width:640px;font-size:.74rem">${esc(x.obj)}</span></td><td style="color:var(--ink2)">N/A</td><td style="color:var(--ink2)">${d ? '<span class="chip c-bad">Responsable requerido</span>' : 'Sin Asignar'}</td><td>${chip('ok', 'Activo')}</td>${d ? `<td><b>${ACT.filter(c => c.dep === x.n).length}</b></td>` : ''}${act}</tr>`).join('');
  return `${banner(V, 'Así se ve hoy el catálogo de departamentos: responsable y centro de costos sin capturar.', 'Cada departamento muestra su plantilla activa y exige un responsable.')}
  <div class="panel">${toolbar('d', 'Buscar Código o Nombre...', selOpts('dT', [['all', 'Todos']], 'all'), B('green', 'file-excel', 'Exportar Catálogo') + B('red', 'plus', 'Nuevo Depto'))}
  ${tbl(`<th>Código</th><th>Departamento</th><th>Centro costos</th><th>Responsable</th><th>Estatus</th>${d ? `<th class="nu">Personas activas ${nb}</th>` : ''}<th>Acciones</th>`, rows)}</div>`;
};
V_.clientes = () => {
  const d = V === 'd', q = S.clQ.trim().toLowerCase();
  const list = D.CL.filter(c => !q || (c.cod + ' ' + c.n).toLowerCase().includes(q));
  const projOf = c => D.P.filter(p => p.cl.toUpperCase().startsWith(c.n.toUpperCase().slice(0, 6)));
  const cov = p => p.v ? chip('bad', 'Vencido: cerrar o renovar') : p.est === 'EN CURSO' ? (p.sp ? chip('bad', 'Sin personal') : chip('ok', p.n + ' personas')) : chip('gray', 'Por iniciar');
  const rows = list.map(c => { const ps = projOf(c), open = S.clOpen === c.cod; return `<tr><td class="code">${c.cod}</td><td><b>${esc(c.n)}</b></td><td style="color:var(--ink2)">${esc(c.ind)}</td><td><a class="blue-t" style="cursor:pointer;font-size:.8rem" data-open="${c.cod}">${ps.length} Proyecto(s) <i class="fa-solid fa-chevron-${open ? 'up' : 'down'}" style="font-size:.6rem"></i></a></td>
    ${d ? `<td>${ps.some(p => p.v) ? chip('bad', 'Con vencidos') : ps.some(p => p.est === 'EN CURSO' && p.sp) ? chip('warn', 'Con proyectos sin personal') : ps.some(p => p.est === 'EN CURSO') ? chip('ok', 'Cubierto') : chip('gray', 'Por iniciar')}</td>` : ''}<td>${chip('ok', 'Activo')}</td>${act}</tr>
    ${open ? `<tr><td colspan="9" style="padding:0 14px"><div class="proj">${ps.map(p => `<div class="it"><b>${esc(p.pr)}</b><span>${p.est === 'EN CURSO' ? 'En curso' : 'Por iniciar'}</span><span>${p.pm ? esc(p.pm) : (d ? '<span class="chip c-bad">PM requerido</span>' : '<span class="muted">PM vacío</span>')}</span><span>${p.fin ? 'Fin ' + p.fin : '<span class="muted">sin fechas</span>'}</span>${d ? `<span>${cov(p)}</span>` : '<span></span>'}</div>`).join('')}</div></td></tr>` : ''}`; }).join('');
  const P = D.P;
  return `${banner(V, 'Así se ve hoy el catálogo de clientes. Al abrir los proyectos solo se ven estatus, PM y fechas.', 'Cada cliente muestra la cobertura de sus proyectos; los vencidos y los que no tienen personal se marcan.')}
  ${d ? `<div class="grid g4">${kpi('Cobertura de proyectos', `${enCurso.length - sinPers} de ${enCurso.length}`, 'En curso con personal · Meta 100%', 'bad')}${kpi('Proyectos sin PM', `${sinPM} de ${P.length}`, 'Meta 0', 'bad')}${kpi('Vencidos y abiertos', vencidos.length, 'Marazzi −55 días · SHINE −18 días', 'bad')}${kpi('Costo mensual en proyectos', mon(NOM.P), '66% cae en "Asignación indefinida"', 'warn')}</div>` : ''}
  <div class="panel">${toolbar('cl', 'Buscar Código o Nombre...', selOpts('clT', [['all', 'Todos']], 'all'), B('green', 'file-excel', 'Exportar Catálogo') + B('red', 'plus', 'Nuevo Cliente'))}
  ${tbl(`<th>Código</th><th>Cliente</th><th>Industria</th><th>Proyectos</th>${d ? `<th class="nu">Cobertura ${nb}</th>` : ''}<th>Estatus</th><th>Acciones</th>`, rows)}</div>
  ${V === 'a' ? pain([['6 de 12 proyectos sin PM', 'Nadie responde por el proyecto.'], ['Sin perfil requerido', 'No se puede cruzar la vacante con quien está en banca.'], ['Sin tarifa de venta', 'Se conoce el costo, pero no el margen del proyecto.']]) : `<div class="card"><h3>Sugerencia de staffing · Fanosa: Soporte DBA ${chip('bad', 'Sin personal')} ${nb}</h3><p class="fine">Banca activa con DBA en nivel Avanzado o Experto, según la matriz de habilidades.</p>${tbl('<th>Candidato</th><th>Nivel DBA</th><th>Puesto</th><th>Disponibilidad</th>', CAND.map(c => `<tr><td><b>${c[0]}</b></td><td>${chip(c[1] === 'Experto' ? 'ok' : 'blue', c[1])}</td><td>${c[2]}</td><td>${chip('ok', 'Banca · 100%')}</td></tr>`).join(''))}</div>`}`;
};
V_.activos = () => {
  const d = V === 'd', q = S.acQ.trim().toLowerCase();
  const tabs = `<div class="tabs"><button data-tab="acTab:list" class="${S.acTab === 'list' ? 'on' : ''}"><i class="fa-solid fa-laptop"></i> Listado de Activos</button><button data-tab="acTab:inv" class="${S.acTab === 'inv' ? 'on' : ''}"><i class="fa-solid fa-chart-line"></i> Inversión de Activos</button></div>`;
  const marcas = [...new Set(D.E.map(e => e.marca).filter(Boolean))];
  const list = D.E.filter(e => (S.acM === 'all' || e.marca === S.acM) && (S.acAs === 'all' || (S.acAs === 'si' ? e.resp : !e.resp)) && (!q || (e.cod + ' ' + e.marca + ' ' + e.modelo + ' ' + e.resp).toLowerCase().includes(q)));
  const sitC = e => e.rec ? chip('bad', 'Por recuperar') : e.sit === 'EN USO' ? chip('ok', 'En uso') : e.sit === 'DISPONIBLE' ? chip('blue', 'Disponible') : chip('gray', 'Devuelto / cerrado');
  if (S.acTab === 'inv') {
    const tot = D.E.reduce((s, e) => s + e.costo, 0);
    const rows = list.map(e => `<tr><td class="code" style="font-weight:400">${e.cod}</td><td><b>${e.desc}</b></td><td>${chip('ok', 'Activo')}</td><td>${e.tipo}</td><td style="color:var(--ink2)">${e.marca}</td><td style="color:var(--ink2)">${esc(e.modelo)}</td><td class="r" style="color:#15803d;font-weight:700">${d && e.cd ? '<span class="chip c-warn">Capturar factura</span>' : monD(e.costo)}</td></tr>`).join('');
    return `${banner(V, 'Así se ve hoy la inversión: el costo vacío se guarda como $0.00.', 'El costo faltante se marca como "Capturar factura" en lugar de sumar $0.')}${tabs}<div class="panel">
    <div class="bar-t"><input class="in" data-q="ac" placeholder="Buscar descripción..." value="${esc(S.acQ)}">${selOpts('acM', [['all', 'Todas las Marcas'], ...marcas.map(m => [m, m])], S.acM)}</div>
    <div style="background:var(--surface2);border:1px solid var(--line);border-radius:8px;padding:14px 16px;display:flex;gap:28px;align-items:center;margin-bottom:12px"><div><div class="fine">Suma Costo Total ($)</div><b style="font-size:1.5rem;color:#15803d">${monD(tot)}</b></div><div><div class="fine">Cantidad de Unidades</div><b style="font-size:1.5rem;color:#2563eb">${D.E.length}</b></div>${d ? `<div><div class="fine">Sin costo registrado</div><b style="font-size:1.5rem;color:var(--bad)">70 de 123</b></div>` : ''}<span style="flex:1"></span>${B('green', 'file-excel', 'Exportar Inversión Activos a Excel')}</div>
    ${tbl('<th>Código del activo</th><th>Descripción del producto</th><th>Estatus</th><th>Tipo</th><th>Marca</th><th>Modelo</th><th class="r">Costo ($)</th>', rows)}</div>`;
  }
  const rows = list.map(e => `<tr><td class="code">${e.cod}</td><td><b>${e.desc}</b></td><td style="font-size:.82rem;color:var(--ink2)">${e.tipo}<br><b style="color:var(--ink)">${esc(e.marca + ' ' + e.modelo)}</b></td><td style="color:var(--ink3)">S/G</td>
    <td>${e.resp ? `<span class="blue-t" style="font-size:.8rem"><i class="fa-solid fa-user"></i> ${esc(e.resp)}</span>${d && e.rec ? ' ' + chip('bad', 'Baja') : ''}` : '<span class="muted" style="font-size:.8rem">En Bodega / Sin Asignar</span>'}</td><td>${chip('ok', 'Activo')}</td>${d ? `<td>${sitC(e)}</td>` : ''}${act}</tr>`).join('');
  return `${banner(V, 'Así se ve hoy el inventario: el responsable es texto y todo equipo figura como Activo.', 'Cada equipo muestra su situación real (en uso, disponible, por recuperar) y el responsable queda ligado por ID.')}
  ${d ? `<div class="grid g4">${kpi('Equipos de cómputo', D.E.length, 'Laptops y monitores', 'plain')}${kpi('Por recuperar', 9, 'A nombre de bajas · $40,693 conocido', 'bad')}${kpi('Sin costo registrado', '70 de 123', 'Hoy se guarda como $0', 'bad')}${kpi('Sin responsable', 32, 'Disponibles o por localizar', 'warn')}</div>` : ''}
  ${tabs}<div class="panel">${toolbar('ac', 'Buscar Código o Desc...', selOpts('acAs', [['all', 'Estatus: Todos'], ['si', 'Asignado Actualmente'], ['no', 'No Asignados']], S.acAs) + selOpts('acM', [['all', 'Marca: Todas'], ...marcas.map(m => [m, m])], S.acM), B('green', 'file-excel', 'Exportar Catálogo') + B('red', 'plus', 'Nuevo Activo'))}
  ${tbl(`<th>Código</th><th>Activo / Serie</th><th>Tipo / Marca</th><th>Garantía</th><th>Asignado a</th><th>Estatus</th>${d ? `<th class="nu">Situación ${nb}</th>` : ''}<th>Acciones</th>`, rows)}</div>
  ${V === 'a' ? pain([['70 de 123 equipos con costo $0', 'La inversión queda subestimada.'], ['9 equipos a nombre de bajas', 'No se distingue un equipo en uso de uno que debió regresar.'], ['32 equipos sin responsable', 'No se sabe si están disponibles o perdidos.']]) : ben('Qué gana OTC con este cambio', [['Equipos que no se pierden', 'Cada baja dispara la devolución.'], ['Inversión real', 'El costo faltante es dato por capturar, no $0.'], ['Un responsable por equipo', 'Se liga por ID, no por nombre escrito.']])}`;
};

/* ---------------- router / eventos ---------------- */
function nav() {
  $('#nav').innerHTML = MODS.map(m => m.sec ? `<div class="sec">${m.sec}</div>` : `<a data-m="${m.k}" class="${m.sub ? 'sub ' : ''}${m.k === M ? 'on' : ''}" role="link" tabindex="0"><i class="fa-solid fa-${m.ic}"></i>${m.n}${m.nw ? '<span class="new">NUEVO</span>' : ''}</a>`).join('');
}

/* ===================== EXPLICACIONES SENCILLAS Y "QUÉ CAMBIÓ" ===================== */
const EXPL = {
  dash: { h: ['Resumen de personas con dos gráficas.', 'Aquí ves el panorama: cuántas personas hay, cuántas trabajan en proyectos y cuánto cuesta la banca. Rojo = lejos de la meta, amarillo = en riesgo, verde = cerca. “Banca” son las personas activas que no tienen proyecto.'],
    c: ['Resumen', 'Dos gráficas de conteo: 107 colaboradores y 75 activos. No dice cuántos trabajan en proyectos.', 'Muestra que solo 30 de 75 activos (40%) están en un proyecto y que las 45 personas en banca cuestan $1,994,154 al mes, el 50.9% de la nómina.', 'Mayor cambio: pasa de contar personas a mostrar cuánto cuesta tenerlas sin proyecto.', 'Podría sumar: tendencia mes contra mes.'] },
  ind: { h: ['', 'Cada tarjeta responde una pregunta con un número. El color dice qué tan lejos estás de la meta: rojo = fuera de meta, amarillo = en riesgo, verde = cerca. En la barra, la raya negra es la meta y el color lleno es dónde estás hoy.'],
    c: ['Indicadores', 'No existía. Para saber la utilización había que contar asignaciones a mano y nadie sabía qué cifra era buena.', '16 indicadores con meta, fórmula y semáforo: 12 fuera de meta, 3 en riesgo y 1 cerca. La utilización dice 40% contra una meta de 85%.', 'Mayor cambio: cada número ahora dice si va bien o mal sin interpretarlo.', 'Podría sumar: guardar cada corte para ver la tendencia.'] },
  colab: { h: ['Lista de personas con puesto y departamento.', 'Una fila por persona. “Situación” dice si está en proyecto o en banca. “Expediente” cuenta cuántos de 7 documentos básicos tiene. Puedes filtrar por banca para ver quién está libre.'],
    c: ['Colaboradores', 'Lista de 107 nombres con puesto y departamento. No dice quién está libre ni si le falta papeleo.', 'Cada persona muestra su situación, su expediente (n de 7) y sus equipos. Ejemplo: una persona activa sin asignación aparece como “Banca consultoría”.', 'Mayor cambio: ahora se ve de un vistazo a las 45 personas sin proyecto.', 'Podría sumar: aviso automático cuando alguien lleva más de 30 días en banca.'] },
  matriz: { h: ['Tabla con el conteo de habilidades por persona.', 'Cada fila es una persona y cada columna una habilidad. El color es el nivel: Básico, Intermedio, Avanzado o Experto. Una celda vacía significa “no evaluado”, no necesariamente que no sepa.'],
    c: ['Matriz de habilidades', 'Una celda vacía podía significar “no sabe” o “nunca se evaluó”, y no había forma de ver quién cubre qué.', 'Mapa de calor con niveles y cobertura: 11 habilidades tienen menos de 2 personas avanzadas y 6 no tienen ningún experto.', 'Mayor cambio: se detecta qué conocimiento depende de una sola persona.', 'Podría sumar: recomendar capacitaciones para las habilidades sin experto.'] },
  asig: { h: ['Lista de asignaciones con valores de relleno.', 'Una asignación es una persona puesta en un proyecto con un rol y fechas. “PENDIENTE” significa que no tiene rol definido y 01/01/1990 es una fecha de relleno, no real.'],
    c: ['Asignaciones', '29 de 31 asignaciones tienen rol PENDIENTE y 21 inician el 01/01/1990: no se sabe cuánto dura nadie en un proyecto.', 'Cada asignación exige rol, fechas reales y % de dedicación, y los días para el fin se calculan solos. Ejemplo: Marazzi venció hace 55 días y se ve en rojo.', 'Mayor cambio: las asignaciones se vuelven datos confiables que alimentan el pronóstico.', 'Podría sumar: alerta 30, 60 y 90 días antes de que termine cada asignación.'] },
  clientes: { h: ['Catálogo de clientes con sus proyectos.', 'Cada cliente tiene proyectos. “Sin personal” es un proyecto en curso donde nadie está asignado y “Vencido” es uno cuya fecha de fin ya pasó.'],
    c: ['Clientes y proyectos', 'Al abrir un cliente solo se veían proyectos con estatus, PM y fechas.', 'Cada cliente muestra su cobertura. Ejemplo: Metalsa concentra 23 de 31 asignaciones (74%) y 4 proyectos en curso no tienen a nadie.', 'Mayor cambio: se ve la dependencia de un solo cliente y los proyectos vacíos.', 'Podría sumar: margen por cliente cuando se capture la tarifa de venta.'] },
  activos: { h: ['Inventario de equipos con costo vacío guardado como $0.', 'Equipos de cómputo de la empresa. “Por recuperar” es un equipo que sigue a nombre de alguien que ya se fue. “Capturar factura” significa que falta el costo.'],
    c: ['Activos', 'El costo vacío se guardaba como $0.00, el responsable era solo texto y todo equipo figuraba como “Activo”.', '70 de 123 equipos sin costo se marcan “Capturar factura” y 9 equipos a nombre de bajas se marcan “Por recuperar” ($40,693).', 'Mayor cambio: deja de esconderse lo que falta y se sabe qué equipo cobrar de regreso.', 'Podría sumar: vínculo con la baja de RH para devolver el equipo ese mismo día.'] },
  hab: { h: ['Catálogo de habilidades.', 'Lista de todas las habilidades. “Avanzados” cuenta personas activas en nivel Avanzado o Experto: con menos de 2 hay riesgo.'] },
  roles: { h: ['Catálogo de roles.', 'Los roles son los puestos disponibles. La cifra dice cuántas personas activas ocupan cada uno. PENDIENTE no es un puesto real.'] },
  deptos: { h: ['Catálogo de departamentos.', 'Cada departamento debe tener un responsable. La cifra es la plantilla activa.'] },
};
const CHG = {
  colab: [['Banca visible', 'no', '45 personas'], ['Expediente por persona', 'no', 'n de 7']],
  matriz: [['Habilidades sin experto', 'no se veía', '6'], ['Con menos de 2 avanzados', 'no se veía', '11']],
  asig: [['Asignaciones completas', 'sin medir', '6.5%'], ['Fechas de relleno', 'ocultas', '21']],
  activos: [['Equipos sin costo', 'guardados como $0', '70 marcados'], ['Por recuperar', 'no se veía', '9']],
};
function explain() {
  const v = $('#view'); v.querySelectorAll(':scope > .banner').forEach(b => b.remove());
  if (V === 'd' && M === 'dash' && window.OTCApp && window.OTCApp.deptGrid) v.insertAdjacentHTML('afterbegin', window.OTCApp.deptGrid());
  const c = CHG[M]; if (V !== 'd' || !c) return;
  v.insertAdjacentHTML('afterbegin', `<div class="chg2">${c.map(x => `<div class="cc"><span>${x[0]}</span><i>${x[1]}</i><em class="fa-solid fa-arrow-right"></em><b>${x[2]}</b></div>`).join('')}</div>`);
}
function render(keep) {
  if (!V_[M] || !MODS.find(x => x.k === M)) M = 'dash';
  const m = MODS.find(x => x.k === M);
  nav(); $('#ttl').textContent = m.t; document.title = m.t + ' · OTC HR Management';
  $('#bA').classList.toggle('on', V === 'a'); $('#bD').classList.toggle('on', V === 'd');
  const y = window.scrollY, ae = document.activeElement, ak = ae && ae.dataset && (ae.dataset.q || ae.dataset.f), pos = ae && ae.selectionStart;
  $('#view').innerHTML = V_[M]();
  explain();
  if (keep) { window.scrollTo(0, y); $('#view').querySelectorAll(':scope > *').forEach(e => e.style.animation = 'none'); if (ak) { const el = $(`[data-q="${ak}"],[data-f="${ak}"]`); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} } } } else window.scrollTo(0, 0);
  requestAnimationFrame(() => document.querySelectorAll('.rarc').forEach(c => c.style.strokeDashoffset = c.dataset.off));
  $('#side').classList.remove('open');
}
function setHash() { history.replaceState(null, '', '#/' + M + (V === 'a' ? '?v=a' : '')); }
function go(k) { M = k; setHash(); render(false); }
const h0 = location.hash.replace(/^#\/?/, '').split('?')[0]; if (h0 && V_[h0]) M = h0;
window.addEventListener('hashchange', () => { const k = location.hash.replace(/^#\/?/, '').split('?')[0]; if (k && V_[k] && k !== M) { M = k; render(false); } });

document.addEventListener('click', e => {
  const t = e.target;
  const nv = t.closest('[data-m]'); if (nv) return go(nv.dataset.m);
  const g = t.closest('[data-go]'); if (g) return go(g.dataset.go);
  const tb = t.closest('[data-tab]'); if (tb) { const [k, v] = tb.dataset.tab.split(':'); S[k] = v; return render(true); }
  const iff = t.closest('[data-if]'); if (iff) { S.IF = iff.dataset.if; return render(true); }
  const op = t.closest('[data-open]'); if (op) { S.clOpen = S.clOpen === op.dataset.open ? '' : op.dataset.open; return render(true); }
  const ts = t.closest('[data-toast]'); if (ts) return toast(ts.dataset.toast);
  if (t.closest('#bA')) { V = 'a'; setHash(); return render(true); }
  if (t.closest('#bD')) { V = 'd'; setHash(); return render(true); }
  if (t.closest('#menuBtn')) { $('#side').classList.toggle('open'); return; }
  if ($('#side').classList.contains('open') && !t.closest('#side')) $('#side').classList.remove('open');
  if (t.closest('.logout')) toast('Demo estático: no hay sesión que cerrar.');
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.m) go(e.target.dataset.m); });
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.q; if (k) { S[k + 'Q'] = e.target.value; render(true); } });
document.addEventListener('change', e => { const f = e.target.dataset && e.target.dataset.f; if (f) { S[f] = e.target.value; render(true); } });
let tt; function toast(m) { const el = $('#toast'); el.textContent = m; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 2200); }
const tip = $('#tip');
document.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.classList.remove('on'); return; } tip.innerHTML = t.dataset.tip; tip.classList.add('on'); tip.style.left = Math.min(e.clientX + 14, innerWidth - 280) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; });
window.OTCApp = { D, D2: window.OTC2, $, esc, mon, monD, pct, chip, nb, tp, ACT, BAJ, conAsg, banca, NOM, nomTot, bancaCost, enCurso, vencidos, IND, GROUPS, STL, COL, MXH, MX, LV, CAND, SEG, segN, ring, meter, donut, legend, kpi, ben, pain, banner, tbl, B, toast, S, V_, MODS, go, render, nav,
  getV: () => V, setV: v => { V = v; setHash(); render(true); }, getM: () => M,
  start: () => { const k = location.hash.replace(/^#\/?/, '').split('?')[0]; if (k && V_[k]) M = k; render(false); } };
})();
