/* Núcleo compartido de alertas y cortes: lo usan el navegador (módulos Alertas e Historial) y el servidor (api/alertas.js).
   Recibe los datos del ERP (window.OTC / window.OTC2) y devuelve cifras, alertas en palabras simples y el correo listo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.OTCAlerts = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const mon = n => '$' + Math.round(n).toLocaleString('en-US');
  const mm = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + ' millones' : mon(n);
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const fx = t => String(t || '').replace(/\bAms\b/g, 'AMS').replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/g, 'DBA').replace(/\bShine\b/g, 'SHINE');
  const NOM = { P: 1924711, BC: 1086301, BN: 216982, BS: 690870 }; // nómina por situación del corte (mismos totales que el resumen)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Qué cifras se guardan en cada corte y hacia dónde es "mejor" */
  const KPI = [
    { k: 'enProyecto', l: 'Personas en proyecto', good: 'up', f: v => v },
    { k: 'banca', l: 'Personas libres (banca)', good: 'down', f: v => v },
    { k: 'costoBanca', l: 'Costo mensual de la banca', good: 'down', f: mon },
    { k: 'pesoBanca', l: 'Peso de la banca en la nómina', good: 'down', f: v => v.toFixed(1) + '%' },
    { k: 'utilizacion', l: 'Utilización', good: 'up', f: v => v.toFixed(1) + '%' },
    { k: 'sinGente', l: 'Proyectos en curso sin gente', good: 'down', f: v => v },
    { k: 'vencidos', l: 'Proyectos vencidos abiertos', good: 'down', f: v => v },
    { k: 'sinPM', l: 'Proyectos sin responsable (PM)', good: 'down', f: v => v },
    { k: 'habSinExperto', l: 'Habilidades sin ningún experto', good: 'down', f: v => v },
    { k: 'habRiesgo', l: 'Habilidades con menos de 2 expertos', good: 'down', f: v => v },
    { k: 'expPct', l: 'Expedientes completos', good: 'up', f: v => v.toFixed(0) + '%' },
    { k: 'equiposRecuperar', l: 'Equipos por recuperar', good: 'down', f: v => v },
    { k: 'asigSinRol', l: 'Asignaciones sin rol', good: 'down', f: v => v },
    { k: 'ventaEsperada', l: 'Venta esperada (CRM)', good: 'up', f: mon, crm: true },
    { k: 'personasPedidas', l: 'Personas que pedirán las ventas (CRM)', good: 'none', f: v => Math.round(v), crm: true },
  ];

  /* Cifras del corte */
  function metrics(D, D2, opts) {
    opts = opts || {};
    const ACT = D.C.filter(c => c.act), conAsg = ACT.filter(c => c.s === 'P').length, banca = ACT.length - conAsg;
    const nom = opts.nom || NOM, nomTot = nom.P + nom.BC + nom.BN + nom.BS, bancaCost = nom.BC + nom.BN + nom.BS;
    const P = D.P.map(p => Object.assign({}, p, { pr: fx(p.pr), cl: String(p.cl).trim() }));
    const enCurso = P.filter(p => p.est === 'EN CURSO'), sinG = enCurso.filter(p => p.sp), venc = P.filter(p => p.v);
    const rec = D.E.filter(e => e.rec), expOk = ACT.filter(c => c.d === 7).length;
    const A = D.A.map(a => Object.assign({}, a, { pr: fx(a.pr) }));
    const por30 = A.filter(a => a.dd != null && a.dd >= 0 && a.dd <= 30), venA = A.filter(a => a.ev === 'VENCIDA');
    const hz = D.H.filter(h => h.a === 0), hl = D.H.filter(h => h.a < 2);
    const m = {
      activos: ACT.length, enProyecto: conAsg, banca, costoBanca: bancaCost, pesoBanca: bancaCost / nomTot * 100, nomina: nomTot, utilizacion: ACT.length ? conAsg / ACT.length * 100 : 0,
      proyectosCurso: enCurso.length, sinGente: sinG.length, vencidos: venc.length, sinPM: P.filter(p => !p.pm).length,
      habSinExperto: hz.length, habRiesgo: hl.length, expOk, expPct: ACT.length ? expOk / ACT.length * 100 : 0,
      equiposRecuperar: rec.length, valorRecuperar: rec.reduce((s, e) => s + (e.costo || 0), 0), asigSinRol: A.filter(a => !a.rol).length, bajasSinFecha: D.C.filter(c => !c.act && !c.bf).length,
      libresConsultoria: ACT.filter(c => c.s === 'BC').length,
    };
    m._l = {
      sinGente: sinG.map(p => fx(p.pr) + ' (' + p.cl + ')'), vencidos: venc.map(p => p.pr + ' (' + p.cl + ')'), por30: por30.map(a => a.n + ' en ' + a.pr), venA: venA.map(a => a.pr + ' (' + a.cl + ')'),
      hz: hz.map(h => h.d), por30n: por30.length, venAn: venA.length,
    };
    if (opts.crm) { m.ventaEsperada = opts.crm.pond; m.personasPedidas = opts.crm.need; m.oportunidadesAbiertas = opts.crm.nOpen; }
    return m;
  }

  /* Un corte guardable (solo números) */
  function snapshot(D, D2, opts) {
    const m = metrics(D, D2, opts), s = { fecha: (opts && opts.fecha) || '', ts: Date.now() };
    KPI.forEach(d => { if (m[d.k] != null) s[d.k] = m[d.k]; });
    s.activos = m.activos; s.nomina = m.nomina; s.valorRecuperar = m.valorRecuperar; s.proyectosCurso = m.proyectosCurso;
    return s;
  }

  /* Comparar dos cortes: devuelve una línea por cifra con si mejoró o empeoró */
  function diff(prev, cur) {
    const out = [];
    KPI.forEach(d => {
      if (prev[d.k] == null || cur[d.k] == null) return;
      const a = prev[d.k], b = cur[d.k], dl = b - a, eps = Math.abs(a) < 100 ? 0.0001 : 0.5;
      const dir = Math.abs(dl) < eps ? 'same' : dl > 0 ? 'up' : 'down';
      const verdict = dir === 'same' || d.good === 'none' ? 'same' : dir === d.good ? 'better' : 'worse';
      out.push({ k: d.k, l: d.l, a, b, dl, dir, verdict, fa: d.f(a), fb: d.f(b), fd: (dl > 0 ? '+' : dl < 0 ? '−' : '') + d.f(Math.abs(dl)) });
    });
    return out;
  }

  /* Alertas en palabras simples. crm: {pond, need, nOpen, libres, mode} opcional */
  function build(D, D2, opts) {
    opts = opts || {};
    const m = metrics(D, D2, opts), L = m._l, urgent = [], watch = [], good = [];
    if (m.sinGente) urgent.push({ t: plural(m.sinGente, 'proyecto en curso sin nadie asignado', 'proyectos en curso sin nadie asignado'), d: L.sinGente.join(', ') + '. Hay ' + m.libresConsultoria + ' personas libres en consultoría que podrían cubrirlos.', go: 'staff', gl: 'Asistente de staffing', cat: 'proyectos' });
    if (m.vencidos) urgent.push({ t: plural(m.vencidos, 'proyecto vencido sigue abierto', 'proyectos vencidos siguen abiertos'), d: L.vencidos.join(', ') + '. Hay que renovar o cerrar.', go: 'clientes', gl: 'Clientes', cat: 'proyectos' });
    if (L.por30n) urgent.push({ t: plural(L.por30n, 'asignación termina en los próximos 30 días', 'asignaciones terminan en los próximos 30 días'), d: L.por30.slice(0, 4).join('; ') + (L.por30n > 4 ? '…' : '') + '. Hay que buscarles el siguiente proyecto.', go: 'pron', gl: 'Pronóstico de banca', cat: 'gente' });
    if (m.pesoBanca > 10) urgent.push({ t: 'La banca cuesta ' + mm(m.costoBanca) + ' al mes', d: m.banca + ' personas libres: ' + m.pesoBanca.toFixed(1) + '% de la nómina (la meta es 10% o menos).', go: 'depto', gl: 'Por departamento', cat: 'gente' });
    if (m.equiposRecuperar) urgent.push({ t: plural(m.equiposRecuperar, 'equipo sigue a nombre de alguien que ya se fue', 'equipos siguen a nombre de alguien que ya se fue'), d: 'Valor conocido: ' + mon(m.valorRecuperar) + '.', go: 'activos', gl: 'Inventario', cat: 'equipos' });
    if (L.venAn) watch.push({ t: plural(L.venAn, 'asignación ya venció', 'asignaciones ya vencieron'), d: L.venA.slice(0, 3).join(', ') + '.', go: 'asig', gl: 'Asignaciones', cat: 'gente' });
    if (m.asigSinRol) watch.push({ t: plural(m.asigSinRol, 'asignación sin rol', 'asignaciones sin rol'), d: 'Sin rol no se puede costear ni buscar perfiles.', go: 'asig', gl: 'Asignaciones', cat: 'datos' });
    if (m.sinPM) watch.push({ t: plural(m.sinPM, 'proyecto sin responsable (PM)', 'proyectos sin responsable (PM)'), d: 'Nadie responde por ellos.', go: 'clientes', gl: 'Clientes', cat: 'proyectos' });
    if (m.habSinExperto) watch.push({ t: plural(m.habSinExperto, 'habilidad sin ningún experto', 'habilidades sin ningún experto'), d: L.hz.slice(0, 6).join(', ') + '.', go: 'matriz', gl: 'Matriz de habilidades', cat: 'gente' });
    if (m.bajasSinFecha) watch.push({ t: plural(m.bajasSinFecha, 'baja sin fecha', 'bajas sin fecha'), d: 'Sin fecha no se puede medir la rotación.', go: 'colab', gl: 'Colaboradores', cat: 'datos' });
    if (m.expPct < 100) watch.push({ t: 'Expedientes completos: ' + m.expOk + ' de ' + m.activos, d: 'Faltan documentos en ' + (m.activos - m.expOk) + ' personas.', go: 'colab', gl: 'Colaboradores', cat: 'datos' });
    let crm = null;
    if (opts.crm && opts.crm.n) {
      const c = opts.crm; crm = { t: 'Del CRM: se espera vender ' + mm(c.pond) + (c.nOpen != null ? ' en ' + plural(c.nOpen, 'oportunidad abierta', 'oportunidades abiertas') : ''), d: c.need != null ? 'Esos tratos pedirían unas ' + Math.round(c.need) + ' personas y hoy hay ' + c.libres + ' libres en consultoría: ' + (c.libres >= c.need ? 'alcanzan.' : 'faltarían.') : 'Revisa si hay gente libre para cubrirlos.', go: 'crm', gl: 'Integración CRM', demo: c.mode === 'demo', cat: 'ventas' };
      if (c.need != null && c.libres >= c.need) good.push({ t: 'Hay gente libre para lo que se está vendiendo', d: 'Hay ' + c.libres + ' personas libres en consultoría contra ' + Math.round(c.need) + ' que pedirían los tratos.', cat: 'ventas' });
    }
    if (opts.prev) diff(opts.prev, snapshot(D, D2, opts)).filter(x => x.verdict === 'better').slice(0, 4).forEach(x => good.push({ t: x.l + ' mejoró', d: x.fa + ' → ' + x.fb + ' desde el corte anterior.', cat: 'buenas' }));
    const head = urgent.length ? 'Esta semana hay ' + plural(urgent.length, 'cosa urgente', 'cosas urgentes') + ' y ' + plural(watch.length, 'más que vigilar', 'más que vigilar') + '.' : 'Esta semana no hay nada urgente; hay ' + plural(watch.length, 'cosa que vigilar', 'cosas que vigilar') + '.';
    const cifras = [
      { t: 'Utilización: ' + m.utilizacion.toFixed(1) + '%', d: m.enProyecto + ' de ' + m.activos + ' personas están en un proyecto (la meta es 85%).' },
      { t: 'Personas libres (banca): ' + m.banca, d: 'Cuestan ' + mm(m.costoBanca) + ' al mes: ' + m.pesoBanca.toFixed(1) + '% de la nómina (la meta es 10% o menos). ' + m.libresConsultoria + ' son de consultoría.' },
      { t: 'Proyectos en curso sin gente: ' + m.sinGente, d: 'De ' + m.proyectosCurso + ' en curso. Además hay ' + m.vencidos + ' vencidos abiertos y ' + m.sinPM + ' sin responsable.' },
      { t: 'Habilidades sin ningún experto: ' + m.habSinExperto, d: m.habRiesgo + ' habilidades tienen menos de 2 expertos.' },
      { t: 'Expedientes completos: ' + m.expPct.toFixed(0) + '%', d: m.expOk + ' de ' + m.activos + ' personas.' },
      { t: 'Equipos por recuperar: ' + m.equiposRecuperar, d: 'Valor conocido: ' + mon(m.valorRecuperar) + '.' },
    ].concat(crm ? [{ t: 'Venta esperada (CRM): ' + mm(opts.crm.pond), d: crm.d + (crm.demo ? ' (datos de ejemplo)' : '') }] : []);
    return { fecha: opts.fecha || '', head, urgent, watch, good, crm, cifras, aud: 'todo', m, resumen: m.enProyecto + ' de ' + m.activos + ' personas están en proyecto; las otras ' + m.banca + ' están libres y cuestan ' + mm(m.costoBanca) + ' al mes.' };
  }

  /* "Qué recibe" cada persona: el mismo resumen, recortado según lo que le interesa */
  const AUD = {
    todo: { n: 'Todo: urgente, vigilar, ventas y buenas noticias', corto: 'Todo', tono: 'blue' },
    urgente: { n: 'Solo lo urgente', corto: 'Solo urgente', tono: 'bad' },
    urg_vig: { n: 'Urgente y para vigilar (sin ventas ni buenas noticias)', corto: 'Urgente y vigilar', tono: 'warn' },
    ventas: { n: 'Solo ventas: lo que dice el CRM y si hay gente para cubrirlo', corto: 'Solo ventas', tono: 'blue' },
    gente: { n: 'Solo gente: banca, asignaciones por terminar y habilidades', corto: 'Solo gente', tono: 'blue' },
    proyectos: { n: 'Solo proyectos: sin gente, vencidos y sin responsable', corto: 'Solo proyectos', tono: 'blue' },
    orden: { n: 'Solo equipos y datos pendientes: equipos por recuperar, expedientes y bajas', corto: 'Equipos y datos', tono: 'gray' },
    buenas: { n: 'Solo buenas noticias: lo que mejoró', corto: 'Buenas noticias', tono: 'ok' },
    cifras: { n: 'Solo las cifras clave (se lee en un minuto)', corto: 'Cifras clave', tono: 'gray' },
  };
  const AUD_CATS = { gente: ['gente'], proyectos: ['proyectos'], orden: ['equipos', 'datos'] };
  const AUD_TEMA = { gente: 'En gente', proyectos: 'En proyectos', orden: 'En equipos y datos' };
  function forAudience(a, c) {
    if (!c || c === 'todo' || !AUD[c]) return Object.assign({}, a, { aud: 'todo', cifras: null });
    const o = Object.assign({}, a, { aud: c, cifras: null }), cats = AUD_CATS[c];
    if (c === 'urgente') { o.watch = []; o.good = []; o.crm = null; o.head = a.urgent.length ? 'Esta semana hay ' + plural(a.urgent.length, 'cosa urgente', 'cosas urgentes') + '.' : 'Esta semana no hay nada urgente.'; }
    else if (c === 'urg_vig') { o.good = []; o.crm = null; }
    else if (c === 'ventas') { o.urgent = []; o.watch = []; o.good = a.good.filter(x => x.cat === 'ventas'); o.head = a.crm ? 'Esto es lo que dice el CRM esta semana.' : 'Todavía no hay datos del CRM, así que no hay ventas que contar.'; }
    else if (c === 'buenas') { o.urgent = []; o.watch = []; o.crm = null; o.good = a.good.filter(x => x.cat === 'buenas' || x.cat === 'ventas'); o.head = o.good.length ? 'Lo que mejoró desde el corte anterior.' : 'Esta semana no hay mejoras que contar todavía.'; }
    else if (c === 'cifras') { o.urgent = []; o.watch = []; o.good = []; o.crm = null; o.cifras = a.cifras; o.head = 'Las cifras clave de esta semana.'; }
    else if (cats) {
      o.urgent = a.urgent.filter(x => cats.includes(x.cat)); o.watch = a.watch.filter(x => cats.includes(x.cat)); o.good = []; o.crm = null;
      o.head = o.urgent.length ? AUD_TEMA[c] + ' hay ' + plural(o.urgent.length, 'cosa urgente', 'cosas urgentes') + (o.watch.length ? ' y ' + plural(o.watch.length, 'más que vigilar', 'más que vigilar') : '') + '.' : o.watch.length ? AUD_TEMA[c] + ' no hay nada urgente; hay ' + plural(o.watch.length, 'cosa que vigilar', 'cosas que vigilar') + '.' : AUD_TEMA[c] + ' no hay nada urgente ni que vigilar esta semana.';
    }
    return o;
  }
  const SUBJ = { ventas: 'Resumen de ventas', buenas: 'Buenas noticias de la semana', cifras: 'Cifras clave de la semana', gente: 'Gente', proyectos: 'Proyectos', orden: 'Equipos y datos' };
  /* Asunto del correo según lo que recibe cada quien */
  function subject(a, test) {
    const n = a.urgent.length, s = SUBJ[a.aud] || 'Resumen semanal', cola = ['ventas', 'buenas', 'cifras'].includes(a.aud) ? '' : ': ' + (n ? plural(n, 'cosa urgente', 'cosas urgentes') : 'sin urgentes');
    return (test ? '[Prueba] ' : '') + 'OT Consulting · ' + s + cola + (a.fecha ? ' · datos al ' + a.fecha : '');
  }

  /* Correo en texto y en HTML con estilos en línea (los correos no cargan hojas de estilo) */
  function text(a, baseUrl) {
    const sec = (t, L) => L.length ? '\n' + t + '\n' + L.map(x => '- ' + x.t + (x.d ? '\n  ' + x.d : '')).join('\n') + '\n' : '';
    return 'Resumen semanal de OT Consulting' + (a.fecha ? ' · datos al ' + a.fecha : '') + '\n\n' + a.resumen + '\n' + a.head + '\n' + sec('URGENTE', a.urgent) + sec('PARA VIGILAR', a.watch) + (a.crm ? sec('VENTAS (CRM)' + (a.crm.demo ? ' · DATOS DE EJEMPLO' : ''), [a.crm]) : '') + sec('BUENAS NOTICIAS', a.good) + (a.cifras ? sec('CIFRAS CLAVE', a.cifras) : '') + (baseUrl ? '\nAbrir el tablero: ' + baseUrl + '\n' : '') + '\nSolo lectura: este correo no cambia nada en el ERP ni en el CRM.';
  }
  function html(a, baseUrl) {
    const row = (x, c, bg) => `<tr><td style="padding:10px 14px;border-left:4px solid ${c};background:${bg};border-radius:6px"><div style="font-weight:700;font-size:15px;color:#111">${esc(x.t)}</div>${x.d ? `<div style="font-size:13px;color:#4b5563;margin-top:2px;line-height:1.45">${esc(x.d)}</div>` : ''}${x.gl && baseUrl ? `<a href="${esc(baseUrl)}/#/${esc(x.go)}" style="font-size:12px;color:#1d4ed8;text-decoration:none;font-weight:600">Ver en ${esc(x.gl)} →</a>` : ''}</td></tr><tr><td style="height:8px"></td></tr>`;
    const sec = (t, c, bg, L) => L.length ? `<tr><td style="padding:16px 0 6px;font-size:12px;font-weight:800;letter-spacing:.08em;color:${c}">${t}</td></tr>${L.map(x => row(x, c, bg)).join('')}` : '';
    return `<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Inter,Segoe UI,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
    <tr><td style="background:#111;color:#fff;padding:22px 24px;border-radius:14px"><div style="font-size:11px;font-weight:800;letter-spacing:.12em;color:#fca5a5">RESUMEN SEMANAL${a.fecha ? ' · DATOS AL ' + esc(a.fecha.toUpperCase()) : ''}</div><div style="font-size:20px;font-weight:800;line-height:1.3;margin-top:6px">${esc(a.resumen)}</div><div style="font-size:14px;color:#e5e7eb;margin-top:8px">${esc(a.head)}</div></td></tr>
    ${sec('URGENTE', '#b91c1c', '#fef2f2', a.urgent)}${sec('PARA VIGILAR', '#b45309', '#fffbeb', a.watch)}${a.crm ? sec('VENTAS (CRM)' + (a.crm.demo ? ' · DATOS DE EJEMPLO' : ''), '#1d4ed8', '#eff6ff', [a.crm]) : ''}${sec('BUENAS NOTICIAS', '#15803d', '#f0fdf4', a.good)}${a.cifras ? sec('CIFRAS CLAVE', '#1f2937', '#f3f4f6', a.cifras) : ''}
    <tr><td style="padding:18px 0 4px;font-size:12px;color:#6b7280;line-height:1.5">${baseUrl ? `<a href="${esc(baseUrl)}" style="color:#1d4ed8;font-weight:700">Abrir el tablero</a> · ` : ''}Solo lectura: este correo no cambia nada en el ERP ni en el CRM.</td></tr></table></td></tr></table></body></html>`;
  }
  return { KPI, metrics, snapshot, diff, build, text, html, mon, mm, AUD, forAudience, subject };
});
