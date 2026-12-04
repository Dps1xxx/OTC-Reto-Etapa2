/* Asistente del ERP: motor de consulta en el navegador (sin servidor, sin llaves).
   Entiende la intención de la pregunta, encuentra personas, proyectos, clientes, habilidades y equipos
   aunque estén mal escritos, y responde con tarjetas y tablas usando los datos embebidos.
   No contesta sobre sueldos individuales, contactos ni documentos personales. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, D2 = O.D2, T = O.tools, ppl = T.ppl, esc = O.esc;
const mon = n => '$' + Math.round(n).toLocaleString('en-US');
const ACT = O.ACT, BAJ = O.BAJ;

/* ---------------- utilidades de texto ---------------- */
const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9#$%]+/g, ' ').replace(/\s+/g, ' ').trim();
const tcase = s => String(s || '').toLowerCase().replace(/(^|\s|\()([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los|Y)\b/g, w => w.toLowerCase());
function lev(a, b, max) {
  if (a === b) return 0; if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let mn = i; for (let j = 1; j <= b.length; j++) { const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); cur.push(v); if (v < mn) mn = v; } if (mn > max) return max + 1; prev = cur; }
  return prev[b.length];
}
function tokMatch(a, b) { // 1 exacto, .8 aproximado, 0 no
  if (a === b) return 1; if (a.length < 5 || b.length < 5) return 0; if (a[0] !== b[0]) return 0;
  const m = a.length >= 9 ? 2 : 1; return lev(a, b, m) <= m ? .8 : 0;
}
const STOP = new Set(('de del la las los el un una unos unas y o a en con por para que quien quienes cual cuales cuanto cuantos cuanta cuantas es son esta estan este esto esa ese eso hay tiene tienen tengo me te se mi su sus lo al como donde cuando dame dime muestra muestrame mostrar ver lista listar listame dame cuentame dime necesito quiero saber puedes puede podrias favor porfavor hola buenas si no mas menos muy ya tambien ademas sobre acerca informacion info datos dato detalle detalles todo todos toda todas otro otra algun alguna alguien ningun ninguna hacer hace hizo ser fue sido estar estoy nuestro nuestra ahora hoy actual actualmente tengo hay cuantos orden ordenar top mejor mejores peor primero primera ultimo ultima ese esos esas'.split(' ')));
const DOMAIN = new Set(('enero febrero marzo abril mayo junio agosto septiembre octubre noviembre diciembre banca bench equipo equipos laptop computadora proyecto proyectos cliente clientes persona personas gente colaborador colaboradores empleado empleados habilidad habilidades skill skills nivel indicador indicadores utilizacion nomina costo costos baja bajas activo activos inactivo inactivos asignacion asignaciones expediente expedientes sueldo puesto puestos rol roles departamento departamentos area resumen total senior junior analista gerente director consultor funcional tecnico tecnica cloud ebs oracle fecha fechas vencido vencidos vencida vencidas sin personal pm margen meta metas semaforo formula pronostico simulador staffing mapa red chat ayuda mantenimiento hosting soporte desarrollo migracion indefinida indefinido temporal marca marcas modelo modelos garantia serie recuperar recuperacion devolucion disponible disponibles uso libre libres ocupado ocupados trabajando trabajan trabaja trabajar mas menos tiene tienen cuenta cuentan'.split(' ')));

/* ---------------- índices de entidades ---------------- */
const PERSONS = Object.values(ppl).map(p => { const toks = norm(p.n).split(' ').filter(t => t.length > 2); return { p, toks, key: toks.filter(t => t !== 'perez') }; });
const TDF = {}; D.P.forEach(p => new Set(norm(p.pr).split(' ')).forEach(t => { TDF[t] = (TDF[t] || 0) + 1; }));
const PROJ = D.P.map((p, i) => { const toks = [...new Set(norm(p.pr).split(' ').filter(t => t.length > 2 && !['del', 'las', 'los'].includes(t)))]; return { p, i, toks }; });
const CDF = {}; D.CL.forEach(c => new Set(norm(c.n.replace(/\(.*\)/, '')).split(' ')).forEach(t => { CDF[t] = (CDF[t] || 0) + 1; }));
const CLI = D.CL.map(c => { const toks = norm(c.n.replace(/\(.*\)/, '')).split(' ').filter(t => t.length > 1); return { c, toks }; });
const ALIAS = { // palabra clave → nombre de cliente o proyecto
  rac: 'rent a center', shine: 'shine', daltile: 'grupo daltile', marazzi: 'marazzi', allegion: 'allegion', fanosa: 'fanosa', novocast: 'novocast', parker: 'parker', citi: 'citi', metalsa: 'metalsa',
};
const SKILLS = D.H.map(h => ({ h, tec: norm(h.tec), phrase: norm(h.d), short: T.skName(h.cod), sn: norm(T.skName(h.cod)) }));
const TECW = { ebs: 'oracle ebs', cloud: 'oracle fusion cloud', fusion: 'oracle fusion cloud', plataforma: 'plataformas tecnologicas', plataformas: 'plataformas tecnologicas', idiomas: 'idiomas', certificaciones: 'certificaciones', otros: 'otros' };
const ROLES = D.R.map(r => ({ r, toks: norm(r.n).split(' ').filter(t => t.length > 2) }));
const DEPTS = D.DP.map(d => ({ d, toks: norm(d.n).split(' ').filter(t => t.length > 2) }));
const IND = O.IND;
const INDKEY = IND.map(i => ({ i, n: norm(i.t) }));
const E_BRANDS = [...new Set(D.E.map(e => e.marca).filter(Boolean))];
const A_BY = {}; D.A.forEach(a => { (A_BY[a.id] = A_BY[a.id] || []).push(a); });
const EQ_BY = {}; D.E.forEach(e => { if (e.rid) (EQ_BY[e.rid] = EQ_BY[e.rid] || []).push(e); });
const nBanca = ACT.length - O.conAsg;

/* ---------------- búsqueda de entidades ---------------- */
function qTokens(qn) { return qn.split(' ').filter(t => t.length > 2 && !STOP.has(t)); }
function findPeople(qn, toks) {
  const m = qn.match(/\botc\s?0*(\d{1,3})\b/);
  if (m) { const id = 'OTC' + String(m[1]).padStart(3, '0'); if (ppl[id]) return { list: [ppl[id]], exact: true }; }
  const qt = toks.filter(t => !DOMAIN.has(t) && t !== 'perez');
  if (!qt.length) return { list: [] };
  const sc = PERSONS.map(x => { let hit = 0, w = 0; x.key.forEach(k => { let best = 0; qt.forEach(t => { best = Math.max(best, tokMatch(k, t)); }); if (best) { hit++; w += best; } }); return { p: x.p, hit, w, n: x.key.length }; }).filter(x => x.hit > 0);
  if (!sc.length) return { list: [] };
  sc.sort((a, b) => b.hit - a.hit || b.w - a.w);
  const top = sc[0];
  if (top.hit >= 2) { const L = sc.filter(x => x.hit === top.hit && x.w >= top.w - .01).map(x => x.p); return { list: L, exact: L.length === 1 }; }
  return { list: sc.filter(x => x.hit === 1 && x.w >= top.w - .01).map(x => x.p), single: true };
}
function findProjects(qn, toks) {
  const found = [];
  PROJ.forEach(x => {
    let hit = 0, strong = 0; x.toks.forEach(k => { let b = 0; toks.forEach(t => { b = Math.max(b, tokMatch(k, t)); }); if (b) { hit++; if (!['soporte', 'asignacion', 'oracle', 'ebs'].includes(k) && !DOMAIN.has(k)) strong++; } });
    const al = Object.entries(ALIAS).some(([k, v]) => qn.includes(k) && norm(x.p.cl).includes(norm(v).split(' ')[0]) && (norm(x.p.pr).includes(norm(v)) || x.p.cl.toLowerCase().includes(v.split(' ')[0])));
    const score = hit / x.toks.length;
    const dist = x.toks.some(k => TDF[k] === 1 && k.length >= 5 && !DOMAIN.has(k) && toks.some(t => tokMatch(k, t) === 1));
    if ((strong >= 1 && (score >= .5 || dist)) || (hit === x.toks.length && hit >= 2 && x.toks.length <= 4) || (hit === x.toks.length && hit >= 2)) found.push({ x, score: score + strong * .01 });
  });
  found.sort((a, b) => b.score - a.score);
  return found.length ? found.filter(f => f.score >= found[0].score - .001).map(f => f.x.p) : [];
}
function findClients(qn, toks) {
  const found = [];
  CLI.forEach(x => {
    let hit = 0; x.toks.forEach(k => { let b = 0; toks.forEach(t => { b = Math.max(b, tokMatch(k, t)); }); if (b) hit++; });
    const al = (qn.includes(' rac ') || /^rac\b|\brac$/.test(qn)) && x.c.n.startsWith('Rent');
    const dist = x.toks.some(k => CDF[k] === 1 && k.length >= 4 && !['grupo', 'servicios', 'mexico', 'centro', 'center'].includes(k) && toks.some(t => tokMatch(k, t) === 1));
    if (hit >= Math.max(1, Math.ceil(x.toks.length / 2)) || al || dist) found.push({ c: x.c, hit });
  });
  if (/\bgrupo daltile\b|\bdaltile\b/.test(qn)) return CLI.filter(x => x.c.n.startsWith('Grupo')).map(x => x.c);
  return found.map(f => f.c);
}
function findSkills(qn, toks) {
  let tec = null; Object.entries(TECW).forEach(([k, v]) => { if (new RegExp('\\b' + k + '\\b').test(qn)) tec = v; });
  const out = [];
  SKILLS.forEach(s => {
    const ph = s.phrase; if (!ph) return;
    const re = new RegExp('(^| )' + ph.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( |$)');
    const short = ph.length <= 2;
    if (re.test(qn) && (!short || tec || /habilidad|skill|nivel|sabe|domina|experto|avanzado|conoce|tiene/.test(qn))) out.push(s);
  });
  if (!out.length && /\boracle ebs\b|\bebs\b/.test(qn)) { const s = SKILLS.find(s => s.phrase === 'oracle ebs' && s.tec === 'oracle ebs'); if (s) out.push(s); }
  if (!out.length && /\bingles\b|\bidioma/.test(qn)) { const s = SKILLS.find(s => s.phrase.includes('ingles')); if (s) out.push(s); }
  if (!out.length && /\bcertific/.test(qn)) { const s = SKILLS.find(s => s.phrase.includes('certificado')); if (s) out.push(s); }
  if (!out.length && tec && /sabe|saben|domina|dominan|experto|expertos|conoce|nivel|habilidad/.test(qn)) return SKILLS.filter(s => s.tec === tec);
  let res = out; if (tec && out.length > 1) { const f = out.filter(s => s.tec === tec); if (f.length) res = f; }
  const seen = new Set(); return res.filter(s => !seen.has(s.h.cod) && seen.add(s.h.cod));
}
function findRole(qn, toks) {
  const t = toks.filter(x => !DOMAIN.has(x) || ['consultor', 'funcional', 'tecnico', 'cloud', 'ebs', 'oracle', 'senior', 'junior', 'analista', 'gerente', 'director'].includes(x));
  if (t.length < 2) return null;
  let best = null, bs = 0; ROLES.forEach(x => { const h = x.toks.filter(k => t.includes(k)).length; const sc = h / x.toks.length; if (h >= 3 && sc > bs && sc >= .7) { bs = sc; best = x.r; } });
  return best;
}
function findDept(qn, toks) { let best = null, bs = 0; DEPTS.forEach(x => { const h = x.toks.filter(k => toks.some(t => tokMatch(k, t))).length; const sc = h / x.toks.length; if (h >= 1 && sc > bs && sc >= .5 && !(x.d.n === 'Ventas' && !/ventas|vendedor/.test(qn))) { bs = sc; best = x.d; } }); return best; }
function findEquip(qn) { const m = qn.match(/\ba\s?0*(\d{1,4})\b/); if (m) { const c = 'A' + String(m[1]).padStart(4, '0'); return D.E.find(e => e.cod === c) || null; } return null; }

/* ---------------- render ---------------- */
const ask = (q, label) => `<a class="ask" data-ask="${esc(q)}">${esc(label || q)}</a>`;
const pn = p => ask('quien es ' + p.id, tcase(p.n));
const pj = p => ask('proyecto ' + p.pr + ' ' + p.cl, p.pr);
const cn = c => ask('cliente ' + c.n, c.n);
const sitTxt = s => ({ P: 'En proyecto', BC: 'En banca de consultoría', BN: 'En banca no consultiva', BS: 'En banca sin puesto', X: 'Baja' }[s] || s);
const sitChip = s => ({ P: 'blue', BC: 'bad', BN: 'or', BS: 'gray', X: 'gray' }[s] || 'gray');
const chip = (c, t) => `<span class="chip c-${c}">${esc(t)}</span>`;
const kv = rows => `<div class="kv">${rows.filter(r => r[1] != null && r[1] !== '').map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>`;
const table = (head, rows, cap) => `<div class="ct"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${cap ? `<div class="fine">${cap}</div>` : ''}`;
const more = (n, shown) => n > shown ? `<div class="fine">Mostrando ${shown} de ${n}.</div>` : '';
const ans = (html, chips, ctx, intent) => ({ html, chips: chips || [], ctx: ctx || {}, intent: intent || 'answer' });
const bold = t => `<b>${t}</b>`;
const num = n => Number(n).toLocaleString('en-US');
const pct1 = (a, b) => (b ? Math.round(a / b * 1000) / 10 : 0) + '%';
function peopleTable(L, extra, max) {
  max = max || 15; const S = L.slice(0, max);
  return table(['Colaborador', 'Puesto', 'Situación'].concat(extra ? [extra[0]] : []), S.map(p => [pn(p), esc(p.pu ? tcase(p.pu) : '—'), chip(sitChip(p.s), sitTxt(p.s))].concat(extra ? [extra[1](p)] : []))) + more(L.length, S.length);
}
const skTop = p => { const L = Object.entries(p.sk || {}).sort((a, b) => b[1] - a[1] || 0); return L; };
const lvl = T.LVN;

/* tarjeta de persona */
function personCard(p) {
  const A = A_BY[p.id] || [], E = EQ_BY[p.id] || [], sk = skTop(p), top = sk.filter(x => x[1] >= 3).slice(0, 6);
  return `<div class="pc"><div class="pc-h"><span class="av">${esc(tcase(p.n).split(' ').map(w => w[0]).slice(0, 2).join(''))}</span><div><b>${esc(tcase(p.n))}</b><div class="fine">${p.id} · ${esc(p.dep || 'Sin departamento')}</div></div>${chip(p.act ? 'ok' : 'bad', p.act ? 'Activo' : 'Baja')}</div>
  ${kv([['Puesto', p.pu ? esc(tcase(p.pu)) : '<span class="muted">Sin puesto registrado</span>'], ['Situación', chip(sitChip(p.s), sitTxt(p.s))], ['Antigüedad', p.ant != null ? p.ant + ' años' : ''], ['Ingreso', p.fi], ['Baja', p.bf], ['Expediente', p.d + ' de 7 documentos'], ['Equipos', (E.length ? E.map(e => e.cod).join(', ') : 'Ninguno')], ['Habilidades evaluadas', p.hab ? p.hab + (p.hp ? ' (matriz confiable)' : ' (pocas)') : 'Ninguna']])}
  ${A.length ? `<div class="fine" style="margin-top:6px">Asignaciones</div>${A.map(a => `<div class="li">${pj({ pr: a.pr, cl: a.cl })} <span class="fine">· ${esc(a.cl)} · ${a.fin === 'Indefinido' ? 'sin fecha de fin' : 'fin ' + a.fin}${a.ev === 'VENCIDA' ? ' · vencida' : ''}</span></div>`).join('')}` : (p.act ? '<div class="fine" style="margin-top:6px">Sin asignación registrada.</div>' : '')}
  ${top.length ? `<div class="fine" style="margin-top:6px">Habilidades fuertes</div><div>${top.map(([c, l]) => `<span class="chip pill ${l === 4 ? 'c-ok' : 'c-blue'}">${esc(T.skName(c))} · ${lvl[l]}</span>`).join(' ')}</div>` : ''}</div>`;
}
function projectCard(p) {
  const i = D.P.indexOf(p), prof = T.profileFor(p), pe = D.A.filter(a => a.pr === p.pr && a.cl.toUpperCase().slice(0, 5) === p.cl.toUpperCase().slice(0, 5)).map(a => ppl[a.id]);
  const st = p.v ? chip('bad', 'Vencido') : p.est === 'EN CURSO' ? (p.sp ? chip('bad', 'Sin personal') : chip('ok', 'Con personal')) : chip('gray', 'Por iniciar');
  return `<div class="pc"><div class="pc-h"><span class="av" style="background:#111">P</span><div><b>${esc(p.pr)}</b><div class="fine">${cn({ n: p.cl })}${p.ind ? ' · ' + esc(p.ind) : ''}</div></div>${st}</div>
  ${kv([['Estatus', p.est === 'EN CURSO' ? 'En curso' : 'Por iniciar'], ['PM de OTC', p.pm ? esc(p.pm) : '<span style="color:var(--bad)">Sin PM</span>'], ['Fecha de fin', p.fin ? p.fin + (p.dd != null ? ` (${p.dd < 0 ? 'hace ' + -p.dd : 'en ' + p.dd} días)` : '') : 'Sin fecha'], ['Personas', pe.length], ['Costo mensual', p.cm ? mon(p.cm) : '$0'], ['Tipo', p.com ? 'Comodín (asignación indefinida)' : 'Proyecto']])}
  ${pe.length ? `<div class="fine" style="margin-top:6px">Equipo</div><div>${pe.slice(0, 12).map(x => pn(x)).join(', ')}${pe.length > 12 ? ` y ${pe.length - 12} más` : ''}</div>` : `<div class="fine" style="margin-top:6px">Perfil sugerido: ${esc(prof.name)}</div>`}</div>`;
}
function clientCard(c) {
  const L = D.P.filter(p => p.cl.toUpperCase().slice(0, 5) === c.n.toUpperCase().slice(0, 5)), n = L.reduce((s, p) => s + p.n, 0);
  return `<div class="pc"><div class="pc-h"><span class="av" style="background:#111">C</span><div><b>${esc(c.n)}</b><div class="fine">${c.cod} · ${esc(c.ind)}</div></div>${chip('ok', c.est || 'Activo')}</div>
  ${kv([['Proyectos', L.length], ['Personas asignadas', n], ['Costo mensual', mon(L.reduce((s, p) => s + p.cm, 0))]])}
  ${table(['Proyecto', 'Estatus', 'Personas'], L.map(p => [pj(p), p.v ? chip('bad', 'Vencido') : p.est === 'EN CURSO' ? chip(p.sp ? 'bad' : 'ok', p.sp ? 'Sin personal' : 'Con personal') : chip('gray', 'Por iniciar'), p.n]))}</div>`;
}
function equipCard(e) {
  return `<div class="pc"><div class="pc-h"><span class="av" style="background:#111">${e.cod.slice(-2)}</span><div><b>${e.cod}</b><div class="fine">${esc(e.desc)} · ${esc(tcase(e.tipo))}</div></div>${chip(e.rec ? 'bad' : e.sit === 'EN USO' ? 'ok' : 'blue', e.rec ? 'Por recuperar' : tcase(e.sit))}</div>
  ${kv([['Marca y modelo', esc(e.marca + ' ' + e.modelo)], ['Responsable', e.resp ? pn(ppl[e.rid]) : 'Sin responsable (bodega)'], ['Costo', e.cd ? 'Sin costo registrado' : mon(e.costo)]])}</div>`;
}
const indCard = i => `<div class="pc"><div class="pc-h"><span class="av" style="background:${i.st === 'bad' ? 'var(--bad)' : i.st === 'warn' ? '#d97706' : 'var(--ok)'}">${i.st === 'bad' ? '!' : i.st === 'warn' ? '~' : '✓'}</span><div><b>${esc(i.t)}</b><div class="fine">${esc(i.mt)}</div></div>${chip(i.st, O.STL[i.st])}</div>
  ${kv([['Valor hoy', `<span style="font-size:1.1rem">${esc(i.v)}</span>`], ['Fórmula', esc(i.f)], ['Detalle', esc(i.n)]])}</div>`;

/* ---------------- manejadores ---------------- */
const has = (q, re) => re.test(q);
const PRIV = /sueldo|salario|gana\b|cobra|paga|quincena|nomina de|curp|rfc|nss|seguro social|telefono|celular|correo|email|mail|direccion|domicilio|contrasena|password|clave|cumpleanos|fecha de nacimiento|beneficiario|imss|infonavit|medic|enfermedad/;
const H = {};
H.privacy = e => ans(`<p>No comparto datos sensibles como sueldos individuales, contactos, documentos personales o contraseñas. Sí puedo darte ${ask('quien es ' + (e.person ? e.person.id : 'OTC004'), 'el perfil laboral')}, sus habilidades, asignaciones, equipos y datos agregados de nómina (por ejemplo ${ask('cuanto cuesta la banca', 'cuánto cuesta la banca')}).</p>`, ['cuanto cuesta la banca', 'costo por hora promedio'], {}, 'privacy');
H.greet = () => ans(`<p>¡Hola! Soy el asistente del ERP de OT Consulting. Puedes preguntarme por una persona, un proyecto, un cliente, la banca, equipos, habilidades, bajas o los indicadores. Por ejemplo:</p>`, ['quien esta en banca con DBA', 'resumen de indicadores', 'proyectos sin personal', 'quien queda libre en 90 dias'], {}, 'greet');
H.thanks = () => ans('<p>Con gusto. Si quieres, pregúntame otra cosa o escribe <b>ayuda</b> para ver todo lo que sé hacer.</p>', ['ayuda', 'resumen de indicadores'], {}, 'thanks');
H.help = () => ans(`<p>Esto es lo que puedo contestar con los datos del ERP (corte 17-nov-2026):</p>
  <div class="hl"><b>Personas</b> · “quién es Abraham”, “¿dónde trabaja OTC014?”, “habilidades de Claudio”, “equipos de Ana Laura”, “expediente de Karla”, “compara a Claudio y Gabriel”<br>
  <b>Proyectos y clientes</b> · “proyectos sin personal”, “quién está en Marazzi”, “¿cuándo termina Migración eBS?”, “proyectos de Metalsa”, “qué cliente tiene más gente”<br>
  <b>Banca y utilización</b> · “cuántos están en banca”, “banca de consultoría”, “cuánto cuesta la banca”, “quién queda libre en 60 días”, “¿y si coloco 10 personas?”<br>
  <b>Indicadores</b> · “resumen de indicadores”, “qué indicadores están fuera de meta”, “fórmula de la utilización”<br>
  <b>Habilidades</b> · “quién sabe DBA”, “expertos en PLSQL”, “habilidades sin experto”, “cobertura de Cloud GL”<br>
  <b>Equipos</b> · “equipos por recuperar”, “equipos sin costo”, “inversión en equipos”, “A0010”, “equipos Dell”<br>
  <b>Bajas, roles, departamentos, nómina</b> · “cuántas bajas hay”, “bajas sin fecha”, “cuántos seniors”, “personas de Ventas”, “nómina total”<br>
  <b>Staffing</b> · “quién puede cubrir Fanosa”, “candidatos para CITI”<br>
  <b>CRM y ventas</b> · “cuánto se espera vender”, “¿hay gente para las ventas del CRM?”, “oportunidades de Metalsa”, “cómo conecto el CRM por API”, “qué es el CRM de muestra”, “qué trajo la última sincronización”<br>
  <b>Conclusiones</b> · “cuál es la conclusión”, “pregunta P3”, “las 11 preguntas”, “plan de acción”, “limitaciones del análisis”<br>
  <b>Alertas e historial</b> · “qué hay urgente esta semana”, “cómo activo las alertas”, “qué mejoró desde el mes pasado”<br>
  <b>La página</b> · “qué hay de nuevo”, “qué módulos hay”, “por dónde empiezo”, “cargar archivos”, “qué es BI”, “costo por hora”</div>
  <p class="fine">Entiendo nombres aunque estén mal escritos. No contesto sobre sueldos individuales ni datos personales.</p>`, ['quien esta en banca', 'proyectos sin personal', 'resumen de indicadores', 'habilidades sin experto'], {}, 'help');
H.ambiguous = e => ans(`<p>Encontré varias personas que coinciden. ¿Cuál quieres?</p><div class="chips2">${e.people.slice(0, 8).map(p => `<a class="ask chipx" data-ask="${esc('quien es ' + p.id + (e.suffix ? ' ' + e.suffix : ''))}">${esc(tcase(p.n))}</a>`).join('')}</div>${more(e.people.length, 8)}`, [], {}, 'ambiguous');

/* ---- personas ---- */
H.person = e => {
  const p = e.person, q = e.qn, ctx = { person: p }, A = A_BY[p.id] || [], E = EQ_BY[p.id] || [], sk = skTop(p);
  const ch = ['habilidades de ' + p.id, 'equipos de ' + p.id, 'donde trabaja ' + p.id, 'expediente de ' + p.id];
  if (has(q, /compar/)) return H.person_card(e);
  if (has(q, /habilidad|skill|sabe\b|domina|conoce|dominio|expert|nivel|fuerte|tecnolog|especialidad|en que es bueno|que sabe|stack/)) {
    if (!sk.length) return ans(`<p>${pn(p)} no tiene habilidades evaluadas en la matriz.</p>`, ch, ctx, 'p_skills');
    const by = { 4: [], 3: [], 2: [], 1: [] }; sk.forEach(([c, l]) => by[l].push(T.skName(c)));
    return ans(`<p>${pn(p)} tiene <b>${sk.length}</b> habilidades evaluadas ${p.hp ? '(matriz confiable)' : '(pocas: matriz poco confiable)'}.</p>${[4, 3, 2, 1].filter(l => by[l].length).map(l => `<div class="li"><b>${lvl[l]}</b> (${by[l].length}): ${by[l].slice(0, 14).map(esc).join(', ')}${by[l].length > 14 ? '…' : ''}</div>`).join('')}`, ch, ctx, 'p_skills');
  }
  if (has(q, /equipo|laptop|computadora|compu|dispositivo|activo|maquina|portatil/)) return ans(E.length ? `<p>${pn(p)} tiene ${E.length} equipo(s):</p>${table(['Código', 'Equipo', 'Situación'], E.map(x => [ask(x.cod, x.cod), esc(x.marca + ' ' + x.modelo), chip(x.rec ? 'bad' : 'ok', x.rec ? 'Por recuperar' : tcase(x.sit))]))}` : `<p>${pn(p)} no tiene equipos registrados a su nombre.</p>`, ch, ctx, 'p_equipos');
  if (has(q, /expediente|document|contrato|papeles|docs|archivo/)) return ans(`<p>El expediente básico de ${pn(p)} tiene <b>${p.d} de 7</b> documentos ${p.d === 7 ? chip('ok', 'Completo') : chip(p.d >= 4 ? 'warn' : 'bad', 'Incompleto')}.</p><div class="meter-line"><i style="width:${p.d / 7 * 100}%"></i></div><div class="fine">Son 7 documentos básicos: acta, INE, CURP, constancia fiscal, NSS, comprobante de domicilio y banco.</div>`, ch, ctx, 'p_exp');
  if (has(q, /antigued|cuanto (tiempo )?lleva|cuando (entro|ingreso|empezo|se incorporo|llego)|ingreso|incorpor|fecha de alta|anos (en|de)|desde cuando/)) return ans(p.ant != null ? `<p>${pn(p)} ingresó el <b>${p.fi}</b>: lleva <b>${p.ant} años</b> en OT Consulting${p.act ? '' : ' (hasta su baja)'}.</p>` : `<p>No hay fecha de ingreso registrada para ${pn(p)}.</p>`, ch, ctx, 'p_ant');
  if (has(q, /banca|disponible|libre|bench|ocupad|sin asignacion|sin proyecto/)) return ans(p.act ? `<p>${pn(p)}: ${chip(sitChip(p.s), sitTxt(p.s))}${p.s !== 'P' ? ' · no tiene asignación registrada.' : ' · tiene asignación vigente.'}</p>` : `<p>${pn(p)} es baja, no cuenta como banca.</p>`, ch, ctx, 'p_banca');
  if (has(q, /donde|proyecto|cliente|asignad|trabaja|asignacion|termina|vence|fin de|rol asignado|en que esta/)) return ans(A.length ? `<p>${pn(p)} tiene ${A.length} asignación(es):</p>${table(['Proyecto', 'Rol', 'Inicio', 'Fin'], A.map(a => [pj({ pr: a.pr, cl: a.cl }) + `<div class="fine">${esc(a.cl)}</div>`, a.rol ? esc(tcase(a.rol)) : chip('warn', 'Rol por definir'), a.ini === '1990-01-01' ? chip('warn', '01/01/1990 (relleno)') : a.ini, a.fin === 'Indefinido' ? 'Indefinido' : a.fin + (a.ev === 'VENCIDA' ? ' · vencida' : '')]))}` : `<p>${pn(p)} no tiene asignaciones registradas${p.act ? ': está en banca.' : ' (es baja).'}</p>`, ch, ctx, 'p_donde');
  if (has(q, /puesto|\brol\b|que hace|cargo|departamento|depto|area|posicion|funcion/)) return ans(`<p>${pn(p)}: ${p.pu ? bold(esc(tcase(p.pu))) : 'sin puesto registrado'} · departamento ${esc(p.dep || 'sin asignar')}.</p>`, ch, ctx, 'p_puesto');
  if (has(q, /estatus|activo|baja\b|sigue|ya no|renuncio|salio|dado de baja/)) return ans(`<p>${pn(p)} está ${p.act ? chip('ok', 'Activo') : chip('bad', 'de baja' + (p.bf ? ' desde ' + p.bf : ' (sin fecha registrada)'))}.</p>`, ch, ctx, 'p_estatus');
  return H.person_card(e);
};
H.person_card = e => ans(personCard(e.person), ['habilidades de ' + e.person.id, 'equipos de ' + e.person.id, 'donde trabaja ' + e.person.id, 'expediente de ' + e.person.id], { person: e.person }, 'p_card');
H.compare = e => {
  const [a, b] = e.people, ids = new Set([...Object.keys(a.sk || {}), ...Object.keys(b.sk || {})]);
  const rows = [...ids].map(c => [c, a.sk[c] || 0, b.sk[c] || 0]).filter(r => Math.max(r[1], r[2]) >= 3).sort((x, y) => Math.max(y[1], y[2]) - Math.max(x[1], x[2])).slice(0, 12);
  return ans(`<p>Comparación de ${pn(a)} y ${pn(b)}:</p>${kv([['Puesto', esc(tcase(a.pu || '—')) + ' / ' + esc(tcase(b.pu || '—'))], ['Situación', sitTxt(a.s) + ' / ' + sitTxt(b.s)], ['Antigüedad', (a.ant ?? '—') + ' / ' + (b.ant ?? '—') + ' años'], ['Habilidades evaluadas', a.hab + ' / ' + b.hab]])}${table(['Habilidad', tcase(a.n).split(' ')[0], tcase(b.n).split(' ')[0]], rows.map(r => [esc(T.skName(r[0])), r[1] ? lvl[r[1]] : '—', r[2] ? lvl[r[2]] : '—']), 'Solo habilidades en nivel Avanzado o Experto de alguno de los dos.')}`, [], { person: a }, 'compare');
};

/* ---- proyectos ---- */
H.project = e => {
  const p = e.projects[0], q = e.qn, ctx = { project: p, client: D.CL.find(c => c.n.toUpperCase().slice(0, 5) === p.cl.toUpperCase().slice(0, 5)) };
  const pe = D.A.filter(a => a.pr === p.pr && a.cl.toUpperCase().slice(0, 5) === p.cl.toUpperCase().slice(0, 5));
  const ch = ['quien esta en ' + p.pr, 'candidatos para ' + p.pr, 'cuando termina ' + p.pr, 'costo de ' + p.pr];
  if (has(q, /candidato|quien (puede|podria|deberia|sirve|conviene)|sugier|recomiend|staff|cubrir|vacante|perfil|asignar a|poner en|meter a/)) return H.staff(e);
  if (has(q, /\bpm\b|responsable|lider|gerente|jefe|encargado/)) return ans(`<p>PM de ${pj(p)}: ${p.pm ? bold(esc(p.pm)) : chip('bad', 'sin PM de OTC')}.</p>`, ch, ctx, 'pr_pm');
  if (has(q, /quien|quienes|personal|gente|integrantes|personas|equipo|asignad|trabaja|participa|consultores|cuantos/)) return ans(pe.length ? `<p>En ${pj(p)} hay <b>${pe.length}</b> persona(s):</p>${table(['Colaborador', 'Rol', 'Fin'], pe.slice(0, 25).map(a => [pn(ppl[a.id]), a.rol ? esc(tcase(a.rol)) : chip('warn', 'Rol por definir'), a.fin]))}${more(pe.length, 25)}` : `<p>${pj(p)} ${chip('bad', 'no tiene personal asignado')}. ${ask('candidatos para ' + p.pr, 'Ver candidatos de la banca')}.</p>`, ch, ctx, 'pr_people');
  if (has(q, /\bpm\b|responsable|lider|gerente|jefe|encargado/)) return ans(`<p>PM de ${pj(p)}: ${p.pm ? bold(esc(p.pm)) : chip('bad', 'sin PM de OTC')}.</p>`, ch, ctx, 'pr_pm');
  if (has(q, /termina|vence|acaba|fecha|fin\b|cuando|duracion|vencid/)) return ans(p.fin ? `<p>${pj(p)} termina el <b>${p.fin}</b>${p.dd != null ? (p.dd < 0 ? ` y ${chip('bad', 'venció hace ' + -p.dd + ' días')}` : ` (en ${p.dd} días)`) : ''}.</p>` : `<p>${pj(p)} no tiene fecha de fin registrada.</p>`, ch, ctx, 'pr_fin');
  if (has(q, /cuesta|costo|presupuesto|nomina|inversion|margen/)) return ans(`<p>El costo mensual de personal en ${pj(p)} es <b>${p.cm ? mon(p.cm) : '$0'}</b> (${p.n} personas).</p>`, ch, ctx, 'pr_cost');
  return ans(projectCard(p), ch, ctx, 'pr_card');
};
H.client = e => {
  const c = e.clients[0], q = e.qn, ctx = { client: c }, L = D.P.filter(p => p.cl.toUpperCase().slice(0, 5) === c.n.toUpperCase().slice(0, 5));
  const ids = D.A.filter(a => a.cl.toUpperCase().slice(0, 5) === c.n.toUpperCase().slice(0, 5)).map(a => a.id), uniq = [...new Set(ids)];
  const ch = ['proyectos de ' + c.n, 'personas en ' + c.n, 'costo de ' + c.n];
  if (has(q, /quien|quienes|personas|gente|equipo|consultores|asignad|cuantos|personal/)) return ans(uniq.length ? `<p>En ${cn(c)} hay <b>${uniq.length}</b> persona(s):</p>${peopleTable(uniq.map(i => ppl[i]), null, 25)}` : `<p>${cn(c)} no tiene personas asignadas.</p>`, ch, ctx, 'cl_people');
  if (has(q, /proyecto/)) return ans(`<p>${cn(c)} tiene <b>${L.length}</b> proyecto(s):</p>${table(['Proyecto', 'Estatus', 'Personas', 'PM'], L.map(p => [pj(p), p.v ? chip('bad', 'Vencido') : p.est === 'EN CURSO' ? chip(p.sp ? 'bad' : 'ok', p.sp ? 'Sin personal' : 'Con personal') : chip('gray', 'Por iniciar'), p.n, p.pm ? esc(p.pm) : chip('warn', 'Sin PM')]))}`, ch, ctx, 'cl_proj');
  if (has(q, /cuesta|costo|nomina|inversion/)) return ans(`<p>El costo mensual del personal asignado a ${cn(c)} es <b>${mon(L.reduce((s, p) => s + p.cm, 0))}</b> (${uniq.length} personas).</p>`, ch, ctx, 'cl_cost');
  if (has(q, /industria|giro|sector/)) return ans(`<p>${cn(c)} es del sector <b>${esc(c.ind)}</b>.</p>`, ch, ctx, 'cl_ind');
  return ans(clientCard(c), ch, ctx, 'cl_card');
};
H.staff = e => {
  const p = e.projects[0] || (e.ctx && e.ctx.project); if (!p) return H.fallback(e);
  const prof = T.profileFor(p), pool = ACT.filter(c => c.s !== 'P').map(c => ppl[c.id]), rk = T.rank(prof.req, 3, pool).slice(0, 5);
  return ans(`<p>Para ${pj(p)} (perfil: <b>${esc(prof.name)}</b>: ${prof.req.map(c => esc(T.skName(c))).join(', ')}), estos son los mejores candidatos de la banca:</p>${rk.map((r, i) => `<div class="cand"><div class="cand-h"><span class="rank">${i + 1}</span><div>${pn(r.p)}<div class="fine">${esc(tcase(r.p.pu || 'Sin puesto'))}</div></div><div class="score">${Math.round(r.sc)}%</div></div><p class="why">${esc(T.why(r, 3))}</p></div>`).join('')}<div class="fine">Más detalle en ${ask('abrir staffing', 'el Asistente de staffing')}.</div>`, ['proyectos sin personal', 'quien esta en banca'], { project: p }, 'staff');
};
H.skillStaff = e => { // "quién de la banca sirve para DBA"
  const s = e.skills[0]; const pool = ACT.filter(c => c.s !== 'P').map(c => ppl[c.id]), rk = T.rank(e.skills.map(x => x.h.cod), 3, pool).filter(r => r.ok).slice(0, 8);
  return ans(rk.length ? `<p>En banca con nivel Avanzado o Experto en ${e.skills.map(x => bold(esc(x.short))).join(', ')}:</p>${table(['Colaborador', 'Nivel', 'Situación'], rk.map(r => [pn(r.p), r.det.map(d => lvl[d.l]).join(' / '), chip(sitChip(r.p.s), sitTxt(r.p.s))]))}` : `<p>Nadie en banca llega a nivel Avanzado en ${e.skills.map(x => esc(x.short)).join(', ')}.</p>`, ['habilidades sin experto', 'proyectos sin personal'], { skill: s }, 'skill_banca');
};

/* ---- listas globales ---- */
const projRow = p => [pj(p), cn({ n: p.cl }), p.v ? chip('bad', 'Vencido') : p.est === 'EN CURSO' ? chip(p.sp ? 'bad' : 'ok', p.sp ? 'Sin personal' : 'Con personal') : chip('gray', 'Por iniciar'), p.n];
const projTable = L => table(['Proyecto', 'Cliente', 'Estatus', 'Personas'], L.map(projRow));
H.proj_list = (e, filter, title, intent) => { const L = D.P.filter(filter); return ans(`<p>${title}: <b>${L.length}</b>.</p>${L.length ? projTable(L) : ''}`, ['proyectos vencidos', 'proyectos sin pm', 'proyectos sin personal', 'costo por proyecto'], {}, intent); };
H.nomina = e => ans(`<p>La nómina activa es <b>${mon(O.nomTot)}</b> al mes. Así se reparte:</p>${table(['Concepto', 'Personas', 'Costo mensual', '% nómina'], ['P', 'BC', 'BN', 'BS'].map(k => [O.SEG[k][0], O.segN(k), mon(O.NOM[k]), pct1(O.NOM[k], O.nomTot)]))}<div class="fine">Solo agregados: los sueldos individuales no se muestran.</div>`, ['cuanto cuesta la banca', 'costo por proyecto', 'costo por hora promedio'], {}, 'nomina');
H.banca = e => {
  const q = e.qn; let L = ACT.filter(c => c.s !== 'P'), t = 'en banca';
  if (/consultor/.test(q)) { L = L.filter(c => c.s === 'BC'); t = 'en banca de consultoría'; } else if (/no consultiv|administrativ|comercial/.test(q)) { L = L.filter(c => c.s === 'BN'); t = 'en banca no consultiva'; } else if (/sin puesto|sin clasificar/.test(q)) { L = L.filter(c => c.s === 'BS'); t = 'en banca sin puesto'; }
  const wantList = /quien|quienes|lista|muestra|nombres|cuales|dame|mostrar/.test(q) || /de (consultoria|no consultiva)/.test(q);
  return ans(`<p>Hay <b>${L.length}</b> personas ${t}${L.length === nBanca ? ` (${pct1(L.length, ACT.length)} de los ${ACT.length} activos)` : ''}.</p>${!/cuant/.test(q) || wantList ? peopleTable(L.map(c => ppl[c.id]), null, 20) : ''}`, ['cuanto cuesta la banca', 'banca de consultoria', 'quien queda libre en 90 dias', 'banca sin puesto'], {}, 'banca');
};
H.banca_cost = e => ans(`<p>La banca cuesta <b>${mon(O.bancaCost)}</b> al mes: <b>${pct1(O.bancaCost, O.nomTot)}</b> de la nómina activa (meta sugerida ≤ 10%).</p>${table(['Tipo de banca', 'Personas', 'Costo mensual'], ['BC', 'BN', 'BS'].map(k => [O.SEG[k][0], O.segN(k), mon(O.NOM[k])]))}<div class="fine">${ask('que pasa si coloco 10 personas', 'Simula colocar 10 personas')}</div>`, ['que pasa si coloco 10 personas', 'banca sin puesto'], {}, 'banca_cost');
H.util = e => ans(`<p>La tasa de utilización es <b>40%</b>: ${O.conAsg} de ${ACT.length} activos trabajan en un proyecto. La meta sugerida es ≥ 85%, así que ${chip('bad', 'está fuera de meta')}.</p><div class="meter-line"><i style="width:40%"></i><u style="left:85%"></u></div><div class="fine">Para llegar a 85% faltan ${Math.ceil(.85 * ACT.length) - O.conAsg} personas por colocar.</div>`, ['quien esta en banca', 'que pasa si coloco 20 personas', 'fórmula de la utilizacion'], {}, 'util');
H.whatif = e => {
  const n = Math.min(+((e.qn.match(/\b(\d{1,2})\b/) || [])[1] || 10), nBanca), avg = O.bancaCost / nBanca, util = (O.conAsg + n) / ACT.length * 100, bc = O.bancaCost - avg * n;
  return ans(`<p>Si colocas a <b>${n}</b> personas de la banca en proyectos (estimado con el costo promedio de la banca):</p>${kv([['Utilización', `40% → <b>${util.toFixed(1)}%</b>`], ['Personas en banca', `${nBanca} → ${nBanca - n}`], ['Costo de la banca', `${mon(O.bancaCost)} → <b>${mon(bc)}</b>`], ['Peso de la banca', `50.9% → <b>${(bc / O.nomTot * 100).toFixed(1)}%</b>`], ['Meta de utilización', util >= 85 ? '<span class="ok">alcanzada</span>' : `faltan ${Math.ceil(.85 * ACT.length) - O.conAsg - n} personas`]])}<div class="fine">Para elegir quién va a dónde usa ${ask('abrir simulador', 'el Simulador')}.</div>`, ['que pasa si coloco 34 personas', 'cuanto cuesta la banca'], {}, 'whatif');
};
H.ind_all = e => { const c = s => IND.filter(i => i.st === s).length; return ans(`<p>Resumen de los 16 indicadores: ${chip('bad', c('bad') + ' fuera de meta')} ${chip('warn', c('warn') + ' en riesgo')} ${chip('ok', c('ok') + ' cerca de la meta')}.</p>${table(['Indicador', 'Hoy', 'Meta', 'Semáforo'], IND.map(i => [ask('indicador ' + i.t, i.t), `<b>${esc(i.v)}</b>`, esc(i.mt.replace('Meta: ', '').replace('Meta ', '')), chip(i.st, O.STL[i.st])]))}`, ['indicadores fuera de meta', 'formula de la utilizacion', 'que es el peso de la banca'], {}, 'ind_all'); };
H.ind_state = (e, st) => { const L = IND.filter(i => i.st === st); return ans(`<p>${L.length} indicador(es) ${O.STL[st].toLowerCase()}:</p>${table(['Indicador', 'Hoy', 'Detalle'], L.map(i => [ask('indicador ' + i.t, i.t), `<b>${esc(i.v)}</b>`, esc(i.n)]))}`, ['resumen de indicadores'], {}, 'ind_' + st); };
H.ind_one = e => { const i = e.ind, q = e.qn; if (has(q, /formula|calcula|como se (mide|obtiene|saca)/)) return ans(`<p>${bold(esc(i.t))} se calcula así:</p><div class="code">${esc(i.f)}</div><p class="fine">${esc(i.n)}</p>`, [], {}, 'ind_formula'); return ans(indCard(i), ['resumen de indicadores', 'formula de ' + i.t], {}, 'ind_card'); };
H.bajas = e => {
  const q = e.qn, sf = BAJ.filter(c => !c.bf), cf = BAJ.filter(c => c.bf);
  if (has(q, /sin fecha/)) return ans(`<p>${sf.length} bajas no tienen fecha registrada (${pct1(sf.length, BAJ.length)}): sin fecha no se puede medir la rotación.</p>${peopleTable(sf.map(c => ppl[c.id]), ['Fecha', () => '—'], 12)}`, ['bajas con fecha', 'rotacion mensual'], {}, 'bajas_sf');
  if (has(q, /con fecha/)) return ans(`<p>${cf.length} bajas tienen fecha registrada.</p>${table(['Colaborador', 'Fecha de baja'], cf.sort((a, b) => b.bf.localeCompare(a.bf)).map(c => [pn(ppl[c.id]), c.bf]))}`, ['bajas sin fecha', 'rotacion mensual'], {}, 'bajas_cf');
  if (has(q, /rotacion|por mes|mensual|cuando|mes/)) return ans(`<p>Rotación mensual con las bajas que tienen fecha:</p>${table(['Mes', 'Bajas', 'Plantilla inicial', 'Rotación'], D2.BM.map(b => [b.m, b.b, b.hc, b.rot + '%']))}<div class="fine">Octubre de 2026 concentra 12 bajas. Las otras ${sf.length} no tienen fecha.</div>`, ['bajas sin fecha', 'bajas por puesto'], {}, 'rotacion');
  if (has(q, /puesto/)) { const g = {}; BAJ.forEach(c => { const k = c.pu ? tcase(c.pu) : 'Sin puesto registrado'; g[k] = (g[k] || 0) + 1; }); return ans(`<p>Bajas por puesto:</p>${table(['Puesto', 'Bajas'], Object.entries(g).sort((a, b) => b[1] - a[1]).map(x => [esc(x[0]), x[1]]))}`, [], {}, 'bajas_puesto'); }
  return ans(`<p>Hay <b>${BAJ.length}</b> bajas registradas (${pct1(BAJ.length, D.C.length)} de ${D.C.length} personas): ${cf.length} con fecha y ${sf.length} sin fecha.</p>${has(q, /quien|lista|cuales|nombres/) ? peopleTable(BAJ.map(c => ppl[c.id]), ['Fecha', c => c.bf || '—'], 20) : ''}`, ['bajas sin fecha', 'rotacion mensual', 'bajas por puesto'], {}, 'bajas');
};
H.equipos = e => {
  const q = e.qn, E = D.E, rec = E.filter(x => x.rec), nc = E.filter(x => x.cd), sr = E.filter(x => !x.rid), tot = E.reduce((s, x) => s + x.costo, 0);
  if (has(q, /sin equipo|sin laptop|no tienen (equipo|laptop)|sin computadora/)) { const L = ACT.map(c => ppl[c.id]).filter(p => !(p.eq && p.eq.length)); return ans(`<p>${L.length} personas activas no tienen equipo a su nombre.</p>${peopleTable(L, null, 15)}`, ['equipos disponibles'], {}, 'eq_sin'); }
  const br = E_BRANDS.find(b => new RegExp('\\b' + b.toLowerCase() + '\\b').test(q));
  if (br) { const L = E.filter(x => x.marca === br); return ans(`<p>Hay <b>${L.length}</b> equipos ${esc(br)} (${pct1(L.length, E.length)}).</p>${table(['Código', 'Modelo', 'Responsable'], L.slice(0, 15).map(x => [ask(x.cod, x.cod), esc(x.modelo), x.resp ? pn(ppl[x.rid]) : 'Sin responsable']))}${more(L.length, 15)}`, ['equipos por recuperar', 'inversion en equipos'], {}, 'eq_marca'); }
  if (has(q, /recuper|devol|a nombre de (una )?baja|pendiente/)) return ans(`<p>${rec.length} equipos están a nombre de una baja y siguen sin devolverse (valor conocido ${mon(rec.reduce((s, x) => s + x.costo, 0))}):</p>${table(['Código', 'Equipo', 'Responsable (baja)'], rec.map(x => [ask(x.cod, x.cod), esc(x.marca + ' ' + x.modelo), pn(ppl[x.rid])]))}`, ['equipos sin costo', 'equipos disponibles'], {}, 'eq_rec');
  if (has(q, /sin costo|costo desconocido|sin factura|costo 0/)) return ans(`<p>${nc.length} de ${E.length} equipos (${pct1(nc.length, E.length)}) no tienen costo registrado. Hoy se guardan como $0 y la inversión queda subestimada.</p>`, ['inversion en equipos', 'equipos por recuperar'], {}, 'eq_sc');
  if (has(q, /inversion|cuesta|costo total|valor|cuanto valen|gastado/)) return ans(`<p>La inversión registrada en equipos es <b>${mon(tot)}</b> (${E.length - nc.length} equipos con costo; ${nc.length} sin costo registrado).</p>`, ['equipos sin costo', 'equipos por marca'], {}, 'eq_inv');
  if (has(q, /disponible|bodega|sin responsable|sin asignar|libres|sin dueno/)) return ans(`<p>${sr.length} equipos no tienen responsable (bodega o por localizar):</p>${table(['Código', 'Equipo', 'Situación'], sr.slice(0, 15).map(x => [ask(x.cod, x.cod), esc(x.marca + ' ' + x.modelo), tcase(x.sit)]))}${more(sr.length, 15)}`, ['equipos por recuperar', 'inversion en equipos'], {}, 'eq_disp');
  if (has(q, /marca/)) { const g = {}; E.forEach(x => { g[x.marca] = (g[x.marca] || 0) + 1; }); return ans(`<p>Equipos por marca:</p>${table(['Marca', 'Equipos'], Object.entries(g).sort((a, b) => b[1] - a[1]).map(x => [ask('equipos ' + x[0], x[0]), x[1]]))}`, [], {}, 'eq_marcas'); }
  const sit = {}; E.forEach(x => { sit[x.sit] = (sit[x.sit] || 0) + 1; });
  return ans(`<p>OT Consulting tiene <b>${E.length}</b> equipos de cómputo (inversión registrada ${mon(tot)}).</p>${table(['Situación', 'Equipos'], Object.entries(sit).map(x => [tcase(x[0]), x[1]]))}`, ['equipos por recuperar', 'equipos sin costo', 'equipos por marca', 'inversion en equipos'], {}, 'eq');
};
H.equip_one = e => ans(equipCard(e.equipo), ['equipos por recuperar'], {}, 'eq_one');
H.hab_who = e => {
  const sk = e.skills, q = e.qn, min = /experto|expertos|nivel 4/.test(q) ? 4 : /intermedi/.test(q) ? 2 : 3, inBanca = /banca|libre|disponible/.test(q);
  const rows = ACT.map(c => ppl[c.id]).filter(p => (!inBanca || p.s !== 'P')).map(p => ({ p, l: Math.max(...sk.map(s => (p.sk || {})[s.h.cod] || 0)) })).filter(x => x.l >= min).sort((a, b) => b.l - a.l);
  const skT = sk.length > 4 ? bold('cualquier habilidad de ' + esc(sk[0].h.tec)) : sk.map(s => bold(esc(s.short))).join(', ');
  return ans(`<p>${rows.length} persona(s) activas ${inBanca ? 'en banca ' : ''}con nivel ${lvl[min]} o más en ${skT}:</p>${rows.length ? table(['Colaborador', 'Nivel', 'Situación'], rows.slice(0, 15).map(x => [pn(x.p), lvl[x.l], chip(sitChip(x.p.s), sitTxt(x.p.s))])) + more(rows.length, 15) : ''}`, [sk[0] ? 'cobertura de ' + sk[0].short : 'habilidades sin experto', 'habilidades sin experto'], { skill: sk[0] }, 'hab_who');
};
H.hab_cov = e => ans(`<p>Cobertura de ${e.skills.slice(0, 6).map(s => bold(esc(s.short))).join(', ')}:</p>${table(['Habilidad', 'Evaluados', 'Avanzado o Experto', 'Expertos', 'Estado'], e.skills.slice(0, 6).map(s => [esc(s.short), s.h.ev, s.h.a, s.h.x, s.h.a === 0 ? chip('bad', 'Sin cobertura') : s.h.a < 2 ? chip('warn', 'Bajo el mínimo') : chip('ok', 'Cubierta')]))}<div class="fine">Mínimo sugerido: 2 personas activas en nivel Avanzado o Experto.</div>`, ['quien sabe ' + e.skills[0].short], { skill: e.skills[0] }, 'hab_cov');
H.hab_global = (e, kind) => {
  const Hh = D.H, zero = Hh.filter(h => h.a === 0), low = Hh.filter(h => h.a < 2);
  if (kind === 'zero') return ans(`<p>${zero.length} habilidades no tienen ningún experto activo:</p>${table(['Habilidad', 'Tecnología', 'Evaluados'], zero.map(h => [esc(T.skName(h.cod)), esc(h.tec), h.ev]))}`, ['habilidades con poca cobertura', 'mejor cubiertas'], {}, 'hab_zero');
  if (kind === 'low') return ans(`<p>${low.length} habilidades tienen menos de 2 personas activas en nivel Avanzado o Experto:</p>${table(['Habilidad', 'Personas', 'Estado'], low.map(h => [esc(T.skName(h.cod)), h.a, h.a === 0 ? chip('bad', 'Nadie') : chip('warn', 'Solo una')]))}`, ['habilidades sin experto'], {}, 'hab_low');
  if (kind === 'top') { const t = Hh.slice().sort((a, b) => b.a - a.a).slice(0, 10); return ans(`<p>Las 10 habilidades mejor cubiertas:</p>${table(['Habilidad', 'Avanzado o Experto'], t.map(h => [esc(T.skName(h.cod)), h.a]))}`, ['habilidades sin experto'], {}, 'hab_top'); }
  return ans(`<p>El catálogo tiene <b>${Hh.length}</b> habilidades (${Hh.filter(h => h.tipo === 'HARD').length} técnicas y ${Hh.filter(h => h.tipo !== 'HARD').length} blandas). ${zero.length} no tienen experto activo y ${low.length} están bajo el mínimo.</p>`, ['habilidades sin experto', 'habilidades con poca cobertura', 'mejor cubiertas'], {}, 'hab_cat');
};
H.roles = e => {
  const q = e.qn;
  if (e.role) { const L = ACT.filter(c => c.pu === e.role.n); return ans(`<p>${bold(esc(tcase(e.role.n)))} (${e.role.cod}, nivel ${esc(e.role.niv)}): <b>${L.length}</b> persona(s) activas.</p>${L.length ? peopleTable(L.map(c => ppl[c.id]), null, 15) : ''}`, [], {}, 'rol_one'); }
  const lv = ['senior', 'junior', 'analista', 'gerente', 'director'].find(l => q.includes(l));
  if (lv) { const L = ACT.filter(c => norm(c.pu || '').includes(lv)); return ans(`<p>${L.length} personas activas con puesto ${lv}:</p>${peopleTable(L.map(c => ppl[c.id]), null, 15)}`, ['cuantos juniors', 'personas sin puesto'], {}, 'rol_nivel'); }
  const g = {}; ACT.forEach(c => { const k = c.pu ? tcase(c.pu) : 'Sin puesto registrado'; g[k] = (g[k] || 0) + 1; });
  return ans(`<p>Personas activas por puesto (${D.R.length} roles en el catálogo):</p>${table(['Puesto', 'Personas'], Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => [esc(x[0]), x[1]]))}${ACT.filter(c => !c.pu).length ? `<div class="fine">${ACT.filter(c => !c.pu).length} personas activas no tienen puesto.</div>` : ''}`, ['personas sin puesto', 'cuantos seniors'], {}, 'roles');
};
H.sinpuesto = e => { const L = ACT.filter(c => !c.pu).map(c => ppl[c.id]); return ans(`<p>${L.length} personas activas no tienen puesto registrado (${pct1(L.length, ACT.length)}): sin puesto no se puede clasificar su costo ni la banca.</p>${peopleTable(L, null, 20)}`, ['banca sin puesto', 'cuanto cuesta la banca'], {}, 'sin_puesto'); };
H.dept = e => {
  if (e.dept) { const L = ACT.filter(c => c.dep === e.dept.n); return ans(`<p>${bold(esc(e.dept.n))} (${e.dept.cod}): <b>${L.length}</b> personas activas.</p><p class="fine">${esc(e.dept.obj)}</p>${peopleTable(L.map(c => ppl[c.id]), null, 12)}`, ['departamentos'], {}, 'dept_one'); }
  return ans(`<p>Hay ${D.DP.length} departamentos:</p>${table(['Departamento', 'Personas activas'], D.DP.map(d => [ask('departamento ' + d.n, d.n), ACT.filter(c => c.dep === d.n).length]))}<div class="fine">${ACT.filter(c => !c.dep).length} personas no tienen departamento.</div>`, [], {}, 'depts');
};
H.plantilla = e => ans(`<p>OT Consulting tiene <b>${D.C.length}</b> colaboradores registrados: <b>${ACT.length}</b> activos y <b>${BAJ.length}</b> bajas. ${O.conAsg} activos están en proyecto y ${nBanca} en banca. Hay 6 usuarios de la aplicación. Por género: 77 hombres y 30 mujeres.</p>`, ['quien esta en banca', 'cuantas bajas hay', 'resumen de indicadores'], {}, 'plantilla');
H.exp = e => { const inc = ACT.filter(c => c.d < 7), ok = ACT.length - inc.length; return ans(`<p>${ok} de ${ACT.length} activos (${pct1(ok, ACT.length)}) tienen el expediente básico completo; ${inc.length} están incompletos. Meta: 100%.</p>${peopleTable(inc.map(c => ppl[c.id]), ['Documentos', p => p.d + ' de 7'], 12)}`, ['resumen de indicadores', 'bajas sin fecha'], {}, 'expedientes'); };
H.asig = e => {
  const q = e.qn, A = D.A;
  if (has(q, /sin rol|pendiente|rol por definir/)) { const L = A.filter(a => !a.rol); return ans(`<p>${L.length} de ${A.length} asignaciones no tienen rol definido (aparecen como PENDIENTE).</p>${table(['Colaborador', 'Proyecto', 'Rol sugerido'], L.slice(0, 15).map(a => [pn(ppl[a.id]), esc(a.pr), a.sug ? esc(tcase(a.sug)) : '—']))}${more(L.length, 15)}`, ['asignaciones vencidas', 'fechas de 1990'], {}, 'asig_sinrol'); }
  if (has(q, /1990|fecha de relleno|fecha falsa/)) { const L = A.filter(a => a.fd); return ans(`<p>${L.length} de ${A.length} asignaciones inician el 01/01/1990, una fecha de relleno: las duraciones no son reales.</p>`, ['asignaciones sin rol'], {}, 'asig_1990'); }
  if (has(q, /vencid/)) { const L = A.filter(a => a.ev === 'VENCIDA'); return ans(`<p>${L.length} asignaciones están vencidas (todas de Marazzi, fin 23-sep-2026):</p>${table(['Colaborador', 'Proyecto', 'Vencida hace'], L.map(a => [pn(ppl[a.id]), esc(a.pr), -a.dd + ' días']))}`, ['quien queda libre en 90 dias'], {}, 'asig_venc'); }
  return ans(`<p>Hay <b>${A.length}</b> asignaciones de ${O.conAsg} personas: ${A.filter(a => !a.rol).length} sin rol, ${A.filter(a => a.fd).length} con fecha 01/01/1990, ${A.filter(a => a.ev === 'VENCIDA').length} vencidas y ${A.filter(a => a.fin === 'Indefinido').length} sin fecha de fin.</p>`, ['asignaciones sin rol', 'asignaciones vencidas', 'fechas de 1990'], {}, 'asig');
};
H.forecast = e => {
  const f = T.forecast(), q = e.qn, n = +((q.match(/\b(30|60|90|180|365)\b/) || [])[1] || 90), L = f.ev.filter(x => x.day <= n), nxt = f.ev.filter(x => x.day > 0).slice(0, 3);
  return ans(`<p>En <b>${n} días</b> la banca pasaría de ${nBanca} a <b>${nBanca + L.length}</b> personas (+${L.length}).</p>${L.length ? table(['Colaborador', 'Proyecto', 'Fin'], L.map(x => [pn(ppl[x.id]), esc(x.pr), x.day < 0 ? chip('bad', 'venció hace ' + -x.day + ' d') : x.day + ' d (' + T.dateOf(x.day) + ')'])) : ''}<div class="fine">Próximos fines de asignación: ${nxt.map(x => `${esc(tcase(x.n).split(' ')[0])} en ${x.day} días`).join(', ') || 'ninguno'}. ${f.indef.length} personas están en asignaciones sin fecha de fin y no entran al pronóstico. ${ask('abrir pronostico', 'Ver la línea de tiempo')}.</div>`, ['quien queda libre en 30 dias', 'quien queda libre en 180 dias'], {}, 'forecast');
};
H.overview = e => ans(`<p>Resumen del ERP al 17-nov-2026:</p>${kv([['Activos', `${ACT.length} (${BAJ.length} bajas)`], ['En proyecto / banca', `${O.conAsg} / ${nBanca}`], ['Utilización', '40% (meta 85%)'], ['Costo de la banca', `${mon(O.bancaCost)} (50.9% de la nómina)`], ['Proyectos en curso sin personal', `${O.enCurso.filter(p => p.sp).length} de ${O.enCurso.length}`], ['Equipos por recuperar', 9], ['Expedientes completos', `${ACT.filter(c => c.d === 7).length} de ${ACT.length}`]])}`, ['resumen de indicadores', 'proyectos sin personal', 'quien esta en banca'], {}, 'overview');
H.rank = (e, kind) => {
  const A_ = ACT.map(c => ppl[c.id]);
  if (kind === 'ant') { const L = A_.filter(p => p.ant != null).sort((a, b) => /nuevo|reciente|menos/.test(e.qn) ? a.ant - b.ant : b.ant - a.ant).slice(0, 8); return ans(`<p>${/nuevo|reciente|menos/.test(e.qn) ? 'Personas más recientes' : 'Personas con más antigüedad'}:</p>${table(['Colaborador', 'Antigüedad', 'Puesto'], L.map(p => [pn(p), p.ant + ' años', esc(tcase(p.pu || '—'))]))}<div class="fine">Antigüedad promedio: ${(A_.filter(p => p.ant != null).reduce((s, p) => s + p.ant, 0) / A_.filter(p => p.ant != null).length).toFixed(1)} años.</div>`, [], {}, 'rank_ant'); }
  if (kind === 'eq') { const L = A_.filter(p => p.eq && p.eq.length).sort((a, b) => b.eq.length - a.eq.length).slice(0, 8); return ans(`<p>Personas con más equipos:</p>${table(['Colaborador', 'Equipos'], L.map(p => [pn(p), p.eq.length]))}`, [], {}, 'rank_eq'); }
  const L = A_.filter(p => p.hab).sort((a, b) => b.hab - a.hab).slice(0, 8);
  return ans(`<p>Personas con más habilidades evaluadas:</p>${table(['Colaborador', 'Habilidades', 'Avanzado o Experto'], L.map(p => [pn(p), p.hab, Object.values(p.sk).filter(l => l >= 3).length]))}`, ['habilidades sin experto'], {}, 'rank_hab');
};
H.clients_all = e => ans(`<p>Hay <b>${D.CL.length}</b> clientes:</p>${table(['Cliente', 'Industria', 'Proyectos', 'Personas'], D.CL.map(c => [cn(c), esc(c.ind), c.np, D.P.filter(p => p.cl.toUpperCase().slice(0, 5) === c.n.toUpperCase().slice(0, 5)).reduce((s, p) => s + p.n, 0)]))}`, ['que cliente tiene mas gente', 'proyectos sin personal'], {}, 'clients_all');
H.top_client = e => { const g = D.CL.map(c => [c, D.P.filter(p => p.cl.toUpperCase().slice(0, 5) === c.n.toUpperCase().slice(0, 5)).reduce((s, p) => s + p.n, 0)]).sort((a, b) => b[1] - a[1]); return ans(`<p>${cn(g[0][0])} es el cliente con más gente: <b>${g[0][1]}</b> de ${D.A.length} asignaciones (${pct1(g[0][1], D.A.length)}). Le siguen ${g.slice(1, 3).map(x => `${cn(x[0])} (${x[1]})`).join(' y ')}.</p><div class="fine">Dependencia alta de un solo cliente. ${ask('abrir mapa de red', 'Ver el mapa de red')}.</div>`, ['proyectos de Metalsa'], {}, 'top_client'); };
H.cost_proj = e => { const L = D.P.filter(p => p.cm).sort((a, b) => b.cm - a.cm); return ans(`<p>Costo mensual por proyecto (personal asignado):</p>${table(['Proyecto', 'Cliente', 'Personas', 'Costo mensual'], L.map(p => [pj(p), esc(p.cl), p.n, mon(p.cm)]))}`, ['nomina total'], {}, 'cost_proj'); };
H.costhr = e => ans(`<p>El costo por hora promedio es <b>$349.9</b> (mediana $329.1) con 70 personas con sueldo. Por esquema de nómina: OTC 100% $398, Sindicato Magneson $331, Sindicato Xeres $457, SMR $324. La tarifa de venta aún no está capturada, así que no se puede calcular el margen real.</p>`, ['nomina total', 'cuanto cuesta la banca'], {}, 'costhr');
H.nav = (e, where) => { const map = { simulador: 'sim', staffing: 'staff', pronostico: 'pron', red: 'red', indicadores: 'ind', resumen: 'dash' }; setTimeout(() => O.go(map[where]), 250); return ans(`<p>Abriendo ${where}…</p>`, [], {}, 'nav'); };
H.glossary = e => {
  const G = [[/banca|bench/, 'Banca', 'Personas activas que hoy no tienen ningún proyecto asignado. Cuestan nómina pero no generan ingreso. Hay 45: 21 de consultoría, 9 no consultivas y 15 sin puesto.'], [/utilizacion/, 'Utilización', 'De cada 100 personas activas, cuántas trabajan en un proyecto. Hoy 40%; la meta sugerida es 85%.'], [/comodin/, 'Proyecto comodín', 'Un proyecto como “Asignación indefinida” donde se junta gente sin decir en qué trabaja realmente. Reúne a 18 personas.'], [/\bpm\b/, 'PM', 'Project Manager: el responsable de OTC de cada proyecto. 6 de 12 proyectos no tienen.'], [/expediente/, 'Expediente', 'Los 7 documentos básicos de cada persona: acta, INE, CURP, constancia fiscal, NSS, comprobante de domicilio y banco.'], [/semaforo/, 'Semáforo', 'Rojo = fuera de meta, amarillo = en riesgo, verde = cerca de la meta.'], [/rotacion|churn/, 'Rotación', 'Bajas del mes entre la plantilla al inicio del mes. Solo se puede medir con las 14 bajas que tienen fecha.'], [/cobertura/, 'Cobertura', 'Cuántos proyectos tienen gente (proyectos) o cuántas habilidades tienen al menos 2 personas Avanzadas o Expertas (habilidades).'], [/nivel/, 'Nivel de habilidad', 'Básico, Intermedio, Avanzado o Experto. Una celda vacía significa que no se evaluó.'], [/margen/, 'Margen', 'Ingreso del proyecto menos lo que cuesta la gente. Aún no se calcula real porque el ERP no guarda la tarifa de venta.'], [/nomina/, 'Nómina', 'Lo que cuesta al mes el personal activo: ' + mon(O.nomTot) + '. Aquí solo se muestran totales, nunca sueldos individuales.'], [/puesto/, 'Puesto', 'El rol de la persona dentro de la empresa. 15 personas activas aún no tienen puesto registrado.']];
  const g = G.find(x => x[0].test(e.qn)); return ans(g ? `<p><b>${g[1]}.</b> ${g[2]}</p>` : '<p>No tengo esa definición. Prueba con banca, utilización, comodín, PM, expediente o semáforo.</p>', ['resumen de indicadores', 'quien esta en banca'], {}, 'glossary');
};
H.fallback = e => {
  const toks = qTokens(e.qn), sugg = [];
  if (toks.length) { PERSONS.forEach(x => { if (x.key.some(k => toks.some(t => k.slice(0, 3) === t.slice(0, 3) && lev(k, t, 3) <= 3))) sugg.push(x.p); }); }
  return ans(`<p>No estoy seguro de haber entendido${sugg.length ? '. ¿Buscabas a alguien de esta lista?' : '.'}</p>${sugg.length ? `<div class="chips2">${sugg.slice(0, 6).map(p => `<a class="ask chipx" data-ask="${esc('quien es ' + p.id)}">${esc(tcase(p.n))}</a>`).join('')}</div>` : ''}<p class="fine">Prueba con el nombre de una persona, proyecto o cliente, o con temas como banca, indicadores, equipos o habilidades. Escribe <b>ayuda</b> para ver ejemplos.</p>`, ['ayuda', 'resumen de indicadores', 'quien esta en banca', 'proyectos sin personal'], {}, 'fallback');
};

/* ---------------- enrutador ---------------- */
function analyze(q, ctx) {
  const qn = norm(q), toks = qTokens(qn);
  const e = { q, qn, toks, ctx: ctx || {} };
  e.skills = findSkills(qn, toks);
  const pp = findPeople(qn, toks); e.people = pp.list; e.pfx = pp;
  e.projects = findProjects(qn, toks); e.clients = findClients(qn, toks); e.equipo = findEquip(qn); e.role = findRole(qn, toks); e.dept = findDept(qn, toks);
  const wantInd = INDKEY.some(x => qn.includes(x.n)) || /\b(indicador|indicadores|formula|semaforo|kpi|meta|metas|mejorar|rojo|amarillo|verde)\b|como se (calcula|mide)|tasa de/.test(qn);
  e.ind = !wantInd ? null : INDKEY.map(x => { const t = x.n.split(' ').filter(w => w.length > 3 && !['tasa', 'cobertura', 'costo', 'peso'].includes(w)); const hit = t.filter(w => toks.some(k => tokMatch(w, k))).length; const spec = /utilizacion|utiliza/.test(qn) && x.n.includes('utilizacion') || /expediente/.test(qn) && x.n.includes('expediente') || /bajas con fecha|bajas registrada/.test(qn) && x.n.includes('bajas') || /banca/.test(qn) && /peso de la banca|personas en banca|banca sin puesto/.test(x.n) && ((/peso|nomina|porcentaje|%/.test(qn) && x.n.includes('peso')) || (/sin puesto/.test(qn) && x.n.includes('sin puesto')) || (/personas|cuantos|porcentaje/.test(qn) && x.n.includes('personas'))) || /costo (por )?hora/.test(qn) && x.n.includes('hora') || /nomina asignada/.test(qn) && x.n.includes('nomina asignada') || /cobertura de proyectos/.test(qn) && x.n.includes('cobertura de proyectos') || /proyectos con pm|con pm/.test(qn) && x.n.includes('con pm') || /asignaciones completas/.test(qn) && x.n.includes('asignaciones completas') || /vencidos abiertos|proyectos vencidos/.test(qn) && x.n.includes('vencidos') || /cobertura de habilidades/.test(qn) && x.n.includes('habilidades') || /equipos por recuperar/.test(qn) && x.n.includes('recuperar') || /equipos con costo/.test(qn) && x.n.includes('costo conocido') || /validaciones/.test(qn) && x.n.includes('validaciones'); return { i: x.i, hit: spec ? 9 : hit }; }).filter(x => x.hit >= (x.hit === 9 ? 9 : 2)).sort((a, b) => b.hit - a.hit).map(x => x.i)[0] || null;
  // pronombres y contexto
  const c = e.ctx;
  if (!e.people.length && c.person && (/\b(su|sus|ella|esa persona|esta persona|y de el|y de ella)\b|^y /.test(qn) && !/recuperar|sin costo|marca|inversion|todos|todas|cuantos|cuantas|total|banca de|proyectos sin|indicador|personas/.test(qn)) && !e.projects.length && !e.clients.length && !e.skills.length && (/equipo|habilidad|expediente|donde|proyecto|puesto|antigued|banca|cuanto|cuando|sabe|trabaja|rol|estatus|activo|baja/.test(qn))) e.people = [c.person];
  if (!e.projects.length && c.project && /\b(ese|este) proyecto\b|\by el proyecto\b|\bsu pm\b|^y (cuando|quien|cuanto|el pm)/.test(qn) && !e.people.length) e.projects = [c.project];
  if (!e.clients.length && c.client && /\b(ese|este|el) cliente\b|\by el cliente\b/.test(qn)) e.clients = [c.client];
  if (!e.skills.length && c.skill && /\b(esa|esta|la) habilidad\b|\by quien (mas )?(sabe|domina)\b|\by en banca\b|\by los expertos\b/.test(qn)) e.skills = [c.skill];
  if (e.dept && (/\b(departamento|area|depto)\b/.test(qn) || qn.includes(norm(e.dept.n)))) { e.projects = []; e.clients = []; }
  e.person = e.people.length === 1 ? e.people[0] : null;
  return e;
}
function route(e) {
  const q = e.qn;
  if (!q) return null;
  if (/^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos|hi|hello)\b/.test(q) && q.split(' ').length <= 4) return H.greet(e);
  if (/^(gracias|muchas gracias|ok gracias|perfecto|excelente|genial|listo|ok|vale|entendido|de acuerdo)\b/.test(q) && q.split(' ').length <= 4) return H.thanks(e);
  if (/^(ayuda|help|menu|que puedes hacer|que sabes|que sabes hacer|como funciona|como te uso|opciones|comandos|instrucciones|para que sirves)/.test(q) || /\b(que|como) (puedo|debo) (preguntar|usar)/.test(q)) return H.help(e);
  if (/\b(abrir|ir a|llevame a|muestrame el|abre)\b.*\b(simulador|staffing|pronostico|mapa|red|indicadores|resumen)\b/.test(q)) { const w = (q.match(/simulador|staffing|pronostico|mapa|red|indicadores|resumen/) || [])[0]; return H.nav(e, w === 'mapa' ? 'red' : w); }
  if (/^(el |la )?(simulador|staffing|pronostico|mapa|mapa de red|red)$/.test(q)) return H.nav(e, q.replace(/^(el|la) /, '') === 'simulador' || q.includes('simulador') ? 'simulador' : q.includes('staffing') ? 'staffing' : q.includes('pronostico') ? 'pronostico' : 'red');
  if (/^(que|cual) (es|significa|son|quiere decir)\b.*\b(banca|utilizacion|comodin|pm|expediente|semaforo|rotacion|cobertura|nivel|margen|nomina|puesto|bench|churn)\b/.test(q) && !e.people.length && !e.equipo && !e.projects.length && !e.clients.length) return H.glossary(e);
  // datos sensibles
  if (PRIV.test(q) && (e.people.length || /de todos|todos los|lista|ver los/.test(q) || /sueldo|salario|curp|rfc|nss|contrasena|password/.test(q)) && !/costo de la banca|nomina total|costo por hora|nomina activa|nomina asignada/.test(q)) return H.privacy(e);
  if (e.pfx.list.length > 1 && !e.people.length) return H.ambiguous(e);
  if (e.people.length === 2 && /compar|vs\b|versus|diferenc|y quien|contra/.test(q)) return H.compare(e);
  if (e.people.length > 1 && e.pfx.single) { const suf = q.replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => !(e.people[0].n.toLowerCase().includes(w)) ).join(' '); e.suffix = suf; return H.ambiguous(e); }
  if (e.equipo) return H.equip_one(e);
  if (e.person && !(e.skills.length && /quien (mas )?sabe|expertos|quienes (saben|dominan)/.test(q))) return H.person(e);
  // indicadores
  if (e.ind && !/lista|todos|resumen de|cuantos indicadores/.test(q)) return H.ind_one(e);
  if (/\b(indicadores?|semaforos?|kpis?|metas?)\b/.test(q) && !e.projects.length && !e.clients.length) {
    if (/fuera de meta|rojos?|mal|critic|incumpl|no cumplen/.test(q)) return H.ind_state(e, 'bad');
    if (/en riesgo|amarill|riesgo/.test(q)) return H.ind_state(e, 'warn');
    if (/cerca de la meta|verdes?|bien|cumpl/.test(q)) return H.ind_state(e, 'ok');
    const GRP = [[/\bde (costo|costos|nomina|margen|dinero)\b/, 2], [/\bde (proyectos?|entrega|clientes?)\b/, 3], [/\bde (personas|utilizacion|plantilla|rh)\b/, 1], [/\bde (talento|habilidades|equipos|activos|datos|calidad)\b/, 4]].find(x => x[0].test(q));
    if (GRP) { const L = IND.filter(i => i.g === GRP[1]); return ans(`<p>Indicadores de <b>${O.GROUPS[GRP[1]]}</b>:</p>${table(['Indicador', 'Hoy', 'Meta', 'Semáforo'], L.map(i => [ask('indicador ' + i.t, i.t), `<b>${esc(i.v)}</b>`, esc(i.mt.replace('Meta: ', '').replace('Meta ', '')), chip(i.st, O.STL[i.st])]))}`, ['resumen de indicadores', 'indicadores fuera de meta'], {}, 'ind_group'); }
    return H.ind_all(e);
  }
  // staffing y habilidades
  const STAFFQ = /candidato|quien (puede|podria|deberia|sirve|conviene)|sugier|recomiend|staff|cubrir|cubre|vacante|asignar a|poner en|meter a|quien mando|a quien/;
  if (!e.projects.length && e.clients.length && STAFFQ.test(q)) { const L = D.P.filter(p => e.clients.some(c => p.cl.toUpperCase().slice(0, 5) === c.n.toUpperCase().slice(0, 5))); const t = L.find(p => p.sp && p.est === 'EN CURSO') || L.find(p => p.sp) || L[0]; if (t) { e.projects = [t]; } }
  if (e.projects.length && STAFFQ.test(q)) return H.staff(e);
  if (e.projects.length && e.skills.length && !/sabe|saben|domina|experto|habilidad|nivel|conoce|quien|quienes|cobertura|cuantos|cuantas|banca/.test(q)) return H.project(e);
  if (e.projects.length && e.skills.length && /termina|vence|fecha|\bpm\b|responsable|cuesta|costo|quien(es)? (esta|estan|trabaja)|personal|proyecto|duracion/.test(q) && !/sabe|domina|experto|habilidad|nivel|conoce/.test(q)) return H.project(e);
  if (e.skills.length) {
    if (/cobertura|cuantos (hay|tienen|saben|dominan)|cuantas personas|hay suficientes|faltan/.test(q) && !/quien/.test(q)) return H.hab_cov(e);
    if (/banca|libre|disponible|sirve|puede cubrir|quien de la banca/.test(q) && !/quienes? (saben|dominan|tienen)/.test(q) && /sirve|cubrir|puede|asignar|candidato|recomien/.test(q)) return H.skillStaff(e);
    return H.hab_who(e);
  }
  if (e.projects.length) return H.project(e);
  if (e.clients.length) return H.client(e);
  if (e.role) return H.roles(e);
  if (e.dept && /personas|quienes|gente|equipo|cuantos|depto|departamento|area|trabajan|integr|hay/.test(q) || (e.dept && !/proyecto|banca|equipo/.test(q))) return H.dept(e);
  // proyectos globales
  if (/proyecto/.test(q)) {
    if (/sin personal|sin gente|vacio|sin nadie|desatendid|sin cobertura|sin asignad/.test(q)) return H.proj_list(e, p => p.sp && p.est === 'EN CURSO', 'Proyectos en curso sin personal', 'proj_sp');
    if (/vencid|atrasad|pasad|expirad/.test(q)) return H.proj_list(e, p => p.v, 'Proyectos vencidos que siguen abiertos', 'proj_venc');
    if (/sin pm|sin responsable|sin lider|pm vacio|sin gerente/.test(q)) return H.proj_list(e, p => !p.pm, 'Proyectos sin PM de OTC', 'proj_pm');
    if (/en curso|activos|vigentes|corriendo/.test(q)) return H.proj_list(e, p => p.est === 'EN CURSO', 'Proyectos en curso', 'proj_curso');
    if (/por iniciar|pendientes de iniciar|proximos|futuros/.test(q)) return H.proj_list(e, p => p.est !== 'EN CURSO', 'Proyectos por iniciar', 'proj_pi');
    if (/costo|cuesta|presupuesto|nomina|caro/.test(q)) return H.cost_proj(e);
    if (/comodin|indefinid/.test(q)) return H.proj_list(e, p => p.com, 'Proyectos comodín (asignación indefinida)', 'proj_com');
    return H.proj_list(e, () => true, 'Proyectos registrados', 'proj_all');
  }
  if (/sin personal|sin gente|proyectos? vacio|sin nadie asignad/.test(q)) return H.proj_list(e, p => p.sp && p.est === 'EN CURSO', 'Proyectos en curso sin personal', 'proj_sp');
  if (/vencid/.test(q) && !/asignacion/.test(q)) return H.proj_list(e, p => p.v, 'Proyectos vencidos que siguen abiertos', 'proj_venc');
  if (/cliente|clientes/.test(q)) { if (/mas gente|mas personas|mayor|principal|concentra|depende|importante|grande|mas proyectos/.test(q)) return H.top_client(e); return H.clients_all(e); }
  // banca y utilización
  if (/que pasa si|y si|si coloco|si asigno|si pongo|simula|simular|supon|imagina|si meto|si contrato/.test(q) && /\d/.test(q) || /cuantos faltan para|para llegar a 85|alcanzar la meta/.test(q) && /util|meta|85/.test(q)) return H.whatif(e);
  if (/\b(cuesta|costo|gasto|gastamos|pesa|peso|nomina)\b.*\bbanca\b|\bbanca\b.*\b(cuesta|costo|pesa|peso|nomina)\b|\bcuanto (cuesta|pesa|gastamos|nos cuesta)\b.*\bbanca\b/.test(q)) return H.banca_cost(e);
  if (/libera|liberan|desocup|terminan|vencen|vencer|quedan sin proyecto|quedan libres|queda libre|fin de asignacion|pronostico|proximos meses|proxim[oa]s? (dias|semanas|meses)/.test(q) && /(30|60|90|180|365|dias|meses|semanas|proxim|quien|cuantos|pronostico|pronto)/.test(q)) return H.forecast(e);
  if (/banca|bench|sin proyecto|sin asignacion|sin asignar|disponibles|ociosos|\blibres?\b|desocupad|chamba|sin trabajo|sin nada que hacer/.test(q) && !/equipo|laptop/.test(q)) return H.banca(e);
  if (/utilizacion|utilizacion|ocupacion|en proyecto|trabajando en proyecto|asignados a proyecto/.test(q)) return H.util(e);
  if (/asignacion|asignaciones|\b1990\b/.test(q)) return H.asig(e);
  // otros temas
  if (/baja|bajas|renuncia|rotacion|se fueron|despid/.test(q)) return H.bajas(e);
  if (/equipo|equipos|laptop|computadora|activo fijo|inventario|dell|hp\b|lenovo|acer|asus|monitor/.test(q)) return H.equipos(e);
  if (/habilidad|habilidades|skills?|matriz|competencia|expert|sin experto|cobertura de talento/.test(q)) { if (/sin (ningun )?experto|nadie|ceros?|sin cobertura|sin nadie/.test(q)) return H.hab_global(e, 'zero'); if (/poca|baja|bajo|minimo|debil|riesgo|menos de 2|faltan/.test(q)) return H.hab_global(e, 'low'); if (/mejor|top|mas cubiert|fuertes|mas comun/.test(q)) return H.hab_global(e, 'top'); return H.hab_global(e, 'cat'); }
  if (/expediente|documentos|contratos pendientes|papeles|docs basicos/.test(q)) return H.exp(e);
  if (/sin puesto|sin rol registrado|sin cargo|puesto pendiente|sin clasificar/.test(q)) return H.sinpuesto(e);
  if (/puesto|puestos|roles|rol|seniors?|juniors?|analistas?|gerentes?|directores?|nivel de puesto/.test(q)) return H.roles(e);
  if (/departamento|departamentos|areas|area de|depto/.test(q)) return H.dept(e);
  if (/costo por hora|costo hora|cuanto cuesta una hora|tarifa|margen/.test(q)) return H.costhr(e);
  if (/nomina|nominas|costo total|cuanto cuesta la plantilla|presupuesto de personal|cuanto gastamos|gasto en personal/.test(q)) return H.nomina(e);
  if (/antiguedad|mas antiguo|mas nuevo|mas reciente|veterano|quien lleva mas|quien lleva menos/.test(q)) return H.rank(e, 'ant');
  if (/mas equipos|mas laptops/.test(q)) return H.rank(e, 'eq');
  if (/mas habilidades|mas skills|mas versatil|mas completo/.test(q)) return H.rank(e, 'hab');
  if (/cuantos (colaboradores|empleados|somos|hay|trabajadores|personas|activos|inactivos|activas)|plantilla|headcount|total de (personas|colaboradores)|genero|hombres|mujeres|usuarios/.test(q)) return H.plantilla(e);
  if (/resumen|panorama|estado general|como estamos|como vamos|tan mal|tan bien|dashboard|vision general|situacion/.test(q)) return H.overview(e);
  if (/quien|quienes/.test(q) && /(activo|trabaja)/.test(q)) return H.plantilla(e);
  return H.fallback(e);
}

/* ---------------- API y pruebas ---------------- */
const CTX = {};
const EXT = { pre: [], post: [] };
const NAMEV = new Set(); PERSONS.forEach(x => x.toks.forEach(t => NAMEV.add(t))); PROJ.forEach(x => x.toks.forEach(t => NAMEV.add(t))); CLI.forEach(x => x.toks.forEach(t => NAMEV.add(t))); SKILLS.forEach(x => norm(x.h.d + ' ' + x.short).split(' ').forEach(t => NAMEV.add(t))); ROLES.forEach(x => x.toks.forEach(t => NAMEV.add(t))); DEPTS.forEach(x => x.toks.forEach(t => NAMEV.add(t))); E_BRANDS.forEach(b => NAMEV.add(b.toLowerCase()));
const VOC = [...DOMAIN].concat('utilizacion indicadores habilidades proyectos personas colaboradores equipos pronostico simulador staffing candidatos expedientes asignaciones departamentos clientes recuperar vencidos resumen nomina antiguedad rotacion cobertura experto expertos avanzado intermedio compara comparar ranking recomiendas cuantos cuantas quienes trabaja trabajan laptops computadoras disponibles disponible ayuda gracias semaforo semaforos porcentaje promedio mediana ultimo primera ocupado ocupados libres habilidad conocimiento conocimientos tecnologia tecnologias consultores consultoria banca equipo responsable direccion contratos lenguaje certificacion certificaciones mantenimiento'.split(' ')).filter((v, i, a) => v.length >= 5 && a.indexOf(v) === i);
const COMMON = new Set('abiertos about abraham abre abril abrir acaba acaban accesibilidad accion acciones acer achicar aconsejas action activa activas activo activos actual actualiz actualizacion actualizado actualizo actuar acuerdo adios administrativ administrativos agosto agrandar ahora alcanzada alcanzar alertas algo alguien allegion alta alternar alterno amarill amarillo amplia ampliar analista analistas anda andan ano anos answer anterior antes antigua antigued antiguedad antiguo anual aplicacion apoyar aprender aprendes apto aqui archivo area areas armo arranco arreglar arreglo arriba arrowdown arrowup asig asignacion asignaciones asignad asignada asignadas asignado asignados asignar asigno asistente assign asus atender atiendo atrasad atrasada atrasado autor avanzadas avanzado avanzados ayer ayuda ayudar azul baja bajar bajas bajo banca barato baratos basicos basignaciones bbanca bcatalogo bcertific bclaro bcliente bclientes bcon bconfidencial bconsultor bcookies bcorte bcosto bcuanto bcuantos bcubierto bdaltile bdatos bdepartamentos bdisponibilidad bdonde bebs bench beneficiario bequipos best bfecha bgrupo bguardas bhabilidades bidioma bien bindicador bingles blandas blibres blue bmarca bmas bmodelo bnuevo bodega boolean boracle boss botc boton bpeor bpor bprimera bprivacidad bpromedio bproximo bproximos bproyectos bpuede bque bquien brac brand brecha brol brotacion bseguridad bsensible bsiguiente bsimulador bsin buen buenas bueno buenos bultimo buscabas busco bven bvencen bvencio cada calcula calidad calor cambiar cambie cambio candidato candidatos cantidad capacitacion capacitad capacitar cara card cargo caro caros catalogo categorias celular center centro cerca cercano ceros cerrado cerrados certificaciones certificado chamba chao chat chatbody chatclr chatfab chatform chatgpt chatin chatmax chatpanel chatroot chatsg chatx chau cheap checar checo chico chido chip chitchat churn cierro citi claro clases clasificar class claude clave click client cliente clientes clients cloud cobertura cobra codigo colab colaborador colaboradores colegas colocar coloco color colores colors comandos comenzo comercial comienzo como comodin companeros compar comparar compartir competencia completas completo completos comprendo compu computadora computadoras comun conasg concat concentra concentracion concentraciones concepto conclusiones confiable confidencial conoce conocido conocimientos const construyo consulta consultiv consultiva consulto consultor consultoras consultores consultoria contestar continua contra contrasena contraste contrato contratos conviene correo corriendo corte cosas cost costara costaria costhr costo costos costosa costoso count creador credenciales creo critic critica critico criticos cual cuales cualquier cuando cuant cuanta cuantas cuanto cuantos cubiert cubierta cubiertas cubierto cubre cubrir cuenta cuesta cumpl cumple cumpleanos cumplen cumplido cumplir curp curso dado dados dale daltile dame dark dash dashboard data date dateof dato datos days debe deberia debil debiles debilidades debo decir definido definir dell demo departamento departamentos depende dependencia dept depto deptos depts desarrollo desatendid descargar desconocido desde desempeno desocup desocupad despedidos despid despues detalle detalles devol devuelto devueltos dias diciembre dieron diferenc diferencia diferencias dime dinero direccion director directores dirige disp disponible disponibles dispositivo distancia docs document documentos domicilio domina dominada dominan dominio donde dueno dura duracion durante ejemplo ella else email empezo empieza empiezo empleados empty encabeza encaja encarga encargado encuentra encuentro enero enfermedad entendi entendido entiendo entre entrega entro enviar equipo equipos eres error escape escasa escenarios escribe especialidad esta estado estamos estan estatus este esto evaluadas evaluados evaluar excel excelente existe existen expediente expedientes expert expertas expertise experto expertos experts expirad explica explicalo explicame explicamelo export exportar facil factura falla fallback falsa falsos falta faltan fanosa favor febrero fecha fechas felicidades fijo filter fine focos font forecast formula frecuente free fuente fuera fueron fuerte fuertes funcion funciona funcional funcionales funcionas fusion futura futuros gana gaps gaptxt gastado gastamos gasto general genero genial gente gerente gerentes getitem giro glossary gracias grande grave gray greet gris group groups grupo grupos guardar guardas guia gusta gusto habilidad habilidades hace hacen hacer haces hago hallazgos hard hasta hay headcount hello help hizo hola hombres hora hoy html hubo huecos humana humano idiomas imagina importante imprimir imss inactivos includes incompleto incorpor incorporo increible incumpl indef indefinid indefinida indefinido indicador indicadores indice individuales industria info infonavit informacion ingeniero ingenieros ingles ingreso inicial iniciar inicio innerhtml input instrucciones integr integrantes inteligencia interesante intermedi interruptor inventados inventario inversion jaja java jefe jeje join json julio junio junior juniors keydown kpis laboral laptop laptops largo last lejano lejos length lenovo letra libera liberacion liberan libre libres lider lidera light limitaciones limits line linea lista listo llamas llega llegar llegas llego lleva llevame localstorage luego mail malo manana mandar mando manejan manejo mapa maquina marazzi marca marcas margen marzo mates math matriz mayo mayor medic mejor mejorar mejores mejoro menor menos mensual menu mes meses meta metalsa metas meter meto metricas mexico mide miembros migracion minimo miro model modelo modo module monitor more mostrar mucha muchas mucho muchos muestra muestrame muestran muestras mujeres muted nacimiento nada nadie naranja nbanca necesita necesito next ningun ninguno nivel niveles noches nombre nombres nomina nominas nopm norm normal normalize noviembre novocast nproj nskills nueva nuevo null numero numeros nunca object objetivo obtiene obtienes ociosos octubre ocupa ocupacion ocupad ocupado ocupados opciones openai oportunidad oracle origen oscuro otra otro otros overview padre padstart paga pagina palabras panel panorama pantalla papeles para parker parse parte participa pasa pasad pasado paso pasos password peak pendiente pendientes people peor pequena pequeno perez perfecto perfil pero person persona personal personales personas pesa peso pico pide piden piensas plan plantilla plataforma plataformas plsql poca pocas poco pocos podria poner pongo populares porcentaje porfa porque portatil posicion prediccion predomina prefs pregunta preguntar preparad presupuesto primera primero principal prioridad prioridades privacy privada privado problemas profile programo proj projtable promedio pron pronostico pronto propuesta protegido protegidos proxim proxima proximo proximos proyecto proyectos puede puedes puedo puesto puestos puntos qhist queda quedan quedo quien quienes quiere quieren quiero quincena rank real reales recibir recien reciente recientes reco recomend recomien recomiend recomiendas recuper recuperar reduce refiere registrada registradas registrado registrados release relleno rent renuncia renunciaron renuncio repeat repetido repetir repite repitelo replace reporta representa requiere requisitos resp respaldo responder responsabilidad responsable responsables restantes resume resumen resumido return reviso riesgo riesgos robot rojo rojos roles rotacion round rows sabe saben sabes sabida saca sacaste salario sale salen salieron salio saludos sector segn seguimos segun segura seguro seguros semaforo semaforos semana semanas sencillo senior seniors septiembre sera servicios serviria setv shine short significa sigue siguen siguiente siguientes simple simples simplify simula simulador simular sinrol sirva sirve sirven sirves sitio sittxt situacion skill skills skname slice sobre social soft sola solo somos soporte sort span split stack staff staffing start status strict string strong style subir submit subo sueldo sueldos suffix suficientes sugerido sugier sugieres superadas supervisor supon suyo tabla table tablero talento tamano tarde tardes tarifa tasa tbody tcase tecnic tecnica tecnicas tecnico tecnicos tecnolog tecnologia tecnologias tecnologicas telefono tema tenemos tengo termina terminan terminar termino test text textcontent thanks thead theme tiempo tiene tienen tienes tipo tipos todas todos toggle toks tolocalestring tolowercase tomar tool topsk total totales trabaja trabajadores trabajan trabajando trabajar trabajo trata tutorial typing ultima ultimamente ultimas ultimo urgente usada usado usandose usar usas user usuarios util utiliza utilizacion vacante vacantes vacio vacios vale valen validaciones valioso valor vamos vaya vemos venc vence vencen vencer vencid vencida vencidas vencido vencidos vencimientos vencio vendedor ventas verde verdes versatil version versiones versus veterana veterano vienen view vigentes vision vista warn weak whatif where width with worst zaeioun zero'.split(' '));
VOC.slice().forEach(v => { COMMON.add(v + 's'); COMMON.add(v + 'es'); if (v.endsWith('s')) COMMON.add(v.slice(0, -1)); });
VOC.push('muestra', 'ficticio', 'conclusion', 'conclusiones', 'accion', 'alertas', 'historial', 'oportunidades', 'pipeline', 'archivos', 'novedades', 'modulos', 'sincronizacion', 'limitaciones', 'preguntas', 'semanal', 'correo', 'glosario');
'muestra modulos modulo novedades alertas alerta historial conclusion conclusiones crm oportunidad oportunidades pipeline archivos archivo correo semanal sincronizar sincronizacion glosario sensibles formatos pregunta preguntas limitaciones cortes tendencia'.split(' ').forEach(w => { COMMON.add(w); COMMON.add(w + 's'); });
const FILL = /^(oye|dime|por favor|porfa|me puedes decir|me podrias decir|me puedes dar|podrias decirme|quiero saber|necesito saber|una pregunta|disculpa|perdon|hola|buenas|buenos dias|buenas tardes|sabes|me dices|a ver|ok|bueno|entonces|mira|oiga|y)\s+/;
function stripFill(q) { let n = norm(q); for (let i = 0; i < 4; i++) { const m = n.replace(FILL, ''); if (m === n || (m.split(' ').length < 2 && !/^(si|no|jaja+|repite|ayuda|gracias|hola|adios)$/.test(m))) break; n = m; } return n; }
function autocorrect(q) {
  return stripFill(q).split(' ').map(t => {
    if (t.length < 6 || /\d/.test(t) || NAMEV.has(t) || VOC.includes(t) || COMMON.has(t)) return t;
    const m = t.length >= 11 ? 2 : 1; let best = null, bd = 9;
    for (const v of VOC) { if (v[0] !== t[0] || Math.abs(v.length - t.length) > m) continue; const d = lev(t, v, m); if (d <= m && d < bd) { bd = d; best = v; } }
    return best || t;
  }).join(' ');
}
function answer(q, ctx) {
  q = String(q == null ? '' : q).slice(0, 300);
  const qc = autocorrect(q);
  const e = analyze(qc, ctx || CTX); e.orig = q;
  let r; try {
    for (const f of EXT.pre) { r = f(e); if (r) break; }
    if (!r) r = route(e);
    if (r && r.intent === 'fallback') for (const f of EXT.post) { const r2 = f(e); if (r2) { r = r2; break; } }
  } catch (err) { r = ans(`<p>Tuve un problema con esa pregunta. Intenta de otra forma.</p>`, ['ayuda'], {}, 'error'); r.err = String(err); }
  r = r || ans('<p>Escribe tu pregunta.</p>', [], {}, 'empty');
  if (r.intent !== 'repeat') window.OTCChat.last = { q, intent: r.intent, html: r.html, chips: r.chips };
  return r;
}
window.OTCChat = { answer, norm, analyze, autocorrect, ctx: CTX, EXT, H, ans, ask, pn, pj, cn, chip, kv, table, more, tcase, bold, num, pct1, mon, sitTxt, sitChip, skTop, lvl, A_BY, EQ_BY, nBanca, peopleTable, projRow, projTable, personCard, projectCard, clientCard, indCard, PERSONS, PROJ, CLI, SKILLS, E_BRANDS, ROLES, DEPTS, lev, tokMatch, qTokens, findPeople, findProjects, findClients, findSkills, has, esc, OPEN: {} };

/* ---------------- interfaz ---------------- */
const SAMPLES = ['quien esta en banca', 'cuantos estan en banca', 'cuanto cuesta la banca', 'banca de consultoria', 'banca sin puesto', 'proyectos sin personal', 'proyectos vencidos', 'proyectos sin pm', 'proyectos en curso', 'costo por proyecto', 'resumen de indicadores', 'indicadores fuera de meta', 'indicadores en riesgo', 'formula de la utilizacion', 'que es el peso de la banca', 'tasa de utilizacion', 'expedientes completos', 'quien queda libre en 30 dias', 'quien queda libre en 90 dias', 'que pasa si coloco 10 personas', 'que pasa si coloco 34 personas', 'quien sabe DBA', 'expertos en PLSQL', 'quien sabe java', 'cobertura de Cloud GL', 'habilidades sin experto', 'habilidades con poca cobertura', 'equipos por recuperar', 'equipos sin costo', 'inversion en equipos', 'equipos Dell', 'equipos disponibles', 'cuantas bajas hay', 'bajas sin fecha', 'rotacion mensual', 'bajas por puesto', 'personas sin puesto', 'cuantos seniors', 'departamentos', 'nomina total', 'costo por hora promedio', 'clientes', 'que cliente tiene mas gente', 'proyectos de Metalsa', 'quien esta en Marazzi', 'candidatos para Fanosa', 'quien puede cubrir CITI', 'cuando termina Migracion eBS', 'asignaciones sin rol', 'asignaciones vencidas', 'fechas de 1990', 'quien tiene mas antiguedad', 'cuantos activos hay', 'ayuda'].concat(ACT.slice(0, 40).map(c => 'quien es ' + tcase(c.n)));
const wrap = document.createElement('div'); wrap.id = 'chatRoot';
wrap.innerHTML = `<button class="chat-fab" id="chatFab" aria-label="Abrir asistente"><i class="fa-solid fa-comments"></i><span>Pregúntale al ERP</span></button>
<section class="chat-panel" id="chatPanel" aria-label="Asistente del ERP" hidden>
  <header class="chat-h"><div><b>Asistente del ERP</b><span>Consulta personas, proyectos, banca, equipos…</span></div><div class="chat-hb"><button id="chatMax" title="Ampliar" aria-label="Ampliar"><i class="fa-solid fa-expand"></i></button><button id="chatClr" title="Borrar historial" aria-label="Borrar historial"><i class="fa-solid fa-trash-can"></i></button><button id="chatX" title="Cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div></header>
  <div class="chat-b" id="chatBody" role="log" aria-live="polite"></div>
  <div class="chat-sg" id="chatSg"></div>
  <form class="chat-f" id="chatForm" autocomplete="off"><input id="chatIn" type="text" placeholder="Pregunta algo, por ejemplo: quién sabe DBA" aria-label="Pregunta" maxlength="200"><button type="submit" aria-label="Enviar"><i class="fa-solid fa-paper-plane"></i></button></form>
</section>`;
document.body.appendChild(wrap);
const $ = s => wrap.querySelector(s), body = $('#chatBody'), inp = $('#chatIn'), panel = $('#chatPanel'), fab = $('#chatFab');
let hist = [], qhist = [], qpos = -1;
try { hist = JSON.parse(localStorage.getItem('otc-chat') || '[]'); qhist = JSON.parse(localStorage.getItem('otc-chat-q') || '[]'); } catch (_) { hist = [, 'cuanto se espera vender', 'oportunidades abiertas del crm', 'hay gente para las ventas del crm', 'como conecto el crm', 'conectar crm por api json vercel', 'para que sirve conectar el crm', 'que datos se actualizan con el crm', 'indicadores del crm', 'cual es la conclusion', 'las 11 preguntas', 'pregunta p3', 'plan de accion', 'limitaciones del analisis', 'que hay urgente esta semana', 'como activo las alertas', 'cuando llegan las alertas', 'alertas por correo', 'que mejoro desde el mes pasado', 'historial mensual', 'como guardo un corte', 'cargar archivos', 'que formatos acepta cargar archivos', 'costo por hora', 'que hay de nuevo', 'que modulos hay', 'por donde empiezo', 'que es bi', 'que es el crm', 'que es etl']; }
function save() { try { localStorage.setItem('otc-chat', JSON.stringify(hist.slice(-30))); localStorage.setItem('otc-chat-q', JSON.stringify(qhist.slice(-40))); } catch (_) {} }
const chipsHtml = L => L && L.length ? `<div class="chat-chips">${L.slice(0, 5).map(c => `<button class="ask-chip" data-ask="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
function addMsg(role, html, chips, noSave) {
  const d = document.createElement('div'); d.className = 'msg ' + role; d.innerHTML = `<div class="bub">${html}</div>${role === 'bot' ? chipsHtml(chips) : ''}`; body.appendChild(d); body.scrollTop = body.scrollHeight;
  if (!noSave) { hist.push({ role, html, chips }); save(); }
  return d;
}
function welcome() {
  addMsg('bot', `<p><b>Hola, soy el asistente del ERP.</b> Respondo con los datos reales de OT Consulting (corte 17-nov-2026), sin salir de esta página.</p>
  <div class="cats">${[['Personas', 'quien es Abraham'], ['Proyectos', 'proyectos sin personal'], ['Banca', 'quien esta en banca'], ['Indicadores', 'resumen de indicadores'], ['Equipos', 'equipos por recuperar'], ['Habilidades', 'quien sabe DBA'], ['Bajas', 'cuantas bajas hay'], ['Pronóstico', 'quien queda libre en 90 dias'], ['CRM y ventas', 'cuanto se espera vender'], ['Conclusiones', 'cual es la conclusion'], ['Alertas', 'que hay urgente esta semana'], ['Novedades', 'que hay de nuevo']].map(c => `<button class="ask-chip big" data-ask="${esc(c[1])}"><b>${c[0]}</b><span>${esc(c[1])}</span></button>`).join('')}</div>
  <p class="fine">Escribe <b>ayuda</b> para ver todo lo que sé. No respondo sobre sueldos individuales ni datos personales.</p>`, [], true);
}
function render() { body.innerHTML = ''; if (!hist.length) welcome(); else hist.forEach(m => addMsg(m.role, m.html, m.chips, true)); }
function localReply(q, note) {
  const typing = document.createElement('div'); typing.className = 'msg bot'; typing.innerHTML = '<div class="bub typing"><i></i><i></i><i></i></div>'; body.appendChild(typing); body.scrollTop = body.scrollHeight;
  setTimeout(() => { typing.remove(); const r = answer(q); Object.assign(CTX, r.ctx || {}); addMsg('bot', note ? r.html + `<div class="fine" style="margin-top:6px">${esc(note)}</div>` : r.html, r.chips); }, 220);
}
function send(q) {
  q = String(q || '').trim(); if (!q) return;
  const R = window.OTCChat.remote;   // modo Claude (chat5.js): si está encendido contesta Claude y este motor queda de respaldo
  if (R && R.on() && R.busy()) return;
  addMsg('user', esc(q)); qhist.push(q); qpos = -1;
  if (R && R.on()) return R.ask(q);
  localReply(q);
}
window.OTCChat.send = q => send(q);
window.OTCChat.ui = { addMsg, localReply, body, inp, panel, CTX, remember: (role, html, chips) => { hist.push({ role, html, chips }); save(); } };
function open(v) { panel.hidden = !v; fab.classList.toggle('hid', v); if (v) { if (!body.children.length) render(); setTimeout(() => inp.focus(), 50); } }
window.OTCChat.open = open;
fab.addEventListener('click', () => open(true));
$('#chatX').addEventListener('click', () => open(false));
$('#chatMax').addEventListener('click', () => panel.classList.toggle('big'));
$('#chatClr').addEventListener('click', () => { hist = []; qhist = []; Object.keys(CTX).forEach(k => delete CTX[k]); save(); render(); window.dispatchEvent(new Event('otc-chat-clear')); });
$('#chatForm').addEventListener('submit', e => { e.preventDefault(); const v = inp.value; inp.value = ''; sg(''); send(v); });
inp.addEventListener('keydown', e => { if (e.key === 'ArrowUp') { if (qhist.length) { qpos = qpos < 0 ? qhist.length - 1 : Math.max(0, qpos - 1); inp.value = qhist[qpos]; e.preventDefault(); } } else if (e.key === 'ArrowDown') { if (qpos >= 0) { qpos++; inp.value = qpos >= qhist.length ? '' : qhist[qpos]; if (qpos >= qhist.length) qpos = -1; e.preventDefault(); } } else if (e.key === 'Escape') open(false); });
function sg(v) {
  const box = $('#chatSg'), t = norm(v).split(' ').filter(Boolean); if (t.length === 0 || v.length < 2) { box.innerHTML = ''; return; }
  const L = SAMPLES.map(s => { const n = norm(s); const sc = t.reduce((a, w) => a + (n.includes(w) ? 1 : (n.split(' ').some(x => tokMatch(x, w)) ? .6 : 0)), 0); return [s, sc]; }).filter(x => x[1] >= Math.max(1, t.length * .6)).sort((a, b) => b[1] - a[1]).slice(0, 4);
  box.innerHTML = L.map(x => `<button class="sg" data-ask="${esc(x[0])}">${esc(x[0])}</button>`).join('');
}
inp.addEventListener('input', () => sg(inp.value));
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('#chatRoot [data-ask]'); if (!a) return;
  e.preventDefault(); const q = a.dataset.ask;
  if (/^abrir /.test(q)) { const w = q.replace('abrir ', ''); const map = Object.assign({ simulador: 'sim', staffing: 'staff', pronostico: 'pron', 'mapa de red': 'red' }, window.OTCChat.OPEN); if (map[w]) { O.go(map[w]); return; } if (w === 'guia' && O.tour) { O.tour(); return; } if (w === 'propuesta') { O.setV('d'); return; } if (w === 'hoy') { O.setV('a'); return; } }
  send(q);
});
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(panel.hidden); } });
})();
