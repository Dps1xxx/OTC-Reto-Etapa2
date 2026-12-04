/* Asistente del ERP, parte 4 (asistente 2.0): conocimiento y análisis nuevos, todo en el navegador, sin servidor ni llaves.
   1) Base de conocimiento (kb.js): conceptos de BI de la clase, términos del negocio, cómo usar la página, novedades.
      Buscador por palabras que tolera faltas de ortografía, entiende «diferencia entre X y Y» y sugiere temas cercanos.
   2) CRM por línea de negocio (IA y Comercios): tratos, montos, etapas, quién sabe y si hay gente.
   3) Más análisis del CRM: el trato más grande, tasa de cierre, próximos cierres, por etapa, por cliente.
   4) Un mejor último recurso en vez de «no entendí».
   Se engancha a OTCChat.EXT (pre = antes del enrutador, post = solo cuando nadie entendió). No da sueldos individuales ni datos personales. */
(function () {
'use strict';
const C = window.OTCChat, O = window.OTCApp, KB = window.OTC_KB;
if (!C || !O || !Array.isArray(KB)) return;
const { ans, ask, chip, table, esc, mon, norm, tokMatch } = C;
const D = O.D, ACT = O.ACT, T = O.tools;
const A = (intent, html, chips, ctx) => ans(html, chips || [], ctx || {}, intent);
const li = t => `<div class="li">${t}</div>`;
const open = (word, label) => ask('abrir ' + word, label);
const M = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + ' M' : mon(n);
const R1 = n => Math.round(n * 10) / 10;

/* ====================================================================== */
/*  1. Base de conocimiento: índice y buscador                             */
/* ====================================================================== */
const STOPK = new Set('de del la las los el un una unos unas y e o u a en con por para que es son esta este esto ese esa eso como cual cuales quien quienes se me te mi tu lo al hay entre sobre mas muy ya si no sus su les le ser fue era puede pueden sirve sirven significa significan dice dime explica explicame cuentame hablame favor porfa'.split(' '));
const toks = s => norm(s).split(' ').filter(Boolean);
const ctoks = s => toks(s).filter(t => !STOPK.has(t));
const DFA = {}; // en cuántas entradas aparece cada palabra (de sus alias y título)
KB.forEach(en => { const seen = new Set(); en.k.concat([en.t]).forEach(a => ctoks(a).forEach(t => seen.add(t))); seen.forEach(t => { DFA[t] = (DFA[t] || 0) + 1; }); });
const IDF = t => Math.log(1 + KB.length / (DFA[t] || 0.5));
KB.forEach(en => {
  en.al = en.k.concat([en.t]).map(a => ({ p: norm(a), t: ctoks(a) })).filter(x => x.p);
  en.body = new Set(ctoks(en.t + ' ' + en.a));
  en.q = (en.k.find(a => /^(que (es|son)|diferencia|escenario|tipos|historia|como|quien)/.test(norm(a))) || ('que es ' + en.k[0]));
});
const BY_ID = {}; KB.forEach(en => { BY_ID[en.id] = en; });

const CMPW = /\b(diferencias?|diferencia entre|vs|versus|compara\w*|contra)\b/;
function scoreEntry(en, qn, qt) {
  let best = 0;
  const padded = ' ' + qn + ' ', cmp = CMPW.test(qn);
  let qtot = 0; qt.forEach(q => { qtot += DFA[q] ? IDF(q) : 0.7; });
  for (const al of en.al) {
    const isCmp = /^diferencia|\bvs\b/.test(al.p);
    // 1) la frase del alias aparece completa en la pregunta
    if (padded.includes(' ' + al.p + ' ')) {
      let cv = 0; al.t.forEach(t => { cv += IDF(t); });
      const s = 1 + 0.5 * Math.min(1, qtot ? cv / qtot : 1) + 0.004 * Math.min(al.p.length, 24) + (cmp && isCmp ? 0.3 : 0);
      if (s > best) best = s; continue;
    }
    if (!al.t.length || !qt.length) continue;
    // 2) cobertura difusa de las palabras del alias (tolera faltas de ortografía)
    let cov = 0, tot = 0;
    for (const t of al.t) { const w = IDF(t); tot += w; let m = 0; for (const q of qt) { const x = q === t ? 1 : tokMatch(q, t); if (x > m) m = x; } cov += m * w; }
    if (!cov) continue;
    let pm = 0;
    for (const q of qt) { const w = DFA[q] ? IDF(q) : 0.7; let m = 0; for (const t of al.t) { const x = q === t ? 1 : tokMatch(q, t); if (x > m) m = x; } pm += m * w; }
    const s = (cov / tot) * (0.4 + 0.6 * (qtot ? pm / qtot : 0)) * 0.96 + (cmp && isCmp && cov / tot > 0.7 ? 0.45 : 0);
    if (s > best) best = s;
  }
  // apoyo débil: las palabras de la pregunta aparecen en la respuesta
  if (qt.length && best < 1) { let h = 0; qt.forEach(q => { if (en.body.has(q)) h++; }); best += 0.22 * (h / qt.length) * (best ? 1 : 0.8); }
  return best;
}
/* busca en la pregunta tal cual y en la versión sin corregir (el corrector del chat a veces cambia palabras del tema, p. ej. historia → historial) */
function search(q, n) {
  const qs = (Array.isArray(q) ? q : [q]).map(norm).filter(Boolean), M = new Map();
  qs.forEach(qn => { const qt = ctoks(qn); KB.forEach(en => { const s = scoreEntry(en, qn, qt); if (s > 0.18 && (!M.has(en.id) || M.get(en.id) < s)) M.set(en.id, s); }); });
  return [...M.entries()].map(([id, s]) => ({ en: BY_ID[id], s })).sort((a, b) => b.s - a.s).slice(0, n || 4);
}

/* respuesta en HTML a partir del texto sencillo de la base (párrafos, viñetas, **negritas**, `código`) */
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
function renderText(txt) {
  const out = []; let para = [];
  const flush = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } };
  txt.split('\n').forEach(l => {
    if (!l.trim()) { flush(); return; }
    if (/^(- |\d+\. )/.test(l)) { flush(); out.push(li(inline(l.replace(/^- /, '')))); } else para.push(l.trim());
  });
  flush(); return out.join('');
}

/* cifras en vivo que se suman a ciertas respuestas (nunca viven en la base) */
const LIVE = {
  'neg-banca': () => { const b = ACT.filter(c => c.s !== 'P'), n = s => b.filter(c => c.s === s).length; return `<p class="fine">Hoy: <b>${b.length}</b> personas en banca (${n('BC')} de consultoría, ${n('BN')} no consultivas, ${n('BS')} sin puesto) de ${ACT.length} activas.</p>`; },
  'neg-utilizacion': () => { const u = ACT.length ? Math.round(O.conAsg / ACT.length * 100) : 0; return `<p class="fine">Hoy: <b>${u}%</b> (${O.conAsg} de ${ACT.length} activas trabajan en un proyecto).</p>`; },
  'neg-nomina': () => `<p class="fine">La nómina mensual del personal activo es <b>${mon(O.nomTot)}</b> (total, sin sueldos individuales).</p>`,
  'neg-pipeline': () => { const c = O.crmNums ? O.crmNums() : null; return c && c.n ? `<p class="fine">Hoy el pipeline tiene <b>${c.open.length}</b> oportunidades abiertas y <b>${c.won.length}</b> ganadas${c.mode === 'demo' ? ' (datos de ejemplo)' : ''}.</p>` : ''; },
};
const kbHTML = en => renderText(en.a) + (LIVE[en.id] ? (() => { try { return LIVE[en.id](); } catch (e) { return ''; } })() : '');
const kbAnswer = (en, extra) => {
  const rel = (en.r || []).slice(0, 4);
  return A('kb', `<div class="kb-t fine"><b>${esc(en.c)}</b> · ${esc(en.t)}</div>` + kbHTML(en) + (extra || ''), rel, { kb: en.id });
};

/* ¿La pregunta pide un concepto (qué es, diferencia, historia, cómo se usa…)? Más estricto: «quién tiene más…» o «cuántos…» son preguntas de datos. */
const CONCEPT = new RegExp([
  '^(que|cual|cuales) (es|son|significa|significan|quiere decir|era|fue)\\b',
  '\\b(que (es|son|significa|significan|quiere decir)|a que se refiere|para que (sirve|sirven|es)|diferencias? (entre|de)|compara\\w*|vs|versus|historia (de|del)|origen (de|del)|tipos de|clases de|niveles de|componentes (de|del)|partes de|escenarios?|futuro (de|del)|tendencias|2028|2027)\\b',
  '^(explica|explicame|define|definicion|cuentame|hablame|dime) (de |sobre |que es |el |la |lo |los )?',
  '^quien (es|fue|invento|creo|acuno|definio|introdujo)\\b',
  '^como (uso|usar|se usa|funciona|funcionan|activo|activar|conecto|conectar|instalo|instalar|cargo|cargar|mando|configuro|empiezo|navego|puedo (usar|activar|conectar|cargar|mandar|recibir|instalar))\\b',
  '^(para que|por que|porque) ',
  '^(que|cuales) (riesgos|ventajas|desventajas|beneficios|problemas|retos|limitaciones|pasa)\\b',
  '^(puedo|se puede|es posible|hay forma de|existe (un|una|alguna)|necesito (una|un))\\b',
  '\\bcuanto (cuesta|sale|se paga) (el|la) (modo|asistente|bot|correo|whatsapp|pagina|sitio|vercel|resend)\\b'
].join('|'));
const DATAISH = /\b(cuantos|cuantas|listame|lista de|muestrame|mostrar|top \d|ranking|total de|quienes (estan|trabajan|tienen|son|llevan|no tienen)|quien (tiene|trabaja|esta|lleva|queda|se libera|sabe|termina)|mas antigu|mas nuev|promedio)\b/;

/* diferencia entre A y B, sin entrada curada */
function compareQ(qn) {
  const m = qn.match(/(?:diferencias?|compara(?:r|cion)?|distinguir?)\s+(?:entre\s+|de\s+)?(.+?)\s+(?:y|e|vs|versus|contra|con|o|frente a)\s+(.+)$/) || qn.match(/^(?:que es mejor\s+)?(.+?)\s+(?:vs|versus|contra)\s+(.+)$/);
  if (!m) return null;
  const pick = s => { const L = search(s, 1); return L.length && L[0].s >= 0.75 ? L[0].en : null; };
  const a = pick(m[1]), b = pick(m[2]);
  if (!a || !b || a.id === b.id) return null;
  const first = en => renderText(en.a.split(/\n\s*\n/)[0]);
  return A('kb_diff', `<p><b>${esc(a.t)}</b> frente a <b>${esc(b.t)}</b>:</p><div class="pc">${'<b>' + esc(a.t) + '</b>' + first(a)}</div><div class="pc" style="margin-top:6px">${'<b>' + esc(b.t) + '</b>' + first(b)}</div>`, [a.q, b.q], { kb: a.id });
}

const cmpHelp = () => A('cmp_help', `<p>Eso no lo puedo comparar directamente. Sí puedo comparar <b>dos clientes</b> (por ejemplo «compara Metalsa y Allegion») y <b>dos conceptos de BI</b> (por ejemplo «diferencia entre ETL y ELT» o «datos y analítica»).</p>`, ['compara Metalsa y Allegion', 'diferencia entre ETL y ELT', 'diferencia entre datos y analitica']);

/* ====================================================================== */
/*  2. CRM por línea de negocio (IA y Comercios) y más análisis            */
/* ====================================================================== */
const K = () => O.crm && O.crm.CRM;
const allOpps = () => (K() && K().opps) || [];
const isEx = () => !K() || K().mode === 'demo' || K().mode === 'none' || allOpps().some(o => o.demo);
const exNote = () => isEx() ? `<p class="fine">Ojo: son <b>datos de ejemplo (ficticios)</b>, no ventas reales. Sirven para ver cómo se vería con el CRM conectado.</p>` : '';
const stChip = e => chip(e === 'Ganada' ? 'ok' : e === 'Perdida' ? 'bad' : e === 'Negociación' ? 'or' : e === 'Propuesta' ? 'warn' : 'blue', e);
const activeOpps = L => L.filter(o => o.etapa !== 'Perdida');
const oppRows = L => L.map(o => [esc(o.nom), esc(o.cli || '—'), stChip(o.etapa), o.monto != null ? mon(o.monto) : '—', (o.prob != null ? o.prob : 0) + '%']);
const oppTable = (L, max) => table(['Trato', 'Cliente', 'Etapa', 'Monto', 'Prob.'], oppRows(L.slice(0, max || 10))) + (L.length > (max || 10) ? `<div class="fine">Mostrando ${max || 10} de ${L.length}.</div>` : '');
const bancaPool = () => ACT.filter(c => c.s !== 'P').map(c => T.ppl[c.id]);
const allPool = () => ACT.map(c => T.ppl[c.id]);
const noOpps = () => A('crm_none', `<p>Todavía no hay oportunidades del CRM cargadas.</p><p>Abre ${open('crm', 'Integración CRM')} y toca <b>Usar datos de ejemplo</b>, importa un archivo o conecta tu CRM.</p>`, ['como conecto el crm']);

const LNAME = { ia: 'IA', comercios: 'Comercios' };
const LPERF = { ia: 'ia', comercios: 'comercio' };
const lineOfQ = q => /\b(ia|inteligencia artificial|ai|agentes? de ia|asistentes? de ia)\b/.test(q) ? 'ia' : /\b(comercios?|comercial|retail|tiendas?|sucursal(es)?|farmacias?|supermercados?|puntos? de venta)\b/.test(q) ? 'comercios' : null;
const linOpps = k => allOpps().filter(o => O.crm.lineasOf(o).includes(k));

function lineKpis(k, L) {
  const S = O.crm.grpStats(L);
  return table(['Tratos', 'Abiertos', 'Ganados', 'Monto abierto', 'Venta esperada', 'Personas que pedirá'], [[S.n, S.ab.length, S.gan.length, M(S.monto), M(S.pond), R1(S.need)]]);
}
function peopleForLine(k) {
  const pf = O.crm.PERF[LPERF[k]]; if (!pf) return null;
  const rk = T.rank(pf.req, 3, allPool()).filter(r => r.sc >= 30).slice(0, 8);
  return { pf, rk };
}
function lineWho(k) {
  const x = peopleForLine(k); if (!x) return A('crm_line', '<p>No tengo el perfil de esa línea.</p>');
  const sit = s => ({ P: chip('blue', 'En proyecto'), BC: chip('bad', 'En banca'), BN: chip('or', 'Banca no consultiva'), BS: chip('gray', 'Banca sin puesto') }[s] || '');
  const rows = x.rk.map(r => [C.pn(r.p), esc(C.tcase(r.p.pu || 'Sin puesto')), Math.round(r.sc) + '%', sit(r.p.s)]);
  return A('crm_line_who', `<p>Para los tratos de <b>${LNAME[k]}</b> se busca el perfil <b>${esc(x.pf[0])}</b>. Las personas con mejor encaje hoy:</p>${rows.length ? table(['Persona', 'Puesto', 'Encaje', 'Situación'], rows) : '<p>Nadie llega a un encaje razonable (30%) con ese perfil.</p>'}<p class="fine">El encaje compara las habilidades evaluadas de cada persona con las que pide el perfil. Muchas habilidades sin evaluar bajan el porcentaje: conviene validar con la persona. Solo propongo; decide una persona.</p>`, ['hay gente para ' + LNAME[k], 'oportunidades de ' + LNAME[k]]);
}
function lineGap(k) {
  const L = linOpps(k), act = activeOpps(L), S = O.crm.grpStats(L);
  if (!L.length) return A('crm_line_gap', `<p>No hay tratos de ${LNAME[k]} en el CRM todavía, así que no se está pidiendo gente para esa línea.</p>`, ['oportunidades de ' + LNAME[k]]);
  const cv = act.map(o => O.crm.cover(o)), ok = cv.filter(c => c[0] === 'ok').length, part = cv.filter(c => c[0] === 'warn').length, none = cv.filter(c => c[0] === 'bad').length;
  const pf = O.crm.PERF[LPERF[k]], sup = pf ? T.rank(pf.req, 3, bancaPool()).filter(r => r.sc >= 60).length : 0;
  const need = S.need, falta = Math.max(0, Math.ceil(need - sup - 0.0001)), libres = ACT.filter(c => c.s === 'BC').length;
  const head = falta > 0
    ? `<b>Para ${LNAME[k]} faltarían unas ${falta} personas.</b>`
    : `<b>Para ${LNAME[k]} sí hay gente.</b>`;
  return A('crm_line_gap', `<p>${head} Los tratos de ${LNAME[k]} pedirían unas <b>${R1(need)}</b> personas (ganados + abiertos ponderados por su probabilidad) y en la banca hay <b>${sup}</b> con buen encaje para el perfil <i>${esc(pf ? pf[0] : '')}</i> (de ${libres} personas libres en consultoría).</p>${li(`De <b>${act.length}</b> tratos vigentes: <b>${ok}</b> se pueden cubrir completos, <b>${part}</b> parcialmente y <b>${none}</b> no tienen candidatos.`)}<p class="fine">${falta > 0 ? 'Faltaría contratar, capacitar o traer gente de otra línea.' : 'Aun así conviene revisar cada trato en ' + 'Integración CRM.'}</p>${exNote()}<p>${open('crm', 'Ver el detalle en Integración CRM')}</p>`, ['quien sabe ' + LNAME[k], 'oportunidades de ' + LNAME[k], 'hay gente para las ventas del crm']);
}
function lineList(k, q) {
  const L = linOpps(k); if (!L.length) return A('crm_line', `<p>No hay tratos de ${LNAME[k]} en el CRM todavía. Cuando entren, aparecen en la sección <b>${LNAME[k]}</b> del Pipeline.</p>`, ['como conecto el crm']);
  const ord = { Ganada: 0, 'Negociación': 1, Propuesta: 2, Calificado: 3, Prospecto: 4, Perdida: 5 };
  const S = L.slice().sort((a, b) => ord[a.etapa] - ord[b.etapa] || (b.monto || 0) - (a.monto || 0));
  let body, intent = 'crm_line';
  if (/\b(mas grande|mayor|principal|mejor|top|mas pesa|mas vale)\b/.test(q)) {
    const T1 = L.filter(o => o.etapa !== 'Perdida').sort((a, b) => (b.monto || 0) - (a.monto || 0))[0];
    body = T1 ? `<p>El trato más grande de ${LNAME[k]} es <b>${esc(T1.nom)}</b> (${esc(T1.cli || 'sin cliente')}) por <b>${mon(T1.monto || 0)}</b>, en etapa ${esc(T1.etapa)} con ${T1.prob}% de probabilidad.</p>` : '<p>No hay tratos vigentes.</p>';
    intent = 'crm_line_top';
  } else if (/\b(etapa|etapas)\b/.test(q)) {
    const by = {}; L.forEach(o => { by[o.etapa] = (by[o.etapa] || 0) + 1; });
    body = `<p>Por etapa, los tratos de ${LNAME[k]}:</p>${table(['Etapa', 'Tratos', 'Monto'], O.crm.STAGES.map(s => s[0]).filter(e => by[e]).map(e => [stChip(e), by[e], M(L.filter(o => o.etapa === e).reduce((a, o) => a + (o.monto || 0), 0))]))}`;
    intent = 'crm_line_stage';
  } else if (/\b(cuanto|monto|vale|valor|venta|esperad[oa]|ponderad[oa]|pesa|total|suma)\b/.test(q)) {
    const G = O.crm.grpStats(L);
    body = `<p>Los tratos de <b>${LNAME[k]}</b> suman <b>${M(G.monto)}</b> abiertos; ponderados por su probabilidad se esperan vender <b>${M(G.pond)}</b>. Ya hay <b>${G.gan.length}</b> ganados por ${M(G.ganado)}.</p>${lineKpis(k, L)}`;
    intent = 'crm_line_money';
  } else {
    body = `<p>Hay <b>${L.length}</b> tratos de <b>${LNAME[k]}</b> en el CRM:</p>${oppTable(S, 12)}${lineKpis(k, L)}`;
  }
  return A(intent, body + exNote() + `<p>${open('crm', 'Abrir el Pipeline (sección ' + LNAME[k] + ')')}</p>`, ['hay gente para ' + LNAME[k], 'quien sabe ' + LNAME[k], k === 'ia' ? 'oportunidades de comercios' : 'oportunidades de IA']);
}

/* más análisis del CRM sin línea */
function stageOfQ(q) { return /\bnegociacion\b/.test(q) ? 'Negociación' : /\bpropuesta\b/.test(q) ? 'Propuesta' : /\bcalificad[oa]s?\b/.test(q) ? 'Calificado' : /\bprospectos?\b/.test(q) ? 'Prospecto' : /\bganad[oa]s?\b/.test(q) ? 'Ganada' : /\bperdid[oa]s?\b/.test(q) ? 'Perdida' : null; }
const CRMQ = /\b(crm|oportunidad(es)?|trato(s)?|pipeline|ventas?|vender|propuestas?|negociacion|prospectos?|cierre|cierres|cierran|cierra|ganad[oa]s?|perdid[oa]s?)\b/;
function crmExtra(e) {
  const q = e.qn; if (!CRMQ.test(q)) return null;
  if (e.person || e.projects.length || e.skills.length || e.ind) return null;
  if (/\b(variables?|conecto|conectar|conexion|api|json|hubspot|pipedrive|salesforce|vercel|token|sincroniz\w*|simul\w*)\b/.test(q) && /\bcrm\b/.test(q)) return null;
  const L = allOpps(), st = stageOfQ(q);
  if (/\b(tasa de cierre|win rate|porcentaje de (ganad|cierre|exito)|que porcentaje (se )?(gana|cierra)|cuantas? (se )?(ganan|cierran) de cada)\b/.test(q) || /\bde cada \d+\b.*\b(ganad|cierr)/.test(q)) {
    if (!L.length) return noOpps();
    const g = L.filter(o => o.etapa === 'Ganada').length, p = L.filter(o => o.etapa === 'Perdida').length, cerr = g + p;
    const tasa = cerr ? Math.round(g / cerr * 100) : null;
    return A('crm_winrate', cerr ? `<p>De los <b>${cerr}</b> tratos ya cerrados, <b>${g}</b> se ganaron y <b>${p}</b> se perdieron: una <b>tasa de cierre de ${tasa}%</b>.</p><p class="fine">Es ganados entre (ganados + perdidos). Con pocos tratos cerrados la cifra se mueve mucho. Los ${L.length - cerr} tratos abiertos todavía no cuentan.</p>${exNote()}` : `<p>Todavía no hay tratos ganados ni perdidos, así que no se puede calcular la tasa de cierre.</p>${exNote()}`, ['cuanto se espera vender', 'oportunidades por etapa']);
  }
  if (/\b(mas grande|mayor|principal|mas pesa|mas vale|el top|mejor)\b/.test(q) && /\b(oportunidad|trato|venta)\b/.test(q)) {
    if (!L.length) return noOpps();
    const V = L.filter(o => o.etapa !== 'Perdida').sort((a, b) => (b.monto || 0) - (a.monto || 0)).slice(0, 3);
    return A('crm_biggest', `<p>Los <b>${V.length}</b> tratos más grandes del CRM (sin contar los perdidos):</p>${oppTable(V, 3)}<p class="fine">Por monto, no por probabilidad. Si quieres lo que más pesa en la venta esperada, pregunta «cuánto se espera vender».</p>${exNote()}`, ['oportunidades abiertas del crm', 'oportunidades de IA', 'oportunidades de comercios']);
  }
  if (/\b(proximos? cierres?|cierran|cierra|fecha de cierre|vencen|por cerrar|cuando cierran)\b/.test(q)) {
    if (!L.length) return noOpps();
    const hoy = new Date().toISOString().slice(0, 10), V = L.filter(o => o.etapa !== 'Ganada' && o.etapa !== 'Perdida' && o.cierre).sort((a, b) => String(a.cierre).localeCompare(String(b.cierre)));
    const fut = V.filter(o => o.cierre >= hoy), pas = V.filter(o => o.cierre < hoy);
    const sel = (fut.length ? fut : V).slice(0, 6);
    return A('crm_closing', `<p>Los tratos abiertos con fecha de cierre más cercana:</p>${table(['Trato', 'Cliente', 'Etapa', 'Cierre', 'Monto'], sel.map(o => [esc(o.nom), esc(o.cli || '—'), stChip(o.etapa), esc(o.cierre), o.monto != null ? mon(o.monto) : '—']))}${pas.length ? `<p class="fine">${pas.length} abierto(s) ya pasaron su fecha de cierre: conviene actualizar su fecha o cerrarlos.</p>` : ''}${exNote()}`, ['oportunidades abiertas del crm', 'tasa de cierre']);
  }
  if (/\b(por etapa|en cada etapa|cada etapa|etapas)\b/.test(q) && !/\bque es\b|\bcuales son las etapas\b/.test(q)) {
    if (!L.length) return noOpps();
    const by = {}; L.forEach(o => { by[o.etapa] = (by[o.etapa] || 0) + 1; });
    return A('crm_stages', `<p>Las ${L.length} oportunidades del CRM por etapa:</p>${table(['Etapa', 'Tratos', 'Monto'], O.crm.STAGES.map(s => s[0]).filter(x => by[x]).map(x => [stChip(x), by[x], M(L.filter(o => o.etapa === x).reduce((a, o) => a + (o.monto || 0), 0))]))}${exNote()}`, ['cuanto se espera vender', 'tasa de cierre']);
  }
  if (/\b(ticket|monto|valor) (promedio|medio)\b|\bpromedio (de|del) (monto|trato|venta)\b|\bcuanto vale en promedio\b/.test(q)) {
    if (!L.length) return noOpps();
    const V = L.filter(o => o.monto != null), avg = V.reduce((a, o) => a + o.monto, 0) / (V.length || 1);
    return A('crm_avg', `<p>El monto promedio de los <b>${V.length}</b> tratos con monto es <b>${M(avg)}</b>.</p>${exNote()}`, ['oportunidad mas grande', 'cuanto se espera vender']);
  }
  if (/\b(que )?cliente\b.*\b(mas|mayor)\b.*\b(oportunidad(es)?|tratos?|monto|venta|vende)\b|\b(mas|mayor)\b.*\bcliente\b.*\b(crm|oportunidad(es)?)\b/.test(q)) {
    if (!L.length) return noOpps();
    const g = {}; L.filter(o => o.etapa !== 'Perdida').forEach(o => { const k = o.cli || 'Sin cliente'; (g[k] = g[k] || { n: 0, m: 0 }); g[k].n++; g[k].m += o.monto || 0; });
    const V = Object.entries(g).sort((a, b) => b[1].m - a[1].m).slice(0, 5);
    return A('crm_topclient', `<p>Los clientes con más monto en el CRM (sin perdidos):</p>${table(['Cliente', 'Tratos', 'Monto'], V.map(x => [esc(x[0]), x[1].n, M(x[1].m)]))}${exNote()}`, ['oportunidades abiertas del crm', 'oportunidad mas grande']);
  }
  if (st && /\b(oportunidad(es)?|trato(s)?|pipeline|crm|cuantas?|cuales|lista)\b/.test(q) && !/\bcuanto\b/.test(q)) {
    if (!L.length) return noOpps();
    const V = L.filter(o => o.etapa === st).sort((a, b) => (b.monto || 0) - (a.monto || 0));
    return A('crm_stage_list', V.length ? `<p>Hay <b>${V.length}</b> tratos en etapa <b>${st}</b> por <b>${M(V.reduce((a, o) => a + (o.monto || 0), 0))}</b>:</p>${oppTable(V, 10)}${exNote()}` : `<p>No hay tratos en etapa ${st} ahora mismo.</p>`, ['oportunidades por etapa', 'cuanto se espera vender']);
  }
  return null;
}

/* ====================================================================== */
/*  2b. Analista: puestos, antigüedad, departamentos, proyectos, indicadores */
/* ====================================================================== */
const ppl = T.ppl, PA = () => ACT.map(c => ppl[c.id]).filter(Boolean);
const NUMW = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20 };
const numOf = s => /^\d+(\.\d+)?$/.test(s) ? +s : NUMW[s];
const NUMRE = '(\\d+(?:\\.\\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte)';
const sing = t => t.length > 4 ? t.replace(/(es|s)$/, '') : t;
const ROLEW = (() => { const set = {}, skip = new Set('oracle ebs cloud java dba rpa netsuite kronos web net de del la el y en colaborador colaboradores familiar personal'.split(' ')); PA().forEach(p => norm(p.pu || '').split(' ').forEach(t => { if (t.length > 2 && !skip.has(t)) set[sing(t)] = t; })); return set; })();
const sitOf = q => /\bbanca\b|\blibres?\b|\bsin proyecto\b/.test(q) ? 'B' : /\b(en proyecto|asignad[oa]s?|trabajando|ocupad[oa]s?)\b/.test(q) ? 'P' : null;
const keepSit = (L, q) => { const s = sitOf(q); return s === 'B' ? L.filter(p => p.s !== 'P') : s === 'P' ? L.filter(p => p.s === 'P') : L; };
const peopleT = (L, extra, max) => C.peopleTable(L, extra, max || 12);
const antTxt = p => p.ant != null ? R1(p.ant) + ' años' : '—';
const nowTxt = ' <span class="fine">(al corte del 17-nov-2026)</span>';


function deptView(d) {
  const s = O.tools.deptStat(d.n), util = s.util, sk = Object.entries(s.sk).sort((a, b) => b[1] - a[1]).slice(0, 5), np = Object.keys(s.proj).length;
  return A('dept_view', `<p><b>${esc(d.n)}</b>: <b>${s.n}</b> personas activas · <b>${s.P}</b> en proyecto · <b>${s.B}</b> en banca · utilización ${s.n ? chip(util >= 85 ? 'ok' : util >= 50 ? 'warn' : 'bad', util + '%') : '—'}</p>${C.kv([['Objetivo', esc(d.obj || '')], ['Expedientes completos', s.exp + ' de ' + s.n], ['Equipos a su nombre', s.E.length], ['Proyectos donde participan', np]])}${sk.length ? `<p class="fine" style="margin-top:6px">Habilidades más fuertes del área</p><div>${sk.map(([c, n]) => `<span class="chip pill c-blue">${esc(T.skName(c))} · ${n}</span>`).join(' ')}</div>` : ''}${s.n ? `<div style="margin-top:8px">${C.peopleTable(s.L.map(c => ppl[c.id]), null, 8)}</div>` : '<p class="fine">Ninguna persona activa tiene este departamento registrado.</p>'}`, ['que departamento tiene mas banca', 'cuantas personas hay por departamento']);
}

function analyst(e) {
  const q = e.qn;
  if (e.person || e.projects.length || e.skills.length || e.equipo) return null;
  const act = PA();
  let m;

  /* ----- antigüedad ----- */
  if (/\bantiguedad\b|\banos?\b|\bveterano|\bnuev[oa]s?\b|\brecientes?\b|\bllevan?\b|\bingres/.test(q)) {
    if (/\b(promedio|media|mediana)\b/.test(q) && /\bantiguedad\b|\banos\b/.test(q)) {
      const V = act.map(p => p.ant).filter(x => x != null).sort((a, b) => a - b), avg = V.reduce((a, x) => a + x, 0) / (V.length || 1), med = V.length ? V[Math.floor(V.length / 2)] : 0;
      return A('ant_avg', `<p>La antigüedad promedio del personal activo es <b>${R1(avg)} años</b> (mediana ${R1(med)}), con ${V.length} personas que tienen fecha de ingreso.</p>${nowTxt}`, ['quien tiene mas antiguedad', 'quien es el mas nuevo']);
    }
    if (/\b(mas nuev[oa]s?|mas recientes?|ultim[oa]s? (en )?(entrar|entraron|ingresar|ingresaron|ingreso|contratad[oa]s?)|recien (entrad|ingresad|contratad)\w*|ingresaron (recien|ultimamente))\b/.test(q)) {
      const L = act.filter(p => p.fi).sort((a, b) => String(b.fi).localeCompare(String(a.fi))).slice(0, 6);
      return A('ant_new', `<p>Las personas activas que entraron más recientemente:</p>${table(['Colaborador', 'Ingreso', 'Antigüedad', 'Situación'], L.map(p => [C.pn(p), esc(p.fi), antTxt(p), chip(C.sitChip(p.s), C.sitTxt(p.s))]))}`, ['quien tiene mas antiguedad', 'promedio de antiguedad']);
    }
    if ((m = q.match(new RegExp('\\b(menos|menor|mayor|mas|minimo|maximo)\\s+(?:de|a|que)\\s+' + NUMRE + '\\s+anos?\\b'))) || (m = q.match(new RegExp('\\b' + NUMRE + '\\s+anos?\\s+o\\s+(mas|menos)\\b')))) {
      const byTail = /^(mas|menos)$/.test(m[2] || '') && !/^(menos|menor|mayor|mas|minimo|maximo)$/.test(m[1]);
      const n = numOf(byTail ? m[1] : m[2]), lt = byTail ? m[2] === 'menos' : /menos|menor|minimo/.test(m[1]);
      if (n != null) {
        const L = act.filter(p => p.ant != null && (lt ? p.ant < n : p.ant >= n)).sort((a, b) => lt ? a.ant - b.ant : b.ant - a.ant);
        return A('ant_filter', `<p>Hay <b>${L.length}</b> personas activas con ${lt ? 'menos' : 'más'} de ${n} año${n === 1 ? '' : 's'} de antigüedad${nowTxt}.</p>${L.length ? peopleT(L, ['Antigüedad', antTxt], 12) : ''}`, ['promedio de antiguedad', 'quien tiene mas antiguedad']);
      }
    }
  }

  /* ----- project managers ----- */
  if (/\b(pms?|project managers?|gerentes? de proyectos?|responsables? de (los )?proyectos?|quienes? (son|es) (el |los )?(pm|responsables?))\b/.test(q) && !/\bsin pm\b|\bque es\b|\bque significa\b/.test(q)) {
    const g = {}; D.P.forEach(p => { if (p.pm) (g[p.pm] = g[p.pm] || []).push(p.pr); });
    const sin = D.P.filter(p => !p.pm).length, L = Object.entries(g).sort((a, b) => b[1].length - a[1].length);
    return A('pm_list', L.length ? `<p>Hay <b>${L.length}</b> PM de OTC con proyectos asignados (de ${D.P.length} proyectos, <b>${sin}</b> no tienen PM):</p>${table(['PM', 'Proyectos'], L.map(x => [esc(C.tcase(x[0])), x[1].length + ' · ' + esc(x[1].slice(0, 3).join(', ')) + (x[1].length > 3 ? '…' : '')]))}` : `<p>Ningún proyecto tiene PM registrado.</p>`, ['proyectos sin pm', 'que es un pm']);
  }

  /* ----- personas por puesto: cuántos consultores, quién es el director… ----- */
  if (/\b(cuantos|cuantas|quienes|quien es|quien son|lista|listame|muestrame|dame|hay|(personas|gente|equipo) de)\b/.test(q) && !/\b(proyectos?|clientes?|equipos?|oportunidades?|habilidades?|indicadores?|expedientes?|bajas?)\b/.test(q)) {
    const qt = q.replace(/\bconsultoria\b/g, 'consultor').split(' ').map(sing), hit = qt.filter(t => ROLEW[t]);
    if (hit.length) {
      let L = act.filter(p => { const pt = norm(p.pu || '').split(' ').map(sing); return hit.every(h => pt.includes(h)); });
      L = keepSit(L, q);
      const label = hit.map(h => ROLEW[h]).join(' ');
      return A('role_list', L.length ? `<p>Hay <b>${L.length}</b> persona(s) activa(s) con puesto de <i>${esc(label)}</i>${sitOf(q) === 'B' ? ' en banca' : sitOf(q) === 'P' ? ' en proyecto' : ''}:</p>${peopleT(L, null, 12)}` : `<p>No hay personas activas con puesto de ${esc(label)}${sitOf(q) ? ' en esa situación' : ''}.</p>`, ['puestos', 'quien esta en banca']);
    }
    const dir = /\b(director|directora|directores|ceo|presidente|dueno)\b/.exec(q);
    if (dir) {
      const rol = D.R.filter(r => norm(r.n).includes('director')), L = act.filter(p => /director/.test(norm(p.pu || '')));
      return A('role_dir', L.length ? `<p>Personas activas con puesto de director:</p>${peopleT(L)}` : `<p>Ninguna persona activa tiene registrado un puesto de director.${rol.length ? ' El catálogo tiene el puesto <b>' + esc(C.tcase(rol[0].n)) + '</b>, pero nadie lo ocupa en el ERP.' : ''}</p><p class="fine">En el ERP hay ${act.filter(p => !p.pu).length} personas activas sin puesto registrado; puede que ahí estén.</p>`, ['personas sin puesto', 'puestos']);
    }
  }

  /* ----- costo por hora y costo promedio de un puesto (solo promedios de 5 o más personas) ----- */
  if (/\bcosto (promedio |medio )?(por|x|de la|de una) hora\b|\bcuanto (cuesta|vale) (una|la) hora\b|\bcosto horario\b/.test(q) && C.H.costhr) return C.H.costhr(e);
  if (/\b(cuanto cuesta|costo (promedio|medio)|salario (promedio|medio)|sueldo (promedio|medio)|cuanto se paga)\b/.test(q)) {
    const qt = q.split(' ').map(sing), hit = qt.filter(t => ROLEW[t]);
    if (hit.length) {
      const L = act.filter(p => { const pt = norm(p.pu || '').split(' ').map(sing); return hit.every(h => pt.includes(h)) && p.cost > 0; });
      const label = hit.map(h => ROLEW[h]).join(' ');
      if (L.length >= 5) { const avg = L.reduce((a, p) => a + p.cost, 0) / L.length; return A('cost_role', `<p>El costo mensual promedio de las <b>${L.length}</b> personas activas con puesto de <i>${esc(label)}</i> es <b>${mon(avg)}</b> (unos ${mon(avg / 160)} por hora).</p><p class="fine">Es un promedio de grupo, no el sueldo de nadie en particular.</p>`, ['costo por hora promedio', 'nomina total']); }
      return A('cost_role', `<p>Con menos de 5 personas (${L.length}) el promedio casi sería el sueldo de alguien, así que no lo muestro. Sí puedo darte el costo total por proyecto, por departamento o de la banca.</p>`, ['costo por proyecto', 'nomina total', 'cuanto cuesta la banca']);
    }
  }

  /* ----- departamentos ----- */
  if (!e.dept || !/\b(departamento|area|depto)\b/.test(q)) {
    if (/\b(por|cada|todos los)\s+(departamentos?|areas?|deptos?)\b|\b(reparte|distribucion|distribuye|se distribuye)\b.*\b(departamentos?|areas?)\b/.test(q) && /\b(cuantas|cuantos|personas|gente|como estan|banca|utilizacion|reparte|distribucion|distribuye|activos?)\b/.test(q)) {
      const rows = D.DP.map(d => [d.n, O.tools.deptStat(d.n)]); const sinL = act.filter(p => !p.dep), sinP = sinL.filter(p => p.s === 'P').length;
      const R = rows.map(([n, s]) => [ask('departamento ' + n, n), s.n, s.P, s.B, s.n ? Math.round(s.P / s.n * 100) + '%' : '—']).concat([['Sin departamento registrado', sinL.length, sinP, sinL.length - sinP, sinL.length ? Math.round(sinP / sinL.length * 100) + '%' : '—']]);
      return A('dept_all', `<p>Personas activas por departamento:</p>${table(['Departamento', 'Activos', 'En proyecto', 'En banca', 'Utilización'], R)}<p class="fine">Hay muchas personas sin departamento registrado: es un dato pendiente de capturar en el ERP.</p>`, ['que departamento tiene mas banca', 'departamentos']);
    }
    if (/\b(departamentos?|areas?)\b/.test(q) && /\b(mas|mayor|menos|menor|mejor|peor)\b/.test(q) && /\b(banca|utilizacion|ocupad[oa]s?|libres?)\b/.test(q)) {
      const peor = /\b(mas|mayor|peor)\b/.test(q) && /\bbanca\b/.test(q) || /\b(menos|menor|peor)\b/.test(q) && /\butilizacion\b/.test(q);
      const L = D.DP.map(d => ({ n: d.n, s: O.tools.deptStat(d.n) })).filter(x => x.s.n).sort((a, b) => /banca/.test(q) ? (/\b(menos|menor)\b/.test(q) ? a.s.B - b.s.B : b.s.B - a.s.B) : (/\b(mejor|mas|mayor)\b/.test(q) ? b.s.util - a.s.util : a.s.util - b.s.util));
      return A('dept_rank2', `<p>${/banca/.test(q) ? 'Departamentos por personas en banca' : 'Departamentos por utilización'}:</p>${table(['Departamento', 'Activos', 'En banca', 'Utilización'], L.map(x => [ask('departamento ' + x.n, x.n), x.s.n, '<b>' + x.s.B + '</b>', x.s.util + '%']))}`, ['departamentos']);
    }
  } else if (e.dept && /\b(departamento|area|depto)\b/.test(q) && !/\b(oportunidad|trato|pipeline|crm)\b/.test(q)) {
    return deptView(e.dept);
  }

  /* ----- equipos: quién tiene más ----- */
  if (/\b(quien|quienes)\b/.test(q) && /\b(mas|mayor)\b/.test(q) && /\b(equipos?|laptops?|computadoras?|dispositivos?)\b/.test(q)) {
    const g = {}; D.E.forEach(x => { if (x.rid) g[x.rid] = (g[x.rid] || 0) + 1; });
    const L = Object.entries(g).filter(x => ppl[x[0]]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return A('eq_rank', `<p>Las personas con más equipos a su nombre:</p>${table(['Colaborador', 'Equipos', 'Situación'], L.map(([id, n]) => [C.pn(ppl[id]), '<b>' + n + '</b>', ppl[id].act ? chip(C.sitChip(ppl[id].s), C.sitTxt(ppl[id].s)) : chip('gray', 'Baja')]))}`, ['equipos por recuperar']);
  }

  /* ----- proyectos que terminan pronto ----- */
  if (/\b(terminan|termina|vencen|vence|finalizan|acaban|cierran)\b/.test(q) && /\bproyectos?\b/.test(q) && !/\bya\b|\bvencid/.test(q)) {
    let days = null, label = '';
    if (/\beste mes\b/.test(q)) { days = 13; label = 'lo que resta de noviembre'; }
    else if (/\besta semana\b/.test(q)) { days = 7; label = 'la próxima semana'; }
    else if (/\bproximo mes\b|\bun mes\b/.test(q)) { days = 30; label = 'los próximos 30 días'; }
    else if ((m = q.match(new RegExp('\\b(?:proximos?|en|dentro de)\\s+' + NUMRE + '\\s+(dias?|semanas?|meses|mes)\\b')))) { const n = numOf(m[1]); days = /sem/.test(m[2]) ? n * 7 : /mes/.test(m[2]) ? n * 30 : n; label = 'los próximos ' + days + ' días'; }
    else if (/\bpronto\b|\bproximamente\b/.test(q)) { days = 60; label = 'los próximos 60 días'; }
    if (days != null) {
      const L = D.P.filter(p => p.est === 'EN CURSO' && p.dd != null && p.dd >= 0 && p.dd <= days).sort((a, b) => a.dd - b.dd);
      const nxt = D.P.filter(p => p.dd != null && p.dd >= 0).sort((a, b) => a.dd - b.dd)[0];
      return A('proj_window', L.length ? `<p><b>${L.length}</b> proyecto(s) terminan en ${label}${nowTxt}:</p>${table(['Proyecto', 'Cliente', 'Fin', 'Personas'], L.map(p => [C.pj(p), esc(p.cl), esc(p.fin) + ' (en ' + p.dd + ' d)', p.n]))}` : `<p>Ningún proyecto en curso termina en ${label}${nowTxt}.</p>${nxt ? `<p>El siguiente en terminar es ${C.pj(nxt)} el ${esc(nxt.fin)} (en ${nxt.dd} días).</p>` : ''}`, ['proyectos vencidos', 'que proyecto termina primero']);
    }
  }

  /* ----- indicadores: cuántos en rojo, cuál está peor ----- */
  if (/\bindicador(es)?\b/.test(q)) {
    const IN = O.IND || [], cnt = k => IN.filter(i => i.st === k).length;
    if (/\b(cuantos|cuantas)\b/.test(q) && /\b(rojo|rojos|fuera de meta|amarillo|amarillos|riesgo|verde|verdes|cumplen|bien|cerca de la meta)\b/.test(q)) {
      return A('ind_count', `<p>De los <b>${IN.length}</b> indicadores: <b>${cnt('bad')}</b> están en <b>rojo</b> (fuera de meta), <b>${cnt('warn')}</b> en <b>amarillo</b> (en riesgo) y <b>${cnt('ok')}</b> en <b>verde</b> (cerca de la meta).</p>`, ['indicadores fuera de meta', 'resumen de indicadores']);
    }
    if (/\b(peor|peores|mas critico|mas criticos|mas grave|mas graves|mas urgente|mas mal|el mas bajo|mas atrasado)\b/.test(q)) {
      const L = IN.filter(i => i.st === 'bad').slice(0, 6);
      return A('ind_worst', `<p>Hay ${cnt('bad')} indicadores en rojo. Estos son los primeros ${L.length} del tablero:</p>${table(['Indicador', 'Hoy', 'Meta'], L.map(i => [esc(i.t), '<b>' + esc(i.v) + '</b>', esc(i.mt)]))}<p class="fine">No hay una sola medida para decir cuál es «el peor» porque cada uno se mide distinto; el tablero los ordena por área. Ábrelos en ${open('ind', 'Indicadores')}.</p>`, ['indicadores fuera de meta', 'resumen de indicadores']);
    }
  }

  /* ----- comparar dos clientes ----- */
  if (/\b(compara\w*|diferencia entre|vs|versus|contra)\b/.test(q) && e.clients.length >= 2) {
    const cols = e.clients.slice(0, 3), ck5 = n => String(n).toUpperCase().slice(0, 5);
    const st = c => { const L = D.P.filter(p => ck5(p.cl) === ck5(c.n)); return { np: L.length, cur: L.filter(p => p.est === 'EN CURSO').length, per: L.reduce((a, p) => a + p.n, 0), cm: L.reduce((a, p) => a + p.cm, 0) }; };
    const S = cols.map(st);
    return A('cmp_clients', `<p>Comparación de clientes:</p>${table([''].concat(cols.map(c => esc(c.n))), [['Proyectos'].concat(S.map(x => x.np)), ['En curso'].concat(S.map(x => x.cur)), ['Personas asignadas'].concat(S.map(x => x.per)), ['Costo mensual'].concat(S.map(x => mon(x.cm)))])}`, ['que cliente tiene mas gente']);
  }
  return null;
}

/* faltas de ortografía en palabras cortas que el corrector del chat no toca */
const TYPO = { presonas: 'personas', prsonas: 'personas', persnas: 'personas', pesonas: 'personas', presona: 'persona', banka: 'banca', vanca: 'banca', bnaca: 'banca', banac: 'banca', bacna: 'banca', cuantas: 'cuantas', cuatnos: 'cuantos', cuntos: 'cuantos', cuanots: 'cuantos', kien: 'quien', qien: 'quien', quein: 'quien', kuanto: 'cuanto', kuantos: 'cuantos', ventsa: 'ventas', vetnas: 'ventas', gnete: 'gente', jente: 'gente', proyetos: 'proyectos', proyectso: 'proyectos', clintes: 'clientes', cleintes: 'clientes', equpos: 'equipos', eqipos: 'equipos', habilidads: 'habilidades', nomia: 'nomina', nomian: 'nomina', indikadores: 'indicadores', oprtunidades: 'oportunidades', oportunidads: 'oportunidades', pipline: 'pipeline', alertsa: 'alertas', alrtas: 'alertas', whastapp: 'whatsapp', watsap: 'whatsapp', wasap: 'whatsapp', gartnr: 'gartner', gatner: 'gartner' };
const fixTypos = q => { let ch = false; const o = q.split(' ').map(t => { const f = TYPO[t]; if (f && f !== t) { ch = true; return f; } return t; }).join(' '); return ch ? o : null; };

/* ====================================================================== */
/*  3. Enganches                                                           */
/* ====================================================================== */
let at = 0; const X = f => C.EXT.pre.splice(at++, 0, f);
const guard = f => e => { try { return f(e); } catch (err) { return null; } };


/* seguimiento: «y su equipo», «y en banca», «y cuándo termina»… (el chat quita la «y» inicial antes de analizar, así que aquí se completa con lo último de lo que hablábamos) */
let inFollow = false;
const followUp = e => {
  if (inFollow) return null;
  const orig = norm(e.orig || e.q || ''), c = e.ctx || {};
  if (!/^y\s/.test(orig) || orig.split(' ').length > 9) return null;
  if (e.people.length || e.projects.length || e.clients.length || e.skills.length || e.equipo) return null;
  const rest = orig.replace(/^y\s+/, ''), skN = c.skill ? (c.skill.short || (c.skill.h && T.skName(c.skill.h.cod)) || null) : null;
  let q2 = null;
  if (c.person && c.person.id && /\b(habilidad\w*|sabe|domina|equipo\w*|laptop|proyecto\w*|trabaja|donde|antiguedad|tiempo|lleva|puesto|expediente|documentos|banca|ingreso|situacion|estado|asignacion\w*|cuando termina|jefe|pm)\b/.test(rest)) q2 = rest + ' ' + c.person.id;
  else if (skN && /^(en banca|los de banca|quien (mas )?(sabe|domina)|quien es (el )?experto|quienes? (mas )?(sabe|saben)|(los )?expertos?|en proyecto|los de proyecto)/.test(rest)) q2 = /banca/.test(rest) ? 'quien esta en banca y sabe ' + skN : /proyecto/.test(rest) ? 'quien esta en proyecto y sabe ' + skN : 'quien es experto en ' + skN;
  else if (c.client && c.client.n && /\b(oportunidad\w*|trato\w*|crm|venta\w*|pipeline|proyectos?|costo|equipo|gente|personas|cuanto)\b/.test(rest)) q2 = (/oportunidad|trato|crm|venta|pipeline/.test(rest) ? 'oportunidades del crm de ' : /proyecto/.test(rest) ? 'proyectos de ' : /costo/.test(rest) ? 'costo de ' : 'cliente ') + c.client.n;
  else if (c.project && c.project.pr && /\b(cuando|termina|fin|quien|pm|personas|gente|cuanto|costo|equipo|estatus|estado)\b/.test(rest)) q2 = rest.replace(/\bsu\b/g, '') + ' proyecto ' + c.project.pr + ' ' + c.project.cl;
  if (!q2) return null;
  inFollow = true; try { const r = C.answer(q2, c); return r && r.intent !== 'fallback' ? r : null; } finally { inFollow = false; }
};

/* faltas de ortografía comunes: se corrigen y se vuelve a preguntar */
let inTypo = false;
X(guard(e => {
  if (inTypo) return null; const f = fixTypos(e.qn); if (!f) return null;
  inTypo = true; try { return C.answer(f, e.ctx); } finally { inTypo = false; }
}));

X(guard(followUp));

/* tres cosas más importantes: es el plan de acción de Conclusiones */
X(guard(e => /\b(3|tres)\s+(cosas|puntos|prioridades|pasos|acciones|temas)\b.*\b(importantes?|primero|hacer|implementar|prioridad|urgentes?)\b|\bque (implemento|implementar|hago|hacemos) primero\b/.test(e.qn) && !e.person ? C.answer('cual es lo mas importante', e.ctx) : null));

/* CRM por línea (IA / Comercios) y análisis extra */
X(guard(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length || e.ind) return null;
  const k = lineOfQ(q);
  if (k && !/\b(que es|que significa|que son|para que sirve|explica)\b/.test(q) && !/\b(modo|llm|modelo|chatgpt|claude|gemini|escenario|gartner|bi|analitica|capa semantica)\b/.test(q)) {
    const ctxCrm = /\b(oportunidad(es)?|trato(s)?|pipeline|ventas?|vender|vendiendo|crm|cierre|etapa(s)?|monto|gente|personas?|banca|faltan|falta|alcanza|alcanzan|cubrir|cubre|cobertura|sabe|saben|domina|expertos?|perfil|consultores?|cuanto|cuantas|cuantos|lista|cuales|hay|tenemos|mas grande|seccion)\b/.test(q);
    if (ctxCrm) {
      if (!O.crm) return null;
      if (!allOpps().length) return noOpps();
      if (/\b(quien|quienes|personas?|gente|consultores?|expertos?)\b.*\b(sabe|saben|domina|dominan|conoce|conocen|expertos?|perfil|capacitad\w*|experiencia)\b|\bquien sabe\b|\bexpertos? en\b/.test(q)) return lineWho(k);
      if (/\b(hay|tenemos|tendremos|alcanza|alcanzan|faltan|falta|faltaria|faltarian|sobra|cubrir|cubre|cubren|cobertura|suficiente|suficientes)\b/.test(q) && /\b(gente|personas?|banca|equipo|libres?|cubrir|cubre|cubren|cobertura|alcanza|alcanzan|faltan|falta|faltaria|faltarian|suficiente|suficientes)\b/.test(q)) return lineGap(k);
      return lineList(k, q);
    }
  }
  // quién sabe IA / quién sabe comercio (habilidades): sin contexto de CRM
  if (k === 'ia' && /\b(quien|quienes)\b.*\b(sabe|saben|domina|dominan)\b|\bexpertos? en\b/.test(q) && !e.skills.length) return lineWho('ia');
  return crmExtra(e);
}));

/* analista de datos del ERP (puestos, antigüedad, departamentos, proyectos, indicadores) */
X(guard(analyst));

/* conceptos y ayuda de la base de conocimiento: antes del enrutador, solo con coincidencia muy clara */
X(guard(e => {
  const q = e.qn, qo = norm(e.orig || e.q || q), QS = q === qo ? [q] : [q, qo];
  if (!q || q.split(' ').length > 14) return null;
  if (e.equipo) return null;
  const wantCmp = /^(diferencias? entre|compara\w*|que es mejor)\b|\b(vs|versus)\b/.test(q), cmp = wantCmp ? compareQ(q) : null;
  const L = search(QS, 3);
  if (!L.length) return cmp || (wantCmp ? cmpHelp() : null);
  const top = L[0];
  if (cmp && top.s < 1.2) return cmp;
  if (wantCmp && !cmp && top.s < 0.95 && !e.clients.length) return cmpHelp();
  if (!(CONCEPT.test(q) || CONCEPT.test(qo)) || DATAISH.test(q)) return null;
  // si nombra a una persona, proyecto o cliente concreto, que decida el enrutador (salvo coincidencia exacta con la base)
  if ((e.projects.length || e.clients.length || (e.person && e.pfx && e.pfx.exact)) && top.s < 1.15) return null;
  if (top.s < 0.95) return null;
  return kbAnswer(top.en);
}));

/* último recurso: palabra suelta o tema de la base, y sugerencias en vez de «no entendí» */
C.EXT.post.push(guard(e => {
  const q = e.qn; if (!q) return null;
  const qo = norm(e.orig || e.q || q), L = search(q === qo ? [q] : [q, qo], 4), top = L[0];
  if (top && top.s >= 0.78) {
    const more = L.slice(1).filter(x => x.s >= 0.5 && x.en.id !== top.en.id).slice(0, 2);
    return kbAnswer(top.en, more.length ? `<p class="fine">También te puede interesar: ${more.map(x => ask(x.en.q, x.en.t)).join(' · ')}</p>` : '');
  }
  if (top && top.s >= 0.4) {
    const alt = L.filter(x => x.s >= 0.4).slice(0, 3);
    return A('fallback2', `<p>No estoy seguro de qué quieres saber, pero esto se parece:</p>${alt.map(x => li(ask(x.en.q, x.en.t) + ` <span class="fine">· ${esc(x.en.c)}</span>`)).join('')}<p class="fine">Escríbelo de otra forma o elige uno. Para respuestas en lenguaje libre existe el <b>modo Claude</b> (si está activado en esta página).</p>`, alt.map(x => x.en.q).concat(['que puedes hacer']).slice(0, 5));
  }
  return null;
}));

/* exporta para pruebas y para el modo Claude */
C.KB = { list: KB, search, answer: kbAnswer, render: renderText, byId: BY_ID };
})();
