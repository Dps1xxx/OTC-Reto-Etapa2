/* Asistente del ERP, parte 3: pone al día al asistente con todo lo nuevo (CRM, Clientes con CRM, Conclusiones, Indicadores del CRM,
   Cargar archivos, Alertas por correo, Historial mensual, Costo por hora, glosario, plan de acción, novedades y mapa del sitio).
   Lee las cifras en vivo de los módulos (O.crm, O.concl, O.alertas, O.hist) para no quedarse desactualizado. No da correos ni datos personales. */
(function () {
'use strict';
const C = window.OTCChat, O = window.OTCApp;
if (!C || !O) return;
const D = O.D, ACT = O.ACT;
const { ans, ask, chip, table, esc, mon } = C;
let at = 0; const X = f => C.EXT.pre.splice(at++, 0, f); // en orden de registro, antes de los ganchos anteriores
const A = (intent, html, chips, ctx) => ans(html, chips || [], ctx || {}, intent);
const li = t => `<div class="li">${t}</div>`;
const nrm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const ck = s => String(s || '').trim().toUpperCase().slice(0, 5);
const M = (n, d) => n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + ' M' : mon(n);
const modName = k => (O.MODS.find(m => m.k === k) || {}).n || k;
const open = (k, label) => ask('abrir ' + OPENK[k], label || modName(k));

/* palabras que abren cada módulo con “abrir …” (el clic de las tarjetas usa C.OPEN) */
const OPENK = { alertas: 'alertas', historial: 'historial', concl: 'conclusiones', carga: 'cargar archivos', crm: 'crm', clientes: 'clientes', sim: 'costo por hora', red: 'quien trabaja donde', ind: 'indicadores' };
Object.assign(C.OPEN, { alertas: 'alertas', 'alertas por correo': 'alertas', historial: 'historial', 'historial mensual': 'historial', 'costo por hora': 'sim', calculadora: 'sim', conclusiones: 'concl', 'cargar archivos': 'carga', crm: 'crm', clientes: 'clientes', 'quien trabaja donde': 'red', indicadores: 'ind' });

const crm = () => O.crmNums ? O.crmNums() : { n: 0, open: [], won: [], pond: 0, need: 0, libres: 0, mode: 'none', covOk: 0, covAll: 0 };
const demoNote = c => c.mode === 'demo' ? `<p class="fine">Ojo: son <b>datos de ejemplo (ficticios)</b>, no ventas reales. Sirven para ver cómo se vería con el CRM conectado.</p>` : '';
const noCrm = () => A('crm_none', `<p>Todavía no hay datos del CRM cargados.</p><p>Abre ${open('crm', 'Integración CRM')} y toca <b>Usar datos de ejemplo</b>, importa un archivo o conecta tu CRM.</p>`, ['como conecto el crm', 'para que sirve conectar el crm']);

/* ---------- mapa del sitio: una línea por módulo ---------- */
const MOD_D = {
  dash: 'El panorama: personas, banca, nómina, lo urgente y las tarjetas por departamento.', concl: 'La conclusión, las 11 preguntas del reto respondidas y el plan de acción.', ind: 'Los indicadores con meta y semáforo, incluidos los del CRM.',
  historial: 'Qué mejoró y qué empeoró mes a mes, con cortes que guardas tú.', alertas: 'El resumen semanal por correo: vista previa, a quién le llega y cómo activarlo.', colab: 'Las personas con su situación, expediente y equipos.',
  matriz: 'Quién sabe qué, con etiquetas de riesgo por habilidad.', asig: 'Quién está en qué proyecto, con rol y fechas.', sim: 'Calculadora de costo por hora y margen de un equipo.', staff: 'Propone candidatos de la banca para un proyecto sin gente.',
  pron: 'Cuánta gente queda libre en 30, 60, 90 días o más.', red: 'Tarjetas por cliente: quién trabaja dónde, habilidades en riesgo y banca.', carga: 'Sube Excel, CSV, JSON o PDF y compáralo con el ERP.', crm: 'Oportunidades del CRM cruzadas con la banca; conexión por API/JSON.',
  hab: 'Catálogo de habilidades.', roles: 'Catálogo de puestos con costo por hora y uso.', clientes: 'Clientes con proyectos, oportunidades del CRM y prospectos.', activos: 'Inventario de equipos y los que faltan por recuperar.',
};

/* ================= qué trajo la última sincronización del CRM ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length) return null;
  if (!(/\bsincroniz\w*\b/.test(q) && /\b(que|cuales?|cuantas?)\b.*\b(cambi\w*|trajo|trajeron|llego|llegaron|hubo|nuevas?|nuevos?|diferenc\w*)\b|\bultima sincronizacion\b/.test(q) || /\b(que|cuales?) (trajo|cambio|cambiaron|hay de nuevo) (en )?(el|la|lo)? ?(crm|sincronizacion)\b/.test(q))) return null;
  const K = O.crm && O.crm.CRM, d = K && K.diff;
  if (!d) return A('crm_diff_none', `<p>Todavía no hay una sincronización de verdad que comparar.</p><p>Abre ${open('crm', 'Integración CRM')}, elige <b>CRM de muestra</b> y toca <b>Sincronizar</b>: te muestro qué oportunidades llegaron, cuáles cambiaron y cómo se movieron los números del ERP.</p>`, ['que es el crm de muestra', 'como conecto el crm']);
  const n = d.nuevas.length + d.cambios.length + d.quitadas.length, S = (a, b) => `${a} → ${b}`;
  const rows = [['Venta esperada', S(M(d.a.pond), M(d.b.pond))], ['Personas que pedirán las ventas', S(Math.round(d.a.need), Math.round(d.b.need))], ['Oportunidades abiertas', S(d.a.nOpen, d.b.nOpen)], ['Dinero ya ganado', S(M(d.a.ganado), M(d.b.ganado))]];
  const L = [].concat(d.nuevas.map(o => li(`<b>Nueva</b> · ${esc(o.cli || 'Sin cliente')} · ${esc(o.nom)} · ${o.monto != null ? mon(o.monto) : 'sin monto'} (${esc(o.etapa)})`)), d.cambios.map(x => li(`<b>Cambió</b> · ${esc(x.o.cli || 'Sin cliente')} · ${esc(x.o.nom)} — ${x.c.map(esc).join('; ')}`)), d.quitadas.map(o => li(`<b>Ya no viene</b> · ${esc(o.cli || 'Sin cliente')} · ${esc(o.nom)}`)));
  const note = K.mode === 'demo' ? `<p class="fine">Son <b>datos de ejemplo</b> del CRM de muestra, no ventas reales.</p>` : '';
  return A('crm_diff', d.first ? `<p>La última sincronización fue la <b>primera carga</b>: llegaron <b>${d.nuevas.length}</b> oportunidades.</p>${note}<p>${open('crm', 'Abrir Integración CRM')}</p>` : n ? `<p>La última sincronización (${esc(d.at)}) trajo <b>${n}</b> ${n === 1 ? 'cambio' : 'cambios'}:</p>${L.join('')}<p>Así se movieron los números del ERP:</p>${table(['Cifra', 'Antes → después'], rows)}${note}<p>${open('crm', 'Ver el detalle en Integración CRM')}</p>` : `<p>La última sincronización (${esc(d.at)}) <b>no trajo cambios</b>: el CRM tenía lo mismo que ya está en el tablero.</p>${note}`, ['cuanto se espera vender', 'hay gente para las ventas del crm']);
});

/* ================= navegación directa ================= */
X(e => {
  const q = e.qn;
  const m = /\b(abrir|abre|abreme|ir a|ve a|vamos a|llevame a|llevame al|muestrame|ensename|quiero ver|quiero ir a)\b/.test(q) && !e.person ? [[/\balertas?\b|correo semanal/, 'alertas'], [/\bhistorial\b|\bcortes\b/, 'historial'], [/\bconclusi/, 'concl'], [/cargar archivos|subir archivos/, 'carga'], [/\bcrm\b|integracion/, 'crm'], [/costo por hora|calculadora/, 'sim'], [/quien trabaja donde/, 'red']].find(x => x[0].test(q)) : null;
  if (m) { O.go(m[1]); return A('nav3', `<p>Listo, te llevé a <b>${esc(modName(m[1]))}</b>. ${esc(MOD_D[m[1]] || '')}</p>`, ['que hay de nuevo', 'ayuda']); }
  return null;
});

/* ================= mapa del sitio, novedades, por dónde empiezo ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length) return null;
  if (/\b(que )?(modulos|pantallas|secciones|apartados)\b.*\b(hay|tiene|tienes|existen)\b|\bmapa del sitio\b|\bque (tiene|trae|incluye) (la pagina|el sitio|esta demo|la demo|el tablero)\b|\btodo lo que (tiene|puedo ver)\b|\bque hay en el menu\b|\blista de modulos\b/.test(q)) {
    const L = O.MODS.filter(m => m.k).map(m => li(`${open(m.k, m.n)} <span class="fine">· ${esc(MOD_D[m.k] || m.t)}</span>`));
    return A('site_map', `<p>La página tiene <b>${L.length} módulos</b>:</p>${L.join('')}`, ['que hay de nuevo', 'por donde empiezo']);
  }
  if (/\b(que hay de nuevo|que es lo nuevo|novedades|que cambio|que agregaste|que agregaron|ultimas mejoras|ultimos cambios|que mejoraste|que le agregaste)\b/.test(q))
    return A('whats_new', `<p>Lo más nuevo:</p>${li(`<b>Alertas por correo</b> · resumen con lo urgente, que mandas con un toque desde tu correo y un recordatorio cada lunes; sin cuentas ni llaves. ${open('alertas')}`)}${li(`<b>Historial mensual</b> · qué mejoró y qué empeoró desde el corte anterior. ${open('historial')}`)}${li(`<b>CRM de muestra</b> · un CRM de ejemplo que se sincroniza de verdad por API, sin configurar nada, y muestra qué cambió. ${open('crm')}`)}${li(`<b>CRM por API / JSON</b> · conexión a un CRM propio (por ejemplo en Vercel) y botón para ver los campos que trae. ${open('crm')}`)}${li(`<b>Conclusiones</b> · las 11 preguntas del reto respondidas y el plan de acción. ${open('concl')}`)}${li(`<b>Clientes con CRM</b> · oportunidades y prospectos junto a los proyectos. ${open('clientes')}`)}${li(`<b>Cargar archivos</b> · Excel, CSV, JSON y PDF con revisión y comparación contra el ERP. ${open('carga')}`)}${li(`<b>Costo por hora</b> · calculadora de equipo, costo y margen. ${open('sim')}`)}`, ['que modulos hay', 'por donde empiezo']);
  if (/\b(por donde (empiezo|comienzo|inicio|arranco)|primeros pasos|como empiezo|que veo primero|guia de inicio|tutorial)\b/.test(q))
    return A('start_here', `<p>Depende de lo que quieras resolver:</p>${li(`<b>¿Quién está libre?</b> · ${ask('abrir por departamento', 'Por departamento')} (en Resumen)`)}${li(`<b>¿Quién cubre un proyecto sin gente?</b> · ${ask('abrir staffing', 'Asistente de staffing')}`)}${li(`<b>¿Cuánto cuesta una hora?</b> · ${open('sim', 'Costo por hora')}`)}${li(`<b>¿Qué se está vendiendo?</b> · ${open('crm', 'Integración CRM')}`)}${li(`<b>¿Qué concluimos?</b> · ${open('concl', 'Conclusiones')}`)}${li(`<b>¿Qué cambió desde el mes pasado?</b> · ${open('historial', 'Historial mensual')}`)}`, ['que modulos hay', 'que hay de nuevo']);
  return null;
});

/* ================= CRM ================= */
const WHYCRM = [['Oportunidades y montos', 'cuánto se espera vender y a quién', 'Clientes y Resumen'], ['Etapa y probabilidad', 'qué tan seguro es cada trato', 'Pronóstico de ventas'], ['Fechas y personas', 'cuándo arrancan y cuánta gente piden', '¿Hay gente?'], ['Tratos ganados', 'borradores de proyecto para pasar al ERP', 'Del CRM al ERP']];
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.skills.length || e.ind) return null;
  const crmQ = /\bcrm\b|\boportunidades?\b|\bpipeline\b|\bventas?\b|\bvender\b|\bvendiendo\b|\bvendido\b|\bprospectos?\b|\bpronostico de ventas\b/.test(q);
  if (!crmQ) return null;
  const c = crm();
  if (/\bmuestra\b|\b(crm|conector) (de )?(prueba|ejemplo|falso|ficticio|generico|demo)\b|\bsin (tener )?(un |el |ningun )?crm\b|\bno (hay|tengo|tenemos|existe) (un |el |ningun )?crm\b|\bprobar (el )?(conector|crm)\b|\bantes de (tener|conectar) (el |un )?crm\b|\bcomo (funciona|pruebo|se prueba) (sin|el conector)\b/.test(q)) {
    const K = O.crm && O.crm.CRM, live = K && K.via === 'muestra';
    return A('crm_sample', `<p><b>El CRM de muestra</b> es un CRM de <b>ejemplo</b> (ficticio, solo lectura) que responde por API con la misma forma que lo haría uno real. Sirve para ver todo funcionando sin pedirle nada a la empresa.</p>${li('<b>Funciona ya</b>: no pide variables, token ni clave. En ' + open('crm', 'Integración CRM') + ' toca <b>CRM de muestra → Sincronizar</b>.')}${li('Usa el <b>mismo conector</b> que usará el CRM real: lee la lista, entiende los campos, pide la página siguiente y calcula qué cambió.')}${li('Al sincronizar se actualizan Resumen, Clientes, Indicadores, Alertas y este asistente, con los datos marcados como ejemplo.')}${li('Con el CRM real solo cambian las variables de Vercel (<code>CRM_BASE_URL</code>, <code>CRM_PATH</code>, <code>CRM_TOKEN</code>, <code>CRM_ACCESS_KEY</code>); la pantalla y el resto del tablero no cambian.')}${live ? `<p>Ahora mismo ya está sincronizado: <b>${K.opps.length}</b> oportunidades de ejemplo.</p>` : ''}<p class="fine">Lo que no puede mostrar es el CRM de la empresa: ese depende de que lo conecten.</p>`, ['que trajo la ultima sincronizacion', 'como conecto el crm', 'cuanto se espera vender']);
  }
  if (/\b(variables?|env|entorno)\b/.test(q) && /\bcrm\b|\bapi\b|\bjson\b/.test(q))
    return A('crm_vars', `<p>Variables del CRM en Vercel:</p>${li('<b>Siempre:</b> <code>CRM_PROVIDER</code>, <code>CRM_TOKEN</code>, <code>CRM_ACCESS_KEY</code>')}${li('<b>Modo API / JSON (rest):</b> <code>CRM_BASE_URL</code> y <code>CRM_PATH</code>')}${li('<b>Opcionales:</b> <code>CRM_AUTH</code>, <code>CRM_AUTH_HEADER</code>, <code>CRM_AUTH_QUERY</code>, <code>CRM_USER</code>, <code>CRM_HEADERS</code>, <code>CRM_METHOD</code>, <code>CRM_BODY</code>, <code>CRM_ARRAY_PATH</code>, <code>CRM_NEXT_PATH</code>, <code>CRM_PAGE_PARAM</code>, <code>CRM_PAGE_MAX</code>, <code>CRM_FIELD_MAP</code>')}<p class="fine">Cada una está explicada en <code>api/_crm.js</code> y en <code>variables-vercel.example</code>.</p>`, ['como conecto el crm']);
  if (/\b(para que sirve|que es|que significa|por que|porque|que gano|que ventaja|que beneficio|importa|importante|sirve conectar|conviene)\b/.test(q) && /\bcrm\b/.test(q))
    return A('crm_why', `<p><b>El ERP sabe cuánto cuesta la gente; el CRM sabe cuánto se va a vender.</b> Casi todo el dinero vive en el CRM: montos, probabilidades, fechas de firma y tarifas.</p><p>Conectado, responde lo que ninguno puede solo: <b>¿tendremos trabajo para la gente en banca y nos deja margen?</b> Los datos se actualizan solos desde el CRM y pasan al ERP para simplificar el trabajo.</p>${li('Las oportunidades ganadas se vuelven borradores de proyecto en ' + open('crm', 'Del CRM al ERP') + '.')}${li('Se ve cuántas personas pedirá lo vendido contra las libres.')}${li('Alertas e historial cuentan también lo que se está vendiendo.')}`, ['que datos se actualizan con el crm', 'como conecto el crm', 'hay gente para las ventas del crm']);
  if (/\b(que datos|que se actualiza|que se actualizan|que cambia|que se alimenta|que se pasa|que pasa al erp)\b/.test(q) && /\bcrm\b/.test(q))
    return A('crm_updates', `<p>Al conectar el CRM se actualizan solos:</p>${WHYCRM.map(w => li(`<b>${w[0]}</b> · ${w[1]} <span class="fine">(${w[2]})</span>`)).join('')}`, ['para que sirve conectar el crm', 'como conecto el crm']);
  // cómo conectar / API / JSON / Vercel / variables
  if (/\b(conecto|conectar|conecta|conectarlo|conexion|configuro|configurar|integrar|integro|vincular|enlazar|ligar|api|json|vercel|variables?|token|hubspot|pipedrive|salesforce|zoho|dynamics|rest)\b/.test(q) && /\bcrm\b|\bapi\b|\bjson\b|\bvercel\b|\bhubspot|\bpipedrive|\bsalesforce|\bzoho|\bdynamics/.test(q) && !/\balerta/.test(q)) {
    const prov = /hubspot|pipedrive|salesforce/.exec(q);
    return A('crm_connect', `<p><b>Cómo se conecta el CRM</b> (solo lectura, el token nunca llega al navegador):</p>${li('<b>1.</b> En Vercel, en <i>Settings → Environment Variables</i>, define <code>CRM_PROVIDER</code> (' + (prov ? '<code>' + prov[0] + '</code>' : '<code>hubspot</code>, <code>pipedrive</code>, <code>salesforce</code> o <code>rest</code>') + '), <code>CRM_TOKEN</code> y <code>CRM_ACCESS_KEY</code>.')}${li('<b>2.</b> Un CRM propio o cualquier API que responda JSON (por ejemplo en Vercel) usa <code>rest</code>: agrega <code>CRM_BASE_URL</code> y <code>CRM_PATH</code>. Si hace falta: <code>CRM_AUTH</code> (bearer, header, basic, query o none), <code>CRM_ARRAY_PATH</code>, <code>CRM_NEXT_PATH</code> y <code>CRM_FIELD_MAP</code>.')}${li('<b>3.</b> Vuelve a desplegar.')}${li('<b>4.</b> En ' + open('crm', 'Integración CRM') + ' escribe la clave de acceso, toca <b>Probar conexión</b> y luego <b>Ver los campos que trae</b> para ver qué reconoce el tablero.')}${li('<b>5.</b> Toca <b>Sincronizar</b>: las oportunidades aparecen en Clientes, Resumen y Conclusiones.')}<p class="fine">¿Aún no hay CRM? Prueba todo con el <b>CRM de muestra</b> (sin variables). No me pases tokens ni correos: van solo en las variables de Vercel. El archivo <code>variables-vercel.example</code> del repositorio lista todas las variables.</p>`, ['que es el crm de muestra', 'que variables necesito para el crm', 'para que sirve conectar el crm']);
  }
  if (/\b(simul\w+|sincroniza\w*)\b/.test(q) && /\bcrm\b/.test(q))
    return A('crm_sim', `<p>En ${open('crm', 'Integración CRM')} tienes <b>Simular una sincronización</b>: con los datos de ejemplo cambia una oportunidad (por ejemplo, un trato que pasa a Ganada) y muestra <b>antes → después</b> en Resumen, Clientes e Indicadores. Sirve para ver cómo se actualiza todo cuando el CRM esté conectado. Con <b>Volver a los datos de ejemplo</b> se reinicia. Si prefieres una sincronización <b>de verdad</b>, elige <b>CRM de muestra</b> y toca Sincronizar.</p>`, ['que es el crm de muestra', 'como conecto el crm']);
  if (/\b(del crm al erp|pasar al erp|proyecto nuevo|borrador|borradores)\b/.test(q) && c.n)
    return A('crm_erp', `<p>En <b>Del CRM al ERP</b> cada trato ganado o en negociación se vuelve un <b>borrador de proyecto</b> con cliente, personas, fechas y un margen estimado. Hoy hay <b>${c.won.length}</b> ganadas y <b>${c.open.length}</b> abiertas.</p><p>${open('crm', 'Abrir Integración CRM')}</p>${demoNote(c)}`, ['cuanto se espera vender']);
  if (!c.n) return /\b(que es|para que|como|conecto|conectar)\b/.test(q) ? null : noCrm();
  // cifras en vivo
  const opps = O.crm.CRM.opps, byC = e.clients.length ? e.clients : null;
  if (byC) {
    const out = byC.map(x => { const k = ck(x.n), L = opps.filter(o => ck(o.cli) === k); return L.length ? `<p><b>${esc(x.n)}</b> · ${L.length} oportunidad(es)</p>${table(['Oportunidad', 'Etapa', 'Monto', 'Prob.'], L.map(o => [esc(o.nom), chip(o.etapa === 'Ganada' ? 'ok' : o.etapa === 'Perdida' ? 'bad' : 'blue', o.etapa), o.monto != null ? mon(o.monto) : '—', o.prob + '%']))}` : `<p><b>${esc(x.n)}</b> no tiene oportunidades en el CRM.</p>`; }).join('');
    return A('crm_client', out + demoNote(c) + `<p>${open('clientes', 'Ver en Clientes')}</p>`, ['cuanto se espera vender', 'hay gente para las ventas del crm']);
  }
  if (/\b(alcanza|alcanzan|suficiente|suficientes|cubre|cubrir|cubren|faltan|faltarian|sobran|banca)\b/.test(q) || /\b(hay|tenemos|tendremos|falta|faltaria|sobra) gente\b|\bgente (libre|para)\b/.test(q) || /\bpersonas (pedira|pediran|piden|necesita|necesitan)\b|\bcuanta gente (pedira|piden|necesita)\b/.test(q)) {
    const ok = c.libres >= c.need;
    return A('crm_gap', `<p>Los tratos del CRM pedirían unas <b>${Math.round(c.need)} personas</b> (ganadas + abiertas ponderadas por su probabilidad). Hoy hay <b>${c.libres}</b> libres en consultoría, así que <b>${ok ? 'alcanzan' : 'faltarían ' + Math.ceil(c.need - c.libres)}</b>.</p><p>${open('crm', 'Ver los perfiles y los tratos en ¿Hay gente?')}</p>${demoNote(c)}`, ['cuanto se espera vender', 'oportunidades abiertas']);
  }
  if (/\b(ganad[oa]s?|cerrad[oa]s?)\b/.test(q))
    return A('crm_won', `<p>Hay <b>${c.won.length}</b> oportunidades ganadas por <b>${mon(c.won.reduce((s, o) => s + (o.monto || 0), 0))}</b>.</p>${table(['Oportunidad', 'Cliente', 'Monto'], c.won.map(o => [esc(o.nom), esc(o.cli || '—'), o.monto != null ? mon(o.monto) : '—']))}${demoNote(c)}`, ['oportunidades abiertas']);
  if (/\b(abiertas?|activas?|pipeline|lista|cuales|cuantas|que oportunidades|tratos)\b/.test(q) && !/\bcuanto\b/.test(q)) {
    const L = c.open.slice().sort((a, b) => (b.monto || 0) * b.prob - (a.monto || 0) * a.prob).slice(0, 8);
    return A('crm_open', `<p>Hay <b>${c.open.length}</b> oportunidades abiertas (monto ${mon(c.open.reduce((s, o) => s + (o.monto || 0), 0))}). Las ${L.length} que más pesan:</p>${table(['Oportunidad', 'Cliente', 'Etapa', 'Monto', 'Prob.'], L.map(o => [esc(o.nom), esc(o.cli || '—'), esc(o.etapa), o.monto != null ? mon(o.monto) : '—', o.prob + '%']))}${demoNote(c)}<p>${open('crm', 'Ver el pipeline completo')}</p>`, ['cuanto se espera vender', 'hay gente para las ventas del crm']);
  }
  return A('crm_sales', `<p>Con las oportunidades abiertas se esperan vender <b>${M(c.pond)}</b> (monto × probabilidad), en <b>${c.open.length}</b> tratos. Hay <b>${c.won.length}</b> ganadas por ${M(c.won.reduce((s, o) => s + (o.monto || 0), 0))}.</p>${li(`Esos tratos pedirían unas <b>${Math.round(c.need)}</b> personas y hay <b>${c.libres}</b> libres: <b>${c.libres >= c.need ? 'alcanzan' : 'faltarían'}</b>.`)}${li(`Candidatos listos en la banca: <b>${c.covOk} de ${c.covAll}</b> tratos.`)}${demoNote(c)}<p>${open('crm', 'Abrir Integración CRM')}</p>`, ['hay gente para las ventas del crm', 'oportunidades abiertas', 'como conecto el crm']);
});

/* ================= Conclusiones y preguntas del reto ================= */
X(e => {
  const q = e.qn, K = O.concl;
  if (!K || e.person || e.projects.length || e.clients.length || e.skills.length) return null;
  const m = q.match(/\bp\s?(\d{1,2})\b/) || q.match(/\bpregunta (?:numero |no )?(\d{1,2})\b/);
  const row = m ? K.Q.find(x => x[0] === 'P' + +m[1]) : null;
  if (row && !/\bpersonas?\b.*\bp\d/.test(q)) return A('reto_q', `<p><b>${row[0]} · ${esc(row[2])}</b></p><p>${chip(row[4], K.SC[row[4]])} <b>${esc(row[3])}</b></p><p>${esc(row[5])}</p><p><b>Qué hacer:</b> ${esc(row[6])}</p><p>${ask('abrir ' + ({ staff: 'staffing', pron: 'pronostico' }[row[7]] || OPENK[row[7]] || row[7]), 'Ver en ' + row[8])}</p>`, ['las 11 preguntas', 'plan de accion']);
  if (/\b(las )?(11|once) preguntas\b|\bpreguntas del reto\b|\bpreguntas de negocio\b|\btodas las preguntas\b/.test(q))
    return A('reto_all', `<p>Las 11 preguntas del reto, con su respuesta:</p>${table(['', 'Pregunta', 'Respuesta', ''], K.Q.map(x => [ask('pregunta ' + x[0], x[0]), esc(x[2]), '<b>' + esc(x[3]) + '</b>', chip(x[4], K.SC[x[4]])]))}<p>${open('concl', 'Abrir Conclusiones')}</p>`, ['plan de accion', 'cual es la conclusion']);
  if (/\b(plan de accion|plan de trabajo|siguientes pasos|proximos pasos|que hago primero|que sigue|roadmap|hoja de ruta|que hacemos)\b/.test(q))
    return A('plan', `<p>El plan de acción:</p>${K.PLAN.map(p => `<p><b>${esc(p[0])}</b></p>${p[2].map(x => li('• ' + esc(x[0]))).join('')}`).join('')}<p>${open('concl', 'Ver el plan completo')}</p>`, ['las 11 preguntas', 'limitaciones del analisis']);
  if (/\b(limites|limitaciones|limitantes|que hay que tener presente|supuestos|que no se sabe|que falta (para|en el) analisis|advertencias)\b/.test(q) && /\b(analisis|conclusion|metas|datos|estudio|reto)\b/.test(q))
    return A('limits', `<p>Lo que hay que tener presente:</p>${K.LIM.map(x => li('• ' + esc(x))).join('')}`, ['plan de accion']);
  if (/\b(como (se )?llego|como llegaron|metodologia|como se hizo (el )?analisis|pasos del analisis|proceso del analisis|como se construyo)\b/.test(q))
    return A('path', `<p>Cómo se llegó a la conclusión:</p>${K.PATH.map(p => li(`<b>${esc(p[1])}</b> · ${esc(p[2])}`)).join('')}`, ['cual es la conclusion', 'las 11 preguntas']);
  if (/\b(cual es la conclusion|la conclusion|que concluyes|que concluyen|que concluimos|conclusiones?|resultado del analisis|resumen del analisis)\b/.test(q)) {
    const n = s => K.Q.filter(x => x[4] === s).length;
    return A('concl', `<p><b>OT no tiene falta de gente: tiene gente sin trabajo y trabajo sin gente.</b></p><p>Hay 45 personas libres que cuestan $1.99 M al mes, mientras 4 de 7 proyectos en curso no tienen a nadie. El problema es de asignación y de datos.</p><p>De las 11 preguntas: ${chip('bad', n('bad') + ' urgentes')} ${chip('warn', n('warn') + ' con ojo')} ${chip('ok', n('ok') + ' van bien')}.</p><p>${open('concl', 'Abrir Conclusiones')}</p>`, ['las 11 preguntas', 'plan de accion', 'limitaciones del analisis']);
  }
  return null;
});

/* ================= Cargar archivos ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length) return null;
  if (/\b(cargar|subir|importar|upload|sube|carga)\b.*\b(archivos?|excel|csv|json|pdf|xlsx|datos|tabla)\b|\b(archivos?|excel|csv|xlsx|pdf)\b.*\b(cargar|subir|importar|soporta|acepta|permite|formatos?)\b|\bformatos?\b.*\b(archivos?|acepta|soporta)\b|\bcargar archivos\b/.test(q))
    return A('files', `<p><b>Cargar archivos</b> lee <b>Excel (.xlsx), CSV, JSON y PDF</b> (hasta 25 MB) <b>en tu navegador</b>: nada se sube a ningún servidor.</p>${li('<b>Qué revisa:</b> columnas reconocidas, celdas vacías, duplicados y columnas sensibles (sueldos, correos, teléfonos), que se avisan para que no las compartas.')}${li('<b>Qué reconoce:</b> Colaboradores, Proyectos, Asignaciones, Equipos de cómputo y Oportunidades del CRM.')}${li('<b>Qué hace después:</b> lo compara con el ERP (qué ya existe, qué es nuevo, qué cambió) y puedes descargar el reporte en CSV.')}${li('<b>PDF:</b> extrae el texto para buscar datos de contratos o documentos.')}<p>${open('carga', 'Abrir Cargar archivos')}</p>`, ['como conecto el crm', 'que datos son sensibles']);
  if (/\bdatos?\b.*\bsensibles?\b|\bcolumnas? sensibles?\b/.test(q)) return A('files_sens', `<p>Al cargar un archivo se avisa si trae columnas como <b>sueldo, salario, CURP, RFC, NSS, correo, teléfono, contraseña, CLABE o domicilio</b>. Se leen solo en tu navegador, pero conviene quitarlas antes de compartir el archivo.</p>`, ['cargar archivos']);
  return null;
});

/* ================= Alertas por correo ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length || e.skills.length) return null;
  if (!(/\balertas?\b|\burgentes?\b.*\bsemana\b|\bque hay urgente\b|\bavisos?\b|\bnotificaciones?\b|\bcorreos? semanal(es)?\b|\bresumen (semanal|por correo)\b|\bresend\b|\bwhatsapp\b|\bcron\b|\brecordatorios?\b.*\b(lunes|resumen|semanal)\b|\b(mando|mandar|envio|enviar)\b.*\bresumen\b/.test(q) || (/\bcorreo\b/.test(q) && /\b(semanal|lunes|resumen|alertas?|enviar|manda|mandar|envia)\b/.test(q)))) return null;
  const al = O.alertas, lst = al ? al.AL.list.length : 0;
  if (/\b(quien|quienes|destinatarios?|lista|a quien|recibe|reciben|cuantos|cuantas personas|anotados?)\b/.test(q)) {
    return A('alerts_who', `<p>${lst ? `Hay <b>${lst}</b> ${lst === 1 ? 'persona anotada' : 'personas anotadas'} en este navegador.` : 'Todavía no hay nadie anotado.'} No muestro correos aquí: la lista vive solo en este navegador (y en la variable <code>ALERT_RECIPIENTS</code> de Vercel si activas el envío automático).</p><p>En ${open('alertas', 'Alertas por correo')} anotas nombre, correo, rol y si recibe <b>todo</b> o <b>solo lo urgente</b>; con esa lista se llena el borrador del correo.</p>`, ['como mando las alertas sin resend', 'como activo las alertas']);
  }
  if (/\b(cuando|horario|hora|frecuencia|cada cuanto|dia|lunes|semana)\b/.test(q) && !/\bque hay\b/.test(q))
    return A('alerts_when', `<p>Sin cuentas, <b>un recordatorio en tu calendario</b> te avisa cada lunes a las 8:00 (hora de Ciudad de México) y mandas el resumen con un toque desde ${open('alertas', 'Alertas por correo')} (<b>Abrir en mi correo</b>). Solo el envío automático opcional con Resend sale solo; ahí quien lo pida mensual lo recibe el primer lunes del mes.</p>`, ['como mando las alertas sin resend', 'como activo las alertas']);
  if (/\b(sin (cuenta|resend|llaves?|configurar|servidor)|no (quiero|tengo|puedo|voy a|hay) (hacer |crear |tener |abrir )?(una |la )?(cuenta|resend)|desde mi correo|con mi correo|mi propio correo|por mi cuenta|gratis|a mano|manual(mente)?|mandar|mando|envio|enviar|envia|recordatorio|calendario|eml|ics|outlook|gmail|whatsapp)\b/.test(q) && !/\b(variables?|api key)\b/.test(q))
    return A('alerts_manual', `<p><b>Mandar las alertas sin crear ninguna cuenta</b> (funciona hoy, sin llaves ni Vercel):</p>${li('<b>1.</b> En ' + open('alertas', 'Alertas por correo') + ' anota a quién le llega (se queda solo en tu navegador).')}${li('<b>2.</b> Descarga el <b>recordatorio (.ics)</b> o agrégalo a Google Calendar: te avisa cada lunes a las 8:00.')}${li('<b>3.</b> Cada lunes toca <b>Abrir en mi correo</b>: se abre tu correo con el resumen ya escrito. Revisa y envía.')}${li('Para WhatsApp toca <b>Abrir en WhatsApp</b>: se abre con el mensaje escrito, escoges el chat o el grupo y das enviar.')}${li('Si el correo no se abre, usa <b>Descargar el correo (.eml)</b> (se abre como borrador) o <b>Copiar</b> y pégalo donde quieras.')}<p class="fine">Lo único que no hace es salir solo sin que nadie dé el último clic: eso requiere un servicio de correo (Resend) y es opcional.</p>`, ['cuando llegan las alertas', 'quien recibe las alertas', 'que hay urgente esta semana']);
  if (/\b(activo|activar|activarlo|configuro|configurar|instalo|instalar|pongo|poner|prendo|prender|habilito|habilitar|pasos|como (funciona|se hace|le hago)|resend|variables?)\b/.test(q))
    return A('alerts_setup', `<p><b>Envío automático opcional con Resend</b> (no hace falta para usar las alertas; ninguna llave pasa por la página ni por el chat):</p>${li('<b>1.</b> Crea una cuenta en Resend y genera una API key.')}${li('<b>2.</b> Elige el remitente: un dominio propio verificado, o el de pruebas de Resend (solo entrega a tu propio correo).')}${li('<b>3.</b> En Vercel agrega <code>RESEND_API_KEY</code>, <code>ALERT_EMAIL_FROM</code>, <code>ALERT_RECIPIENTS</code>, <code>CRON_SECRET</code> y <code>ALERT_ACCESS_KEY</code>.')}${li('<b>4.</b> Vuelve a desplegar.')}${li('<b>5.</b> En ' + open('alertas', 'Alertas por correo') + ' revisa la configuración y manda una prueba.')}`, ['como mando las alertas sin resend', 'cuando llegan las alertas']);
  if (/\b(seguro|privacidad|privado|mis correos|datos personales|guardan|donde se guardan)\b/.test(q))
    return A('alerts_privacy', `<p>Los correos que anotas se guardan <b>solo en tu navegador</b>. El borrador, el .eml y las copias se arman ahí mismo: no se suben a ningún servidor ni al repositorio. Solo si activas el envío automático se copian a la variable <code>ALERT_RECIPIENTS</code> en Vercel, y las llaves (<code>RESEND_API_KEY</code>, etc.) viven solo allí. El correo es solo lectura: no cambia nada en el ERP ni en el CRM.</p>`, ['como mando las alertas sin resend']);
  if (/\b(que (hay|dice|trae|incluye|contiene)|ejemplo|vista previa|urgente|esta semana|que se puso)\b/.test(q) && al) {
    const a = al.build();
    return A('alerts_now', `<p><b>${esc(a.head)}</b></p>${a.urgent.map(x => li(`${chip('bad', 'Urgente')} ${esc(x.t)}`)).join('')}${a.watch.slice(0, 4).map(x => li(`${chip('warn', 'Vigilar')} ${esc(x.t)}`)).join('')}${a.watch.length > 4 ? `<div class="fine">y ${a.watch.length - 4} más para vigilar.</div>` : ''}<p>${open('alertas', 'Ver el correo completo')}</p>`, ['como activo las alertas', 'cuando llegan las alertas']);
  }
  return A('alerts', `<p><b>Alertas por correo.</b> Un correo corto con <b>lo urgente</b>, <b>lo que hay que vigilar</b>, lo que se vende (si el CRM está conectado) y las buenas noticias. Es solo lectura.</p>${li('En el módulo ves cómo se vería el correo de esta semana.')}${li('Anotas a quién le llega y qué recibe.')}${li('Lo mandas <b>sin crear cuentas</b> desde tu propio correo, con un recordatorio cada lunes en tu calendario.')}${li('El envío automático con Resend es opcional.')}<p>${open('alertas', 'Abrir Alertas por correo')}</p>`, ['como mando las alertas sin resend', 'que hay urgente esta semana', 'cuando llegan las alertas']);
});

/* ================= Historial mensual ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length || e.skills.length) return null;
  if (!/\b(historial|cortes?|mes a mes|tendencia|evolucion|mes pasado|mes anterior|que mejoro|que empeoro|hemos mejorado|mejoramos|empeoramos|ha mejorado|ha empeorado|comparar con (el )?mes|guardar (un )?corte)\b/.test(q)) return null;
  if (/\b(rotacion|bajas?)\b/.test(q)) return null;
  const H = O.hist; if (!H) return null;
  if (/\b(guardar|guardo|como se guarda|descargar|exportar|copia|csv|json|importar|cargar copia)\b/.test(q))
    return A('hist_save', `<p>En ${open('historial', 'Historial mensual')}:</p>${li('<b>Guardar corte</b> toma una foto de las cifras clave (solo números, nunca nombres) con la fecha que elijas. Hazlo al cerrar cada mes.')}${li('<b>Descargar CSV</b> para verlo en Excel y <b>Descargar copia</b> para no perderlo si borras los datos del navegador. <b>Cargar copia</b> la vuelve a traer.')}${li('Con <b>Ver con meses de ejemplo</b> agrega 3 meses ficticios para ver cómo se lee.')}`, ['que mejoro desde el mes pasado']);
  const cuts = H.all();
  if (cuts.length < 2) return A('hist_one', `<p>Por ahora solo hay el <b>corte base</b> (${esc(H.fd(cuts[0].fecha))}), así que no hay con qué comparar. Guarda un corte al cerrar cada mes en ${open('historial', 'Historial mensual')}; con dos o más verás qué mejoró y qué empeoró.</p>`, ['como guardo un corte']);
  const S = H.summary(), b = S.b.length, w = S.w.length;
  const fmt = (L, t) => L.slice(0, 4).map(x => li(`${chip(t, x.verdict === 'better' ? 'Mejoró' : 'Empeoró')} ${esc(x.l)}: ${esc(x.fa)} → ${esc(x.fb)}`)).join('');
  return A('hist_sum', `<p>Del <b>${esc(H.fd(S.prev.fecha))}</b> al <b>${esc(H.fd(S.cur.fecha))}</b>: <b>${b}</b> ${b === 1 ? 'cifra mejoró' : 'cifras mejoraron'}, <b>${w}</b> ${w === 1 ? 'empeoró' : 'empeoraron'} y <b>${S.s}</b> ${S.s === 1 ? 'sigue igual' : 'siguen igual'}.</p>${fmt(S.w, 'bad')}${fmt(S.b, 'ok')}${(S.prev.demo || S.cur.demo) ? '<p class="fine">Incluye meses de ejemplo (ficticios).</p>' : ''}<p>${open('historial', 'Abrir Historial mensual')}</p>`, ['como guardo un corte', 'rotacion mensual']);
});

/* ================= Costo por hora ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length) return null;
  if (/\b(costo por hora|calculadora|cuanto (me )?cuesta una hora|a cuanto (debo )?cobrar|que tarifa|tarifa de venta)\b/.test(q) && !/\b(banca|proyecto)\b.*\bcuanto cuesta\b/.test(q))
    return A('cost_hour', `<p>El costo por hora promedio es de <b>$349.9</b> (mediana $329.1), con el sueldo de 70 personas; 5 no tienen sueldo y no entran. Es el piso para fijar tarifas de venta.</p><p>La ${open('sim', 'calculadora de Costo por hora')} te deja armar un equipo (el de un proyecto, personas de la banca o puestos genéricos), poner tu tarifa y ver el <b>costo por hora, por mes y el margen</b>. Es solo una prueba: no cambia nada del ERP. La tarifa real de venta no existe en el ERP; por eso se escribe ahí.</p>`, ['como funciona el costo por hora', 'cuanto cuesta la banca']);
  return null;
});

/* ================= Indicadores del CRM ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.skills.length) return null;
  if (/\b(indicadores?|kpis?)\b/.test(q) && /\b(crm|ventas|oportunidades)\b/.test(q)) {
    const c = crm(); if (!c.n) return noCrm();
    const alc = c.libres >= c.need;
    return A('ind_crm', `<p>Los <b>indicadores del CRM</b> (grupo 5 en ${open('ind', 'Indicadores')}):</p>${table(['Indicador', 'Hoy'], [['Venta esperada', '<b>' + M(c.pond) + '</b>'], ['Personas que pedirán las ventas', '<b>' + Math.round(c.need) + '</b> ' + chip(alc ? 'ok' : 'bad', alc ? 'La banca alcanza' : 'Faltarían') + ' contra ' + c.libres + ' libres'], ['Tratos con candidatos listos', '<b>' + c.covOk + ' de ' + c.covAll + '</b>']])}${demoNote(c)}`, ['hay gente para las ventas del crm', 'cuanto se espera vender']);
  }
  return null;
});

/* ================= Glosario ================= */
const BI = [
  ['crm', 'CRM', 'La herramienta de ventas donde viven los clientes, las oportunidades y el dinero.'], ['erp', 'ERP', 'El sistema donde la empresa lleva sus operaciones: personas, proyectos, asignaciones y equipos. Aquí sabe cuánto cuesta la gente.'],
  ['pipeline', 'Pipeline', 'La lista de oportunidades de venta que el CRM tiene abiertas, ordenadas por etapa.'], ['probabilidad', 'Probabilidad', 'Qué tan seguro es que una oportunidad se cierre. $100 con 50% cuentan como $50 esperados.'],
  ['oportunidad', 'Oportunidad', 'Un trato de venta posible: tiene cliente, monto, etapa y probabilidad.'], ['ponderado', 'Pronóstico ponderado', 'La suma de monto × probabilidad de las oportunidades abiertas: lo que se espera cerrar.'],
  ['asignacion', 'Asignación', 'Una persona puesta en un proyecto con un rol y unas fechas.'], ['corte', 'Corte', 'La fecha a la que se tomaron los datos. Aquí es el 17-nov-2026; en Historial cada corte guardado es una foto de las cifras.'],
  ['business intelligence|bi', 'BI (Business Intelligence)', 'Procesos y herramientas que convierten datos de la empresa en información para decidir: reportes, tableros y análisis.'], ['etl|elt', 'ETL / ELT', 'Extraer, transformar y cargar: toma datos de los sistemas, los limpia y estandariza y los lleva a un almacén central.'],
  ['data warehouse|almacen de datos|data mart', 'Data Warehouse', 'Repositorio central y ordenado de datos para análisis y consultas complejas.'], ['olap|cubo', 'OLAP', 'Análisis por cubos multidimensionales: ver una cifra por varias dimensiones (cliente, mes, puesto).'],
  ['dashboard|tablero', 'Dashboard', 'Pantalla con las cifras clave de un vistazo, con semáforos y metas.'], ['kpi|kpis', 'KPI', 'Indicador clave: una cifra con meta que dice si vas bien o mal. Aquí son los indicadores con semáforo.'],
  ['datos', 'Datos', 'Hechos o cifras sueltas, sin contexto (por ejemplo, el número 150). Por sí solos no dicen nada.'], ['analitica|analytics', 'Analítica', 'El proceso que transforma datos en información útil: encuentra patrones, predice tendencias y ayuda a decidir.'],
  ['staffing', 'Staffing', 'Asignar personas a proyectos según sus habilidades y disponibilidad.'], ['tarifa', 'Tarifa', 'Lo que cobra OT por hora de una persona. No existe en el ERP: se escribe en la calculadora de costo por hora.'],
  ['facturable', 'Facturable', 'Tiempo de una persona que se le cobra al cliente. Hoy el ERP no lo captura.'], ['prospecto', 'Prospecto', 'Una oportunidad en su primera etapa, o un cliente potencial que aún no es cliente.'],
];
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.skills.length || e.ind) return null;
  if (!/\b(que (es|significa|son|quiere decir)|significado de|definicion de|define|a que se refiere|explica(me)? (que es|el termino)|que quiere decir)\b/.test(q)) return null;
  const t = BI.find(x => new RegExp('\\b(' + x[0] + ')\\b').test(q));
  if (!t) return null;
  return A('gloss', `<p><b>${esc(t[1])}</b>: ${esc(t[2])}</p>`, ['que es el crm', 'que es bi', 'que modulos hay']);
});

/* ================= exportar / imprimir (puesta al día de la ayuda) ================= */
X(e => {
  const q = e.qn;
  if (e.person || e.ind || e.projects.length || e.clients.length) return null;
  if (/\b(exportar|exporto|descargar|descargo|bajar|imprimir|imprimo|pdf|excel|csv|guardar|guardo|respaldo)\b/.test(q) && !/\b(archivos?|subir|cargar|importar)\b/.test(q) && !/\bcopia\b/.test(q))
    return A('help_export2', `<p>Lo que puedes llevarte:</p>${li(`<b>Imprimir o guardar en PDF</b> · ${open('concl', 'Conclusiones')} tiene un botón para eso; en cualquier pantalla sirve <b>Ctrl+P</b>.`)}${li(`<b>Historial</b> · ${open('historial', 'Historial mensual')} descarga un CSV y una copia (.json) de los cortes.`)}${li(`<b>Reporte de archivos</b> · ${open('carga', 'Cargar archivos')} descarga la revisión en CSV.`)}${li(`<b>Plantilla del CRM</b> · en ${open('crm', 'Integración CRM')} puedes descargar una plantilla CSV para importar oportunidades.`)}<p class="fine">Los botones “Exportar/Restaurar respaldo” de la barra lateral solo avisan: no generan archivos.</p>`, ['que modulos hay']);
  return null;
});

/* ================= último intento: palabra suelta del tema nuevo ================= */
C.EXT.post.push(e => {
  const q = e.qn, t = String(q).trim();
  const MAP = { alertas: 'alertas por correo', alerta: 'alertas por correo', historial: 'historial mensual', crm: 'que es el crm', conclusiones: 'cual es la conclusion', conclusion: 'cual es la conclusion', archivos: 'cargar archivos', novedades: 'que hay de nuevo', modulos: 'que modulos hay' };
  return MAP[t] ? C.answer(MAP[t]) : null;
});
})();
