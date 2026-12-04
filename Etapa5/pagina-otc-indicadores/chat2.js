/* Asistente del ERP, parte 2: más intenciones (ayuda de uso, recomendaciones, rankings, comparaciones,
   preguntas de sí o no sobre una persona o proyecto, bajas por mes, equipos, departamentos, etc.).
   Todo sale de los mismos datos embebidos; no responde sueldos individuales ni datos personales. */
(function () {
'use strict';
const C = window.OTCChat, O = window.OTCApp, D = O.D, D2 = O.D2, T = O.tools, ppl = T.ppl, ACT = O.ACT, BAJ = O.BAJ;
const { ans, ask, pn, pj, cn, chip, kv, table, more, tcase, bold, mon, pct1, has, esc, sitTxt, sitChip, lvl, peopleTable, projTable } = C;
const norm = C.norm, nBanca = C.nBanca;
const X = f => C.EXT.pre.push(f), XP = f => C.EXT.post.push(f);
const same5 = (a, b) => String(a).toUpperCase().slice(0, 5) === String(b).toUpperCase().slice(0, 5);
const cliOf = p => D.CL.find(c => same5(c.n, p.cl));
const projsOf = c => D.P.filter(p => same5(p.cl, c.n));
const asgOf = p => D.A.filter(a => a.pr === p.pr && same5(a.cl, p.cl));
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const A = (intent, html, chips, ctx) => ans(html, chips || [], ctx || {}, intent);
const li = t => `<div class="li">${t}</div>`;

/* ---------------- módulos y herramientas ---------------- */
const MODS2 = [
  { k: 'dash', n: 'Resumen', re: /\b(resumen|dashboard|panel|pantalla principal|inicio)\b/, d: 'El panorama general: personas, banca, nómina y proyectos con semáforo.' },
  { k: 'depto', n: 'Por departamento', re: /\b(por departamento|vista por departamento|departamentos?)\b/, d: 'Cada departamento ve lo suyo: personas, banca, proyectos, habilidades y equipos.' },
  { k: 'ind', n: 'Indicadores', re: /\b(indicadores|kpis?)\b/, d: 'Los 16 indicadores con meta, fórmula y semáforo.' },
  { k: 'colab', n: 'Colaboradores', re: /\b(colaboradores|personas|empleados|plantilla|gente)\b/, d: 'Las 107 personas con su situación (proyecto o banca), expediente y equipos.' },
  { k: 'matriz', n: 'Matriz de habilidades', re: /\b(matriz|mapa de calor)\b/, d: 'Quién sabe qué y a qué nivel, de Básico a Experto, con la cobertura de cada habilidad.' },
  { k: 'asig', n: 'Asignaciones', re: /\basignaciones\b/, d: 'Quién está en qué proyecto, con rol y fechas.' },
  { k: 'hab', n: 'Habilidades', re: /\bcatalogo de habilidades\b/, d: 'El catálogo de habilidades con cuántas personas avanzadas tiene cada una.' },
  { k: 'deptos', n: 'Departamentos (catálogo)', re: /\bcatalogo de departamentos\b/, d: 'El catálogo de departamentos con su responsable y plantilla.' },
  { k: 'roles', n: 'Roles', re: /\b(roles|puestos)\b/, d: 'El catálogo de puestos y cuántas personas ocupa cada uno.' },
  { k: 'clientes', n: 'Clientes y proyectos', re: /\b(clientes|proyectos)\b/, d: 'Los clientes con sus proyectos, PM, fechas y cobertura.' },
  { k: 'activos', n: 'Activos', re: /\b(activos|equipos|inventario|laptops?)\b/, d: 'El inventario de equipos, quién los tiene y cuáles faltan por recuperar.' },
  { k: 'sim', n: 'Simulador de costo por hora', re: /\bsimulador\b/, d: 'Elige un proyecto, arma el equipo y ve cuánto te cuesta por hora y qué margen deja.', how: 'Sigue los 3 pasos: elige el proyecto, ajusta quién y cuánto tiempo, y lee la frase de resultado con el costo por hora.' },
  { k: 'staff', n: 'Asistente de staffing', re: /\b(staffing|asistente de staffing|candidatos)\b/, d: 'Elige un proyecto sin personal y propone candidatos de la banca según sus habilidades.', how: 'Elige el proyecto, ajusta el nivel mínimo y las habilidades requeridas, y revisa el porcentaje y la explicación de cada candidato.' },
  { k: 'pron', n: 'Pronóstico de banca', re: /\b(pronostico|prediccion)\b/, d: 'Cuántas personas quedan libres a 30, 60, 90 días o más según la fecha fin de cada asignación.', how: 'Elige un horizonte arriba y mira la línea de tiempo y la tabla de quién queda libre.' },
  { k: 'red', n: 'Quién trabaja dónde', re: /\b(mapa|red|mapa de red|quien trabaja donde)\b/, d: 'Tarjetas por cliente con sus proyectos y personas, las habilidades en riesgo y la banca agrupada.', how: 'Cambia de pestaña (clientes, habilidades, banca) y usa el buscador para encontrar a una persona o un proyecto.' },
  { k: 'carga', n: 'Cargar archivos', re: /\b(cargar|subir)\b.*\b(archivos?|excel|pdf)\b|\bcargar archivos\b/, d: 'Sube Excel, CSV, JSON o PDF: revisa columnas, calidad y datos personales y lo compara con el ERP.', how: 'Arrastra los archivos o elígelos; todo se lee en tu navegador.' },
  { k: 'crm', n: 'Integración CRM', re: /\bcrm\b/, d: 'Trae las oportunidades de venta del CRM, las separa en IA y Comercios y las cruza con la gente libre; explica qué datos se actualizan al conectarlo.', how: 'Elige tu CRM en Conexión, mira el Pipeline (con IA y Comercios), Del CRM al ERP y ¿Hay gente?.' },
  { k: 'concl', n: 'Conclusiones', re: /\bconclusi(on|ones)\b/, d: 'La conclusión del análisis, la respuesta a las 11 preguntas del reto y el plan de acción.' },
];
const OPEN = { resumen: 'dash', 'por departamento': 'depto', departamento: 'depto', indicadores: 'ind', colaboradores: 'colab', 'matriz de habilidades': 'matriz', matriz: 'matriz', asignaciones: 'asig', habilidades: 'hab', roles: 'roles', departamentos: 'deptos', clientes: 'clientes', 'clientes y proyectos': 'clientes', proyectos: 'clientes', activos: 'activos', equipos: 'activos', simulador: 'sim', staffing: 'staff', 'asistente de staffing': 'staff', pronostico: 'pron', 'mapa de red': 'red' };
OPEN['quien trabaja donde'] = 'red'; OPEN.conclusiones = 'concl'; OPEN.crm = 'crm'; OPEN['cargar archivos'] = 'carga';
Object.assign(C.OPEN, OPEN);
const go = (name, label) => ask('abrir ' + name, label || name);
const modLink = m => ask('abrir ' + (Object.keys(OPEN).find(k => OPEN[k] === m.k) || m.n.toLowerCase()), m.n);

/* ayuda de uso */
X(e => {
  const q = e.qn;
  const m = MODS2.find(x => x.re.test(q) && x.how);
  if (m && /\b(como (uso|se usa|usar|funciona|le hago|lo uso|manejo)|instrucciones|paso a paso|tutorial|que hace|para que sirve|explicame|que es)\b/.test(q) && !e.person && !e.projects.length)
    return A('help_tool', `<p><b>${m.n}.</b> ${m.d}</p><p>${m.how}</p><p>${modLink(m)}</p>`, ['que hace el mapa de red', 'donde veo la banca', 'ayuda']);
  if (/\b(que (hace|hacen|es|son|muestra|muestran|sirve|sirven)|para que (sirve|sirven)|explicame|que puedo ver en|de que trata)\b/.test(q)) {
    const mm = MODS2.filter(x => x.re.test(q) && !x.how && x.k !== 'dash' && !/(personas|gente)/.test(q) || (x.k === 'dash' && /\b(resumen|dashboard|panel)\b/.test(q)));
    if (mm.length && !e.person && !e.projects.length && !e.clients.length && !e.skills.length && !e.ind) return A('help_module', `<p><b>${mm[0].n}.</b> ${mm[0].d}</p><p>${modLink(mm[0])}</p>`, ['donde veo la banca', 'ayuda']);
  }
  return null;
});
X(e => {
  const q = e.qn;
  if (/\bdonde (veo|vea|esta|estan|encuentro|consulto|puedo ver|se ve|se ven|se consulta|reviso|checo|miro|busco|checar|ver)\b/.test(q)) {
    const T2 = [[/banca|bench|libres?\b|disponibles/, 'la banca', ['colab', 'dash', 'sim']], [/equipos?|laptops?|computadoras?|inventario/, 'los equipos', ['activos']], [/habilidades?|skills?|conocimientos?/, 'las habilidades', ['matriz', 'hab']], [/proyectos?|clientes?/, 'los proyectos y clientes', ['clientes', 'red']], [/asignaciones?|roles? asignad/, 'las asignaciones', ['asig']], [/indicadores?|semaforos?|metas?|kpis?/, 'los indicadores', ['ind', 'dash']], [/pronostico|quien se libera|liberan/, 'el pronóstico', ['pron']], [/nomina|costos?|sueldos?|gasto/, 'la nómina y los costos', ['dash', 'sim']], [/bajas?|rotacion/, 'las bajas', ['colab', 'ind']], [/staffing|candidatos?|vacantes?/, 'el staffing', ['staff']], [/mapa|concentracion|dependencia/, 'las concentraciones', ['red']], [/puestos?|roles?/, 'los puestos', ['roles']], [/departamentos?|areas?/, 'los departamentos', ['depto', 'deptos']], [/expedientes?|documentos?/, 'los expedientes', ['colab']], [/personas|colaboradores|gente|empleados|plantilla/, 'las personas', ['colab', 'depto']], [/simulador|simular|escenarios?/, 'el simulador', ['sim']]];
    const t = T2.find(x => x[0].test(q));
    if (t) return A('help_where', `<p>Para ver ${t[1]} abre:</p>${t[2].map(k => { const m = MODS2.find(x => x.k === k); return li(`${modLink(m)} <span class="fine">· ${esc(m.d)}</span>`); }).join('')}`, ['ayuda', 'que hace el simulador']);
  }
  return null;
});
X(e => {
  const q = e.qn;
  if (/\b(hoy|actual|propuesta|antes|despues|version|versiones)\b/.test(q) && /\b(boton|cambio|cambiar|diferencia|que (es|significa|son)|como (veo|cambio|paso|alterno)|alternar|interruptor|arriba|toggle|mostrar)\b/.test(q) && !e.person && !e.projects.length)
    return A('help_toggle', `<p>El botón de arriba cambia la pantalla entre dos versiones:</p>${li(`<b>Hoy: ERP actual</b>: así se ve el sistema ahora, con lo que falta marcado.`)}${li(`<b>Con la propuesta</b>: lo mismo con indicadores, semáforos, metas y las herramientas nuevas.`)}<p>${ask('abrir propuesta', 'Ver con la propuesta')} · ${ask('abrir hoy', 'Ver el ERP actual')}</p>`, ['ayuda']);
  if (/\b(rojo|amarillo|verde|naranja|azul|gris|colores|color|semaforo|semaforos)\b/.test(q) && /\b(significa|significan|quiere decir|quieren decir|son|se refiere|explica|por que|que es|que quieren|representa|representan)\b/.test(q) && !e.ind)
    return A('help_colors', `<p>Los colores significan lo mismo en toda la página:</p>${li(chip('bad', 'Rojo') + ' fuera de meta: hay que actuar.')}${li(chip('warn', 'Amarillo') + ' en riesgo: está cerca pero falta.')}${li(chip('ok', 'Verde') + ' cerca de la meta o cumplido.')}${li(chip('gray', 'Gris') + ' sin dato o por iniciar.')}<p class="fine">En las barras, la raya negra es la meta.</p>`, ['resumen de indicadores', 'indicadores fuera de meta']);
  if (/\b(fuente|origen|de donde (salen|vienen|sacaste|son|obtienes|salio)|fecha de corte|corte|cuando se actualizo|cuando se actualizaron|actualizacion|actualizado|son reales|datos reales|datos falsos|datos inventados|datos de ejemplo|respaldo|sin credenciales)\b/.test(q) && /\b(datos|corte|fecha|reales|respaldo|fuente|origen|credenciales)\b|actualiz/.test(q) && !e.person)
    return A('help_data', `<p>Los datos son <b>reales de OT Consulting al 17-nov-2026</b>, tomados de un respaldo del ERP sin credenciales. Se acondicionaron (nombres abreviados, sin sueldos individuales, contactos ni documentos) y se calcularon los indicadores con ellos. La página no se conecta al ERP: es una demostración.</p>`, ['es seguro', 'resumen de indicadores']);
  if (/\b(es|son|esta|estan) (seguro|segura|seguros|confidencial|privado|privada|protegido|protegidos)\b|\bven (los )?sueldos\b|\bdatos personales\b|\bque datos (tienes|guardas|usas|muestras|ves)\b|\bguardas (mis|los) datos\b|\bcookies\b|\bprivacidad\b|\bseguridad\b|\bsensible\b|\bconfidencial\b/.test(q))
    return A('help_privacy', `<p>La página <b>no muestra sueldos individuales, contactos, CURP, NSS ni contraseñas</b>, y el asistente tampoco los da. Todo corre en tu navegador: lo que escribes en el chat no sale de aquí. El costo por persona que usa el simulador es el promedio de su puesto.</p>`, ['de donde salen los datos', 'ayuda']);
  if (/\b(quien (te )?(hizo|creo|programo|desarrollo|construyo|armo)|autor|creador|quien eres|como te llamas|tu nombre|que eres|eres (un |una )?(bot|robot|ia|inteligencia|chatgpt|persona|humano|humana|real)|usas (ia|inteligencia|gpt|claude|openai|chatgpt)|como funcionas|como (piensas|aprendes)|quien hizo (esto|la pagina|este sitio)|para que (es|sirve) (esta|la) (pagina|demo|app|aplicacion)|que es esta (pagina|demo|app))\b/.test(q) && !e.person)
    return A('help_about', `<p>Soy el asistente de esta demo del ERP de OT Consulting. No soy una persona ni uso internet: busco la respuesta directamente en los datos que trae la página (personas, proyectos, clientes, habilidades, equipos e indicadores al 17-nov-2026).</p><p>La demo la armó Diego Perez para la clase de Business Intelligence del Tec de Monterrey.</p>`, ['ayuda', 'resumen de indicadores']);
  if (/\b(que no (puedes|sabes|haces)|limitaciones|no puedes (hacer|responder|contestar)|hasta donde llegas|que cosas no)\b/.test(q))
    return A('help_limits', `<p>No puedo: dar sueldos individuales, contactos o documentos personales, modificar datos, ni consultar información posterior al 17-nov-2026. Tampoco entiendo preguntas muy largas con varias cosas a la vez: mejor una por una.</p>`, ['ayuda']);
  if (/\b(exportar|exporto|descargar|descargo|descargas|bajar|imprimir|imprimo|pdf|excel|csv|guardar|guardo|compartir|comparto|enviar por correo)\b/.test(q) && !e.person && !e.ind && !e.projects.length)
    return A('help_export', `<p>En esta demo los botones de respaldo solo avisan: no generan archivos. Si quieres llevarte una pantalla, usa <b>Ctrl+P</b> (Imprimir → Guardar como PDF) desde el navegador.</p>`, ['ayuda']);
  if (/\b(modo oscuro|tema oscuro|oscuro|modo claro|tema claro|letra (mas )?grande|letra pequena|tamano de (la )?letra|agrandar|achicar|accesibilidad|contraste)\b/.test(q)) {
    const dark = /oscuro/.test(q), light = /\bclaro\b/.test(q), big = /grande|agrandar/.test(q);
    if (O.setPref) { if (dark) O.setPref('theme', 'dark'); else if (light) O.setPref('theme', 'light'); else if (big) O.setPref('font', 'big'); else if (/pequena|achicar/.test(q)) O.setPref('font', 'normal'); }
    return A('help_prefs', `<p>${O.setPref ? 'Listo, ya lo cambié. ' : ''}Arriba a la derecha tienes los botones de <b>tema claro/oscuro</b> y <b>letra grande</b> para cambiarlo cuando quieras.</p>`, ['ayuda']);
  }
  if (/\b(adios|hasta luego|nos vemos|bye|chao|chau|me voy|hasta pronto|buenas noches ya|cierro)\b/.test(q) && q.split(' ').length <= 5)
    return A('bye', `<p>¡Hasta luego! Aquí estaré si necesitas algo más.</p>`, ['resumen de indicadores']);
  if (/^(repite|repitelo|otra vez|de nuevo|dime de nuevo|no te entendi|puedes repetir|repetir)\b/.test(q) && C.last) return Object.assign(A('repeat', C.last.html, C.last.chips), { intent: 'repeat' });
  if (/\b(no entiendo|no comprendo|explicamelo|explicalo|mas simple|mas facil|en palabras simples|en simple|resumido|resume|mas sencillo|no me quedo claro|no entendi)\b/.test(q) && q.split(' ').length <= 8) {
    const h = C.last ? (new DOMParser().parseFromString(C.last.html, 'text/html').querySelector('p') || {}).textContent : '';
    return A('simplify', `<p>Perdón, te lo digo más simple.${h ? ' Lo principal de lo anterior: <b>' + esc(h.slice(0, 220)) + '</b>' : ''}</p><p class="fine">Si prefieres, pregúntame con una frase corta, por ejemplo “quién está libre” o “cuánto cuesta la banca”.</p>`, ['quien esta en banca', 'resumen de indicadores', 'ayuda']);
  }
  if (/^(mas detalle|dame mas|ver mas|amplia|ampliar|continua|sigue|y luego|que mas|algo mas|mas informacion|mas info|detalles|detalle)\b/.test(q) && q.split(' ').length <= 4)
    return A('more', `<p>Dime sobre qué quieres más detalle: una persona, un proyecto, un cliente, la banca, los equipos o un indicador. También puedes pulsar una de las sugerencias de abajo.</p>`, C.last ? C.last.chips : ['resumen de indicadores', 'ayuda']);
  if (/^(si|sip|claro|va|dale|ok dale|por favor|porfa)$/.test(q)) return A('yes', `<p>Perfecto. ¿Qué te gustaría ver?</p>`, ['quien esta en banca', 'proyectos sin personal', 'resumen de indicadores', 'equipos por recuperar']);
  if (/^(no|nop|nada|ninguno|no gracias|ya no)$/.test(q)) return A('no', `<p>Entendido. Si luego necesitas algo, escribe tu pregunta.</p>`, []);
  if (/^(jaja+|jeje+|lol|wow|vaya|que bien|que mal|uf+|ay|hmm+|mmm+|ah|aja|ya veo|interesante|entiendo|ok entiendo)$/.test(q)) return A('chitchat', `<p>😊 ¿Quieres ver algo más? Puedo mostrarte quién está libre, qué proyectos necesitan gente o cómo van los indicadores.</p>`, ['quien esta en banca', 'proyectos sin personal', 'resumen de indicadores']);
  if (/\b(buen trabajo|me gusta|muy bien|felicidades|excelente trabajo|eres (bueno|genial|util)|que util|gracias por|muy util|genial|increible|chido|padre)\b/.test(q) && q.split(' ').length <= 8) return A('praise', `<p>¡Gracias! Me da gusto que te sirva. ¿Seguimos con otra consulta?</p>`, ['resumen de indicadores', 'ayuda']);
  return null;
});

/* ---------------- recomendaciones y acciones por indicador ---------------- */
const need85 = Math.ceil(.85 * ACT.length) - O.conAsg;
const ACTIONS = {
  'Tasa de utilización': `Colocar a la banca en proyectos: faltan ${need85} personas para llegar a 85%. Empieza por los 4 proyectos en curso sin personal.`,
  'Personas en banca': `Cada persona que se coloca baja la banca. Para llegar a 15% o menos solo podrían quedar 11 personas; hoy hay ${nBanca}.`,
  'Expedientes completos': `Pedir los documentos que faltan a las ${ACT.filter(c => c.d < 7).length} personas con expediente incompleto, empezando por las que tienen menos de 4 de 7.`,
  'Bajas con fecha registrada': `Capturar la fecha de baja de las ${BAJ.filter(c => !c.bf).length} bajas que no la tienen; sin eso no se mide la rotación.`,
  'Peso de la banca en la nómina': `Colocar a la banca de consultoría (21 personas, $1,086,301) y decidir qué hacer con la banca sin puesto ($690,870).`,
  'Nómina asignada a proyectos': `Subir la utilización y registrar las asignaciones reales: casi la mitad de la nómina no está ligada a un proyecto.`,
  'Banca sin puesto': `Asignar puesto a las ${ACT.filter(c => !c.pu).length} personas activas sin puesto; sin puesto no se sabe qué pueden vender.`,
  'Costo por hora promedio': `Capturar la tarifa de venta por hora de cada proyecto para poder calcular el margen real.`,
  'Cobertura de proyectos': `Asignar gente a los ${O.enCurso.filter(p => p.sp).length} proyectos en curso sin personal; el Asistente de staffing propone candidatos.`,
  'Proyectos con PM': `Nombrar un PM de OTC en los ${D.P.filter(p => !p.pm).length} proyectos que no tienen.`,
  'Asignaciones completas': `Definir el rol de las ${D.A.filter(a => !a.rol).length} asignaciones PENDIENTE y corregir las ${D.A.filter(a => a.fd).length} fechas del 01/01/1990.`,
  'Proyectos vencidos abiertos': `Cerrar o renovar Marazzi (venció hace 55 días) y SHINE (hace 18).`,
  'Cobertura de habilidades': `Capacitar o contratar para las ${D.H.filter(h => h.a < 2).length} habilidades con menos de 2 personas avanzadas (${D.H.filter(h => h.a === 0).length} sin ningún experto).`,
  'Equipos por recuperar': `Pedir la devolución de los ${D.E.filter(x => x.rec).length} equipos que siguen a nombre de bajas ($40,693).`,
  'Equipos con costo conocido': `Capturar la factura de los ${D.E.filter(x => x.cd).length} equipos sin costo registrado.`,
  'Validaciones de datos superadas': `Revisar la validación que sigue fallando (24 de 25 pasan).`,
};
const PRIO = ['Tasa de utilización', 'Cobertura de proyectos', 'Asignaciones completas', 'Proyectos vencidos abiertos', 'Proyectos con PM', 'Equipos por recuperar'];
const gapTxt = i => i.p == null ? '' : (/≤/.test(i.mt) ? (i.p > i.meta ? `faltan bajar ${(i.p - i.meta).toFixed(1)} pts` : 'cumplido') : (i.p < i.meta ? `faltan subir ${(i.meta - i.p).toFixed(1)} pts` : 'cumplido'));
X(e => {
  const q = e.qn;
  if (e.ind && /\b(mejorar|mejoro|subir|subo|bajar|bajo|arreglar|arreglo|que hago|que hacer|como (llegar|alcanzar|cumplir|mejoro|subo|bajo|arreglo|lo arreglo)|rojo|amarillo|verde|por que|falta|cuanto falta|a cuanto|brecha|accion|acciones|recomend|sugier)\b/.test(q)) {
    const i = e.ind, g = gapTxt(i);
    return A('ind_action', `<p><b>${esc(i.t)}</b>: hoy ${chip(i.st, i.v)} ${esc(i.mt.toLowerCase())}${g ? ' · ' + g : ''}.</p><p><b>Qué hacer:</b> ${esc(ACTIONS[i.t] || i.n)}</p><p class="fine">${esc(i.n)}</p>`, ['formula de ' + i.t, 'que me recomiendas', 'resumen de indicadores'], {}, 'ind_action');
  }
  if (!e.person && !e.projects.length && !e.clients.length && !e.skills.length && /\b(que (me )?(recomiendas|sugieres|aconsejas|hago|debo|deberia|tengo que|conviene|arreglo|mejoro)|por donde (empiezo|arreglo|comienzo|inicio)|(lo|que es lo) mas (urgente|importante|grave|critico)|prioridades|prioridad|plan de accion|acciones|siguientes pasos|que mejorar|como mejoro|hallazgos|problemas|alertas|riesgos|conclusiones|que esta mal|que anda mal|que falla|focos rojos|puntos criticos|que atender|que atiendo)\b/.test(q))
    return A('reco', `<p>Lo más importante, en orden:</p>${PRIO.map((t, k) => { const i = O.IND.find(x => x.t === t); return li(`<b>${k + 1}.</b> ${esc(t)} ${chip(i.st, i.v)}<div class="fine">${esc(ACTIONS[t])}</div>`); }).join('')}`, ['resumen de indicadores', 'proyectos sin personal', 'indicadores fuera de meta']);
  if (/\b(cuantos|cuantas) indicadores\b|\b(areas|grupos|categorias) de (los )?indicadores\b|\bque indicadores (hay|existen|tienes|tenemos|manejan)\b/.test(q)) {
    const g = O.GROUPS; return A('ind_groups', `<p>Hay <b>${O.IND.length} indicadores</b> en 4 áreas:</p>${[1, 2, 3, 4].map(k => li(`<b>${esc(g[k])}</b> (${O.IND.filter(i => i.g === k).length}): ${O.IND.filter(i => i.g === k).map(i => esc(i.t)).join(', ')}`)).join('')}`, ['resumen de indicadores', 'indicadores fuera de meta']);
  }
  if (/\bindicador(es)? (mas )?(critico|critica|peor|malo|lejos|urgente)|\bpeor indicador\b|\bque indicador (esta|va) (peor|peor)\b|\bmas lejos de la meta\b/.test(q)) {
    const L = O.IND.filter(i => i.p != null && i.meta != null).map(i => ({ i, g: /≤/.test(i.mt) ? (i.p - i.meta) / Math.max(i.meta, 1) : (i.meta - i.p) / i.meta })).sort((a, b) => b.g - a.g).slice(0, 5);
    return A('ind_worst', `<p>Los 5 indicadores más lejos de su meta:</p>${table(['Indicador', 'Hoy', 'Meta', 'Brecha'], L.map(x => [ask('indicador ' + x.i.t, x.i.t), '<b>' + esc(x.i.v) + '</b>', esc(x.i.mt.replace('Meta ', '')), gapTxt(x.i)]))}`, ['que me recomiendas', 'resumen de indicadores']);
  }
  if (/\b(mejor|mejores|mas cerca|cumpl\w+) indicador|indicador(es)? (mejor|que (si )?cumple)|\bque (si )?esta bien\b|\bque va bien\b|\blo bueno\b/.test(q)) {
    const L = O.IND.filter(i => i.st === 'ok' || i.st === 'warn').sort((a, b) => (a.st === 'ok' ? 0 : 1) - (b.st === 'ok' ? 0 : 1));
    return A('ind_best', `<p>Lo que va mejor:</p>${table(['Indicador', 'Hoy', 'Semáforo'], L.map(i => [ask('indicador ' + i.t, i.t), '<b>' + esc(i.v) + '</b>', chip(i.st, O.STL[i.st])]))}`, ['que me recomiendas']);
  }
  if (/\b(cuanto falta|brecha|distancia|que tan lejos)\b.*\b(metas?|indicadores)\b|\b(metas?|indicadores)\b.*\b(cuanto falta|brecha)\b/.test(q)) {
    const L = O.IND.filter(i => i.p != null);
    return A('ind_gaps', `<p>Cuánto falta para llegar a cada meta:</p>${table(['Indicador', 'Hoy', 'Meta', 'Falta'], L.map(i => [ask('indicador ' + i.t, i.t), '<b>' + esc(i.v) + '</b>', esc(i.mt.replace('Meta ', '')), gapTxt(i)]))}`, ['que me recomiendas']);
  }
  return null;
});

/* ---------------- rankings y comparativas ---------------- */
const rankTbl = (head, rows) => table(head, rows);
X(e => {
  const q = e.qn;
  if (e.person || e.equipo) return null;
  const MAS = /\b(mas|mayor|top|principal|primero|encabeza|lidera)\b/, MENOS = /\b(menos|menor|ultimo|peor)\b/;
  // proyectos
  if (/\bproyectos?\b/.test(q) && !e.projects.length && !e.clients.length) {
    if (/\b(mas|mayor) (gente|personas|grande|equipo|integrantes)\b|\bcon mas (gente|personas)\b/.test(q)) { const L = D.P.slice().sort((a, b) => b.n - a.n).slice(0, 5); return A('rank_proj_n', `<p>Proyectos con más gente:</p>${table(['Proyecto', 'Cliente', 'Personas'], L.map(p => [pj(p), cn({ n: p.cl }), '<b>' + p.n + '</b>']))}`, ['costo por proyecto', 'proyectos sin personal']); }
    if (/\b(menos) (gente|personas)\b|\bmas (chico|pequeno)\b/.test(q)) { const L = D.P.filter(p => p.n > 0).sort((a, b) => a.n - b.n).slice(0, 5); return A('rank_proj_min', `<p>Proyectos con menos gente (con al menos una persona):</p>${table(['Proyecto', 'Cliente', 'Personas'], L.map(p => [pj(p), cn({ n: p.cl }), '<b>' + p.n + '</b>']))}`, ['proyectos sin personal']); }
    if (/\b(mas|mayor) (caro|costoso|cuesta|costo|inversion)\b|\bmas (caro|costoso)\b|\bque (mas )?cuesta\b/.test(q)) { const L = D.P.filter(p => p.cm).sort((a, b) => b.cm - a.cm).slice(0, 5); return A('rank_proj_cost', `<p>Proyectos que más cuestan al mes (personal asignado):</p>${table(['Proyecto', 'Cliente', 'Costo mensual'], L.map(p => [pj(p), cn({ n: p.cl }), '<b>' + mon(p.cm) + '</b>']))}`, ['costo por proyecto']); }
    if (/\b(termina|vence|acaba) (primero|antes|pronto)|\bproximo a (vencer|terminar)|\bmas (proximo|cercano) a (vencer|terminar)|\bque (vence|termina) (primero|pronto|proximo)|\bproximos? (a )?(vencer|terminar|vencimientos?)\b|\bvencen pronto\b/.test(q)) { const L = D.P.filter(p => p.dd != null).sort((a, b) => a.dd - b.dd).slice(0, 6); return A('rank_proj_fin', `<p>Proyectos por fecha de fin:</p>${table(['Proyecto', 'Cliente', 'Fin'], L.map(p => [pj(p), cn({ n: p.cl }), p.dd < 0 ? chip('bad', 'venció hace ' + -p.dd + ' d') : p.dd + ' d (' + p.fin + ')']))}`, ['proyectos vencidos']); }
    if (/\b(mas lejano|termina (mas )?tarde|dura mas|mas largo)\b|\bultimo en terminar\b/.test(q)) { const L = D.P.filter(p => p.dd != null).sort((a, b) => b.dd - a.dd).slice(0, 4); return A('rank_proj_last', `<p>Proyectos que terminan más tarde:</p>${table(['Proyecto', 'Cliente', 'Fin'], L.map(p => [pj(p), cn({ n: p.cl }), p.fin + ' (' + p.dd + ' d)']))}`, ['proyectos vencidos']); }
    if (/\bcuantos proyectos\b.*\b(tienen|hay con|con) (personal|gente)\b|\bproyectos con (personal|gente)\b/.test(q)) { const L = D.P.filter(p => p.n > 0); return A('proj_with', `<p><b>${L.length}</b> de ${D.P.length} proyectos tienen gente asignada.</p>${projTable(L)}`, ['proyectos sin personal']); }
  }
  // clientes
  if (/\bclientes?\b/.test(q) && !e.clients.length && !e.projects.length) {
    const cs = D.CL.map(c => ({ c, L: projsOf(c), n: projsOf(c).reduce((s, p) => s + p.n, 0), cm: projsOf(c).reduce((s, p) => s + p.cm, 0) }));
    if (/\b(mas|mayor) (cuesta|costo|caro|costoso|inversion)|\bque (mas )?cuesta\b|\bmas costoso\b/.test(q)) { cs.sort((a, b) => b.cm - a.cm); return A('rank_cli_cost', `<p>Clientes por costo mensual de su personal:</p>${table(['Cliente', 'Personas', 'Costo mensual'], cs.slice(0, 5).map(x => [cn(x.c), x.n, '<b>' + mon(x.cm) + '</b>']))}`, ['que cliente tiene mas gente']); }
    if (/\b(mas|mayor) proyectos\b|\bcon mas proyectos\b/.test(q)) { cs.sort((a, b) => b.L.length - a.L.length); return A('rank_cli_proj', `<p>Clientes por número de proyectos:</p>${table(['Cliente', 'Proyectos'], cs.map(x => [cn(x.c), '<b>' + x.L.length + '</b>']))}`, ['clientes']); }
    if (/\b(menos) (proyectos|personas|gente)\b|\bcon menos\b|\bpeor cliente\b|\bmas chico\b|\bcliente (mas )?chico\b/.test(q)) { cs.sort((a, b) => a.n - b.n); return A('rank_cli_min', `<p>Clientes con menos gente asignada:</p>${table(['Cliente', 'Personas', 'Proyectos'], cs.slice(0, 5).map(x => [cn(x.c), '<b>' + x.n + '</b>', x.L.length]))}`, ['clientes']); }
    if (/\b(sin personal|sin gente|sin nadie|vacios?|sin asignaciones)\b/.test(q)) { const L = cs.filter(x => x.n === 0); return A('cli_empty', `<p><b>${L.length}</b> de ${D.CL.length} clientes no tienen a nadie asignado:</p>${table(['Cliente', 'Proyectos'], L.map(x => [cn(x.c), x.L.length]))}`, ['proyectos sin personal']); }
    if (/\b(con personal|con gente|activos con gente)\b/.test(q)) { const L = cs.filter(x => x.n > 0); return A('cli_with', `<p><b>${L.length}</b> clientes tienen gente asignada:</p>${table(['Cliente', 'Personas'], L.map(x => [cn(x.c), x.n]))}`, ['clientes']); }
    if (/\b(cuantos|cuantas|numero de|total de)\b/.test(q) && /\bclientes\b/.test(q)) return A('count_cli', `<p>OT Consulting tiene <b>${D.CL.length}</b> clientes, ${D.CL.filter(c => projsOf(c).some(p => p.n > 0)).length} de ellos con gente asignada.</p>`, ['clientes', 'que cliente tiene mas gente']);
  }
  // puestos y departamentos
  if (/\b(puestos?|roles?)\b/.test(q) && !e.role && MAS.test(q) && /\b(comun|gente|personas|frecuente|ocupado|populares?|repetido)\b/.test(q)) { const g = {}; ACT.forEach(c => { if (c.pu) g[c.pu] = (g[c.pu] || 0) + 1; }); const L = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 5); return A('rank_roles', `<p>Los puestos con más personas activas:</p>${table(['Puesto', 'Personas'], L.map(x => [esc(tcase(x[0])), '<b>' + x[1] + '</b>']))}`, ['puestos', 'personas sin puesto']); }
  if (/\b(departamentos?|areas?)\b/.test(q) && !e.dept && /\b(mas|mayor|menos|menor|grande|chico|pequeno|vacio|sin gente)\b/.test(q)) { const L = D.DP.map(d => ({ d, n: O.tools.deptStat(d.n).n })).sort((a, b) => /menos|menor|chico|pequeno|vacio|sin gente/.test(q) ? a.n - b.n : b.n - a.n); return A('rank_depts', `<p>Departamentos por personas activas:</p>${table(['Departamento', 'Personas'], L.map(x => [ask('departamento ' + x.d.n, x.d.n), '<b>' + x.n + '</b>']))}<div class="fine">${ACT.filter(c => !c.dep).length} personas activas no tienen departamento.</div>`, ['departamentos']); }
  // habilidades y tecnología
  if (/\b(tecnologia|tecnologias|plataforma|plataformas)\b/.test(q) && /\b(mas|menos|cuantas|cuantos|cuales|que)\b/.test(q) && !e.skills.length) { const g = {}; D.H.forEach(h => { const k = h.tec; g[k] = g[k] || { n: 0, a: 0 }; g[k].n++; g[k].a += h.a; }); const L = Object.entries(g).sort((a, b) => b[1].a - a[1].a); return A('tec_rank', `<p>Tecnologías por personas avanzadas (suma de Avanzado y Experto):</p>${table(['Tecnología', 'Habilidades', 'Avanzados'], L.map(x => [esc(x[0]), x[1].n, '<b>' + x[1].a + '</b>']))}`, ['habilidades sin experto', 'habilidades con poca cobertura']); }
  if (/\bhabilidad(es)?\b/.test(q) && /\b(blandas?|tecnicas?|hard|soft)\b/.test(q)) { const hard = /tecnica|hard/.test(q), L = D.H.filter(h => hard ? h.tipo === 'HARD' : h.tipo !== 'HARD'); return A('hab_tipo', `<p>${L.length} habilidades ${hard ? 'técnicas' : 'blandas'}:</p>${table(['Habilidad', 'Avanzados'], L.slice(0, 15).map(h => [esc(T.skName(h.cod)), h.a]))}${more(L.length, 15)}`, ['habilidades sin experto']); }
  if (/\bhabilidad(es)?\b/.test(q) && /\b(menos cubierta|mas debil|con menos expertos|peor cubierta|mas escasa|escasa|mas riesgo|mas critica|menos dominada|menos expertos)\b/.test(q)) { const L = D.H.filter(h => h.ev > 0).sort((a, b) => a.a - b.a || b.ev - a.ev).slice(0, 8); return A('hab_weak', `<p>Las habilidades más débiles (menos personas avanzadas):</p>${table(['Habilidad', 'Evaluados', 'Avanzados'], L.map(h => [esc(T.skName(h.cod)), h.ev, '<b>' + h.a + '</b>']))}`, ['habilidades sin experto']); }
  if (/\bhabilidad(es)?\b/.test(q) && /\b(mas dominada|mas expertos|mejor cubierta|mas fuerte|mas comun|mas sabida|con mas expertos)\b/.test(q)) { const L = D.H.slice().sort((a, b) => b.a - a.a).slice(0, 8); return A('hab_strong', `<p>Las habilidades más fuertes:</p>${table(['Habilidad', 'Avanzados', 'Expertos'], L.map(h => [esc(T.skName(h.cod)), '<b>' + h.a + '</b>', h.x]))}`, ['habilidades sin experto']); }
  if (/\b(quien|quienes|personas?)\b/.test(q) && /\b(mas|mayor) (expertos?|niveles? experto|habilidades expertas)\b|\bmas expertise\b|\bmas expert/.test(q) && !/banca/.test(q)) { const L = ACT.map(c => ppl[c.id]).map(p => ({ p, x: Object.values(p.sk || {}).filter(l => l === 4).length })).sort((a, b) => b.x - a.x).slice(0, 8); return A('rank_experts', `<p>Quién tiene más habilidades en nivel Experto:</p>${table(['Colaborador', 'Expertas', 'Situación'], L.map(x => [pn(x.p), '<b>' + x.x + '</b>', chip(sitChip(x.p.s), sitTxt(x.p.s))]))}`, ['quien tiene mas habilidades']); }
  if (/\b(quien|quienes|personas?)\b/.test(q) && /\b(menos|pocas) habilidades\b|\bsin habilidades\b|\bsin evaluar\b|\bsin matriz\b/.test(q)) { const L = ACT.map(c => ppl[c.id]).filter(p => !p.hab || p.hab < 5).sort((a, b) => (a.hab || 0) - (b.hab || 0)); return A('few_skills', `<p><b>${L.length}</b> personas activas tienen menos de 5 habilidades evaluadas (matriz poco confiable):</p>${peopleTable(L, ['Evaluadas', p => p.hab || 0], 12)}`, ['quien tiene mas habilidades']); }
  // equipos
  if (/\b(equipos?|laptops?|computadoras?|marca|marcas|modelo|modelos)\b/.test(q) && !e.projects.length) {
    const E = D.E;
    if (/\b(mas caro|mas costoso|mayor costo|mas cara|de mayor valor|mas valioso|caros)\b/.test(q)) { const L = E.slice().sort((a, b) => b.costo - a.costo).slice(0, 5); return A('eq_top', `<p>Los equipos más caros:</p>${table(['Código', 'Equipo', 'Costo'], L.map(x => [ask(x.cod, x.cod), esc(x.marca + ' ' + x.modelo), '<b>' + mon(x.costo) + '</b>']))}`, ['inversion en equipos']); }
    if (/\b(mas barato|menor costo|baratos)\b/.test(q)) { const L = E.filter(x => x.costo > 0).sort((a, b) => a.costo - b.costo).slice(0, 5); return A('eq_cheap', `<p>Los equipos más baratos (con costo conocido):</p>${table(['Código', 'Equipo', 'Costo'], L.map(x => [ask(x.cod, x.cod), esc(x.marca + ' ' + x.modelo), '<b>' + mon(x.costo) + '</b>']))}`, ['inversion en equipos']); }
    if (/\bmarca\b.*\b(comun|usada|mas|frecuente|predomina)\b|\b(comun|mas usada)\b.*\bmarca\b/.test(q)) { const g = {}; E.forEach(x => { g[x.marca] = (g[x.marca] || 0) + 1; }); const L = Object.entries(g).sort((a, b) => b[1] - a[1]); return A('eq_brand_top', `<p>La marca más común es <b>${esc(L[0][0])}</b> con ${L[0][1]} de ${E.length} equipos (${pct1(L[0][1], E.length)}).</p>${table(['Marca', 'Equipos'], L.map(x => [ask('equipos ' + x[0], x[0]), x[1]]))}`, ['equipos por recuperar']); }
    if (/\bmodelo\b.*\b(comun|usado|mas|frecuente)\b/.test(q)) { const g = {}; E.forEach(x => { const k = x.marca + ' ' + x.modelo; g[k] = (g[k] || 0) + 1; }); const L = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 6); return A('eq_model_top', `<p>Los modelos más comunes:</p>${table(['Modelo', 'Equipos'], L.map(x => [esc(x[0]), '<b>' + x[1] + '</b>']))}`, ['equipos por marca']); }
    if (/\b(tipos?|categorias?|clases?)\b.*\bequipos?\b|\bequipos?\b.*\b(por tipo|de que tipo)\b/.test(q)) { const g = {}; E.forEach(x => { g[x.tipo] = (g[x.tipo] || 0) + 1; }); return A('eq_tipo', `<p>Equipos por tipo:</p>${table(['Tipo', 'Equipos'], Object.entries(g).sort((a, b) => b[1] - a[1]).map(x => [esc(tcase(x[0])), '<b>' + x[1] + '</b>']))}`, ['equipos por marca']); }
    if (/\b(en uso|usandose|asignados|con responsable)\b/.test(q)) { const L = E.filter(x => /uso/i.test(x.sit)); return A('eq_uso', `<p><b>${L.length}</b> de ${E.length} equipos están en uso (${pct1(L.length, E.length)}).</p>`, ['equipos disponibles', 'equipos por recuperar']); }
    if (/\b(devueltos?|cerrados?|dados de baja)\b/.test(q)) { const L = E.filter(x => /devuelto|cerrado/i.test(x.sit)); return A('eq_dev', `<p><b>${L.length}</b> equipos aparecen como devueltos o cerrados.</p>${table(['Código', 'Equipo'], L.slice(0, 12).map(x => [ask(x.cod, x.cod), esc(x.marca + ' ' + x.modelo)]))}`, ['equipos disponibles']); }
    if (/\b(de la banca|de las personas en banca|equipos de gente en banca)\b/.test(q)) { const B = new Set(ACT.filter(c => c.s !== 'P').map(c => c.id)), L = E.filter(x => B.has(x.rid)); return A('eq_banca', `<p>Las personas en banca tienen <b>${L.length}</b> equipos a su nombre (${mon(L.reduce((s, x) => s + x.costo, 0))} de valor conocido).</p>`, ['equipos disponibles']); }
    if (/\b(cuantos|cuantas|numero de|total de)\b.*\b(equipos|laptops|computadoras)\b/.test(q) && !/por persona|promedio/.test(q)) return A('count_eq', `<p>Hay <b>${E.length}</b> equipos: ${E.filter(x => /uso/i.test(x.sit)).length} en uso, ${E.filter(x => /disponible/i.test(x.sit)).length} disponibles, ${E.filter(x => x.rec).length} por recuperar y ${E.filter(x => /devuelto|cerrado/i.test(x.sit)).length} devueltos o cerrados.</p>`, ['equipos por recuperar', 'inversion en equipos']);
    if (/\bpor persona\b|\bpromedio\b/.test(q)) { const n = ACT.filter(c => (ppl[c.id].eq || []).length).length; return A('eq_per', `<p>${n} de ${ACT.length} personas activas tienen equipo: en promedio ${(E.filter(x => x.rid && ppl[x.rid] && ppl[x.rid].act).length / Math.max(n, 1)).toFixed(1)} equipos por persona que tiene.</p>`, ['personas sin equipo']); }
  }
  // bajas
  if (/\b(bajas?|se fueron|se fue|renunciaron|salieron|despedidos?|rotacion)\b/.test(q) && !e.person) {
    const withD = BAJ.filter(c => c.bf).sort((a, b) => b.bf.localeCompare(a.bf));
    const mi = MESES.findIndex(m => new RegExp('\\b' + m + '\\b').test(q)), yr = (q.match(/\b(20\d\d)\b/) || [])[1];
    if (mi >= 0 || yr) { const L = withD.filter(c => (mi < 0 || +c.bf.slice(5, 7) === mi + 1) && (!yr || c.bf.startsWith(yr))); return A('bajas_mes', `<p><b>${L.length}</b> baja(s) con fecha${mi >= 0 ? ' en ' + MESES[mi] : ''}${yr ? ' de ' + yr : ''}:</p>${L.length ? table(['Colaborador', 'Puesto', 'Fecha'], L.slice(0, 15).map(c => [pn(ppl[c.id]), esc(tcase(c.pu || '—')), c.bf])) + more(L.length, 15) : ''}`, ['rotacion mensual', 'bajas sin fecha']); }
    if (/\b(mas reciente|ultima|ultimas|reciente|recientes|ultimamente|recien)\b/.test(q)) return A('baja_last', `<p>Las bajas más recientes con fecha:</p>${table(['Colaborador', 'Fecha'], withD.slice(0, 5).map(c => [pn(ppl[c.id]), c.bf]))}`, ['rotacion mensual']);
    if (/\b(mes con mas|mes mas|cuando hubo mas|mayor rotacion|pico)\b/.test(q)) { const b = D2.BM.slice().sort((a, b) => b.b - a.b)[0]; return A('baja_peak', `<p>El mes con más bajas fue <b>${b.m}</b>: ${b.b} bajas (rotación de ${b.rot}%).</p>`, ['rotacion mensual']); }
    if (/\b(tasa|promedio|porcentaje|indice)\b.*\brotacion\b|\brotacion\b.*\b(promedio|total|anual)\b/.test(q)) { const t = D2.BM.reduce((s, b) => s + b.b, 0); return A('rot_avg', `<p>Con las ${t} bajas que tienen fecha, la rotación fue de ${D2.BM.map(b => b.m + ': ' + b.rot + '%').join(' · ')}. Octubre concentra 12 de ellas.</p><p class="fine">Las otras ${BAJ.length - t} bajas no tienen fecha y no entran al cálculo.</p>`, ['bajas sin fecha']); }
    if (/\b(de|los|las) (consultores|consultoras|ingenieros|tecnicos|funcionales|administrativos|gerentes|seniors?)\b/.test(q)) { const w = (q.match(/consultor|ingeniero|tecnic|funcional|administrativ|gerente|senior/) || [])[0]; const L = BAJ.filter(c => norm(c.pu || '').includes(w)); return A('bajas_rol', `<p><b>${L.length}</b> bajas con puesto de ${w}:</p>${peopleTable(L.map(c => ppl[c.id]), ['Fecha', p => p.bf || '—'], 12)}`, ['bajas por puesto']); }
    if (/\b(equipo|equipos)\b/.test(q)) return H_eqrec();
  }
  return null;
  function H_eqrec() { return C.H.equipos(Object.assign({}, e, { qn: 'equipos por recuperar' })); }
});

/* comparar dos proyectos / dos clientes / dos habilidades */
X(e => {
  const q = e.qn;
  if (!/\bcompar\w*|\b(vs|versus|contra|diferencia|diferencias|cual es mejor|cual tiene mas)\b/.test(q)) return null;
  if (e.projects.length === 2) { const [a, b] = e.projects; const row = (k, f) => [k, f(a), f(b)]; return A('cmp_proj', `<p>Comparación de proyectos:</p>${table(['', esc(a.pr), esc(b.pr)], [row('Cliente', p => esc(p.cl)), row('Estatus', p => p.v ? chip('bad', 'Vencido') : p.est === 'EN CURSO' ? 'En curso' : 'Por iniciar'), row('Personas', p => '<b>' + p.n + '</b>'), row('PM', p => p.pm ? esc(p.pm) : chip('warn', 'Sin PM')), row('Fin', p => p.fin || 'Sin fecha'), row('Costo mensual', p => mon(p.cm))])}`, ['proyectos sin personal']); }
  if (e.clients.length === 2) { const [a, b] = e.clients; const f = c => { const L = projsOf(c); return { p: L.length, n: L.reduce((s, x) => s + x.n, 0), cm: L.reduce((s, x) => s + x.cm, 0), sp: L.filter(x => x.sp && x.est === 'EN CURSO').length }; }; const fa = f(a), fb = f(b); return A('cmp_cli', `<p>Comparación de clientes:</p>${table(['', esc(a.n), esc(b.n)], [['Industria', esc(a.ind), esc(b.ind)], ['Proyectos', fa.p, fb.p], ['Personas', '<b>' + fa.n + '</b>', '<b>' + fb.n + '</b>'], ['Proyectos sin personal', fa.sp, fb.sp], ['Costo mensual', mon(fa.cm), mon(fb.cm)]])}`, ['que cliente tiene mas gente']); }
  if (e.skills.length >= 2 && e.projects.length < 2) { const [a, b] = e.skills; return A('cmp_skill', `<p>Comparación de habilidades:</p>${table(['', esc(a.short), esc(b.short)], [['Evaluados', a.h.ev, b.h.ev], ['Avanzados o Expertos', '<b>' + a.h.a + '</b>', '<b>' + b.h.a + '</b>'], ['Expertos', a.h.x, b.h.x]])}`, ['habilidades sin experto']); }
  if (e.dept && /\b(departamento|area)\b/.test(q)) return null;
  return null;
});

/* ---------------- personas: preguntas de sí o no y cruces ---------------- */
X(e => {
  const q = e.qn, p = e.person; if (!p) return null;
  const nm = pn(p), ch = ['habilidades de ' + p.id, 'equipos de ' + p.id, 'donde trabaja ' + p.id], ctx = { person: p };
  if (e.skills.length && !/\b(quien|quienes)\b/.test(q)) {
    const R = e.skills.map(s => ({ s, l: (p.sk || {})[s.h.cod] || 0 }));
    return A('p_skill_lvl', `<p>${nm} en ${R.map(x => `<b>${esc(x.s.short)}</b>: ${x.l ? lvl[x.l] : 'sin evaluar'}`).join(' · ')}.</p><p class="fine">${R.some(x => x.l >= 3) ? 'Sí lo domina (Avanzado o Experto).' : 'No llega a nivel Avanzado.'}</p>`, ch.concat(['quien sabe ' + e.skills[0].short]), ctx);
  }
  if (e.projects.length && /\b(puede|sirve|encaja|cubrir|cubre|candidato|asignar|apto|conviene|perfil|fit|trabajar|meter|poner|mandar|serviria|ayudar|apoyar)\b/.test(q)) {
    const pr = e.projects[0], prof = T.profileFor(pr), r = T.rank(prof.req, 3, [p])[0];
    return A('p_fit', `<p>${nm} para ${pj(pr)} (perfil ${esc(prof.name)}): cobertura <b>${Math.round(r.sc)}%</b>.</p><p class="fine">${esc(T.why(r, 3))}</p>${p.s === 'P' ? '<p class="fine">Ojo: ya está en un proyecto.</p>' : ''}`, ch.concat(['candidatos para ' + pr.pr]), ctx);
  }
  if (/\b(con quien trabaja|companeros?|colegas|equipo de trabajo|trabaja con|quien mas trabaja|quienes trabajan con|con quienes)\b/.test(q)) {
    const A_ = D.A.filter(a => a.id === p.id); if (!A_.length) return A('p_mates', `<p>${nm} no está en ningún proyecto, así que no tiene compañeros de proyecto.</p>`, ch, ctx);
    const out = A_.map(a => { const o = D.A.filter(b => b.pr === a.pr && same5(b.cl, a.cl) && b.id !== p.id); return `<p>En ${pj({ pr: a.pr, cl: a.cl })} (${o.length} compañeros):</p>${o.slice(0, 12).map(b => pn(ppl[b.id])).join(', ')}${o.length > 12 ? ' y ' + (o.length - 12) + ' más' : ''}`; }).join('');
    return A('p_mates', out, ch, ctx);
  }
  if (/\b(debil|debiles|debilidades|por mejorar|le falta|capacitar|capacitacion|areas de oportunidad|que debe aprender|que le falta aprender|oportunidad)\b/.test(q)) {
    const L = Object.entries(p.sk || {}).filter(x => x[1] <= 2).slice(0, 10);
    return A('p_weak', L.length ? `<p>${nm} tiene nivel Básico o Intermedio en ${L.length} habilidades, por ejemplo: ${L.map(x => esc(T.skName(x[0])) + ' (' + lvl[x[1]] + ')').join(', ')}.</p>` : `<p>${nm} no tiene habilidades evaluadas en nivel bajo.</p>`, ch, ctx);
  }
  if (/\b(cuantas habilidades|numero de habilidades|total de habilidades)\b/.test(q)) { const n = Object.keys(p.sk || {}).length, ex = Object.values(p.sk || {}).filter(l => l >= 3).length; return A('p_nskills', `<p>${nm} tiene <b>${n}</b> habilidades evaluadas, ${ex} en nivel Avanzado o Experto.</p>`, ch, ctx); }
  if (/\b(es|esta|sera) (un |una )?(senior|junior|gerente|director|analista|lider|jefe|consultor|tecnico|funcional)\b/.test(q)) { const w = (q.match(/senior|junior|gerente|director|analista|lider|jefe|consultor|tecnico|funcional/) || [])[0], ok = norm(p.pu || '').includes(w); return A('p_is_role', `<p>${ok ? 'Sí' : 'No'}: el puesto de ${nm} es <b>${p.pu ? esc(tcase(p.pu)) : 'sin puesto registrado'}</b>.</p>`, ch, ctx); }
  if (/\b(es|esta) (nuevo|nueva|reciente|antiguo|antigua|veterano|veterana)\b|\bnuevo ingreso\b/.test(q)) return A('p_new', `<p>${nm} lleva ${p.ant != null ? p.ant + ' años' : 'un tiempo no registrado'} en OTC; la antigüedad promedio de los activos es ${(ACT.reduce((s, c) => s + (ppl[c.id].ant || 0), 0) / ACT.length).toFixed(1)} años.</p>`, ch, ctx);
  if (/\b(tiene|cuenta con|le dieron|asignado) (una |un )?(laptop|equipo|computadora|compu)\b|\bsi tiene (laptop|equipo)\b/.test(q)) { const E = C.EQ_BY[p.id] || []; return A('p_has_eq', `<p>${E.length ? 'Sí' : 'No'}: ${nm} ${E.length ? 'tiene ' + E.length + ' equipo(s): ' + E.map(x => ask(x.cod, x.cod)).join(', ') : 'no tiene equipos a su nombre'}.</p>`, ch, ctx); }
  if (/\b(esta|se encuentra) (libre|disponible|ocupad[oa]|trabajando)\b|\bpuede (tomar|recibir) (otro|un) proyecto\b|\bdisponibilidad\b/.test(q)) return A('p_free', `<p>${nm}: ${p.act ? (p.s === 'P' ? 'está <b>ocupad' + 'o en proyecto</b>.' : 'está <b>libre</b> (en banca), disponible para un proyecto.') : 'es baja.'}</p>`, ch, ctx);
  if (/\b(cuando|en cuanto) (se libera|termina|queda libre|sale|acaba)\b|\bfecha de liberacion\b/.test(q)) { const L = D.A.filter(a => a.id === p.id); return A('p_release', L.length ? `<p>${nm}: ${L.map(a => esc(a.pr) + ' ' + (a.fin === 'Indefinido' ? 'no tiene fecha de fin' : 'termina el ' + a.fin + (a.dd != null ? (a.dd < 0 ? ' (venció hace ' + -a.dd + ' días)' : ' (en ' + a.dd + ' días)') : ''))).join('; ')}.</p>` : `<p>${nm} no está en ningún proyecto: ya está libre.</p>`, ch, ctx); }
  if (/\b(a quien reporta|jefe de|quien es su jefe|su jefe|su lider|quien lo dirige|su supervisor)\b/.test(q)) return A('p_boss', `<p>El ERP no guarda a quién reporta cada persona, así que no puedo decirlo. Sí puedo darte su departamento (${esc(p.dep || 'sin asignar')}) y sus proyectos.</p>`, ch, ctx);
  if (/\b(en que (departamento|area)|de que (departamento|area)|su (departamento|area))\b/.test(q)) return A('p_dept', `<p>${nm} está en <b>${esc(p.dep ? tcase(p.dep) : 'ningún departamento (sin asignar)')}</b>.</p>`, ch, ctx);
  if (/\b(cuanto cuesta|costo de|cuanto vale|cuanto nos cuesta)\b/.test(q)) return C.H.privacy(e);
  return null;
});

/* ---------------- proyectos y clientes: preguntas puntuales ---------------- */
X(e => {
  const q = e.qn;
  if (e.projects.length === 1 && !e.person) {
    const p = e.projects[0], ch = ['quien esta en ' + p.pr, 'candidatos para ' + p.pr, 'cuando termina ' + p.pr], ctx = { project: p, client: cliOf(p) };
    if (/\b(esta|ya) (vencido|vencida|atrasado|atrasada|pasado)\b|\bvencio\b|\bse vencio\b/.test(q)) return A('pr_is_venc', `<p>${p.v ? 'Sí' : 'No'}: ${pj(p)} ${p.v ? 'venció hace ' + -p.dd + ' días y sigue abierto' : p.fin ? 'termina el ' + p.fin : 'no tiene fecha de fin'}.</p>`, ch, ctx);
    if (/\b(cuantos dias|cuanto tiempo|dias restantes|dias faltan|cuanto falta|cuanto le queda|dias para)\b/.test(q)) return A('pr_days', `<p>${p.dd == null ? pj(p) + ' no tiene fecha de fin registrada.' : pj(p) + (p.dd < 0 ? ' venció hace <b>' + -p.dd + '</b> días.' : ' termina en <b>' + p.dd + '</b> días (' + p.fin + ').')}</p>`, ch, ctx);
    if (/\b(tiene|cuenta con|hay) (pm|gerente|responsable|lider)\b|\bsi tiene pm\b/.test(q)) return A('pr_has_pm', `<p>${p.pm ? 'Sí' : 'No'}: ${pj(p)} ${p.pm ? 'tiene como PM a <b>' + esc(p.pm) + '</b>' : 'no tiene PM de OTC'}.</p>`, ch, ctx);
    if (/\b(tiene|cuenta con|hay|esta) (gente|personal|personas|cubierto|cubierta|staff|asignados?)\b|\bsi tiene (gente|personal)\b|\bcubierto\b/.test(q)) return A('pr_has_staff', `<p>${p.n ? 'Sí' : 'No'}: ${pj(p)} ${p.n ? 'tiene ' + p.n + ' persona(s) asignada(s)' : 'no tiene a nadie asignado'}.</p>`, ch, ctx);
    if (/\b(de que cliente|cliente de|a que cliente|quien es el cliente|cliente del proyecto|para que cliente|cual cliente)\b/.test(q)) return A('pr_client', `<p>${pj(p)} es de ${cn({ n: cliOf(p) ? cliOf(p).n : p.cl })}.</p>`, ch, ctx);
    if (/\b(perfil|habilidades? (pide|requiere|necesita)|que necesita|requisitos|que piden|que habilidades|que se necesita)\b/.test(q)) { const f = T.profileFor(p); return A('pr_profile', `<p>Perfil sugerido para ${pj(p)}: <b>${esc(f.name)}</b>: ${f.req.map(c => esc(T.skName(c))).join(', ')}.</p>`, ch, ctx); }
    if (/\b(estatus|estado|en que estado|como va|como esta|situacion)\b/.test(q)) return A('pr_status', `<p>${pj(p)}: ${p.v ? chip('bad', 'Vencido') : p.est === 'EN CURSO' ? chip(p.sp ? 'bad' : 'ok', p.sp ? 'En curso sin personal' : 'En curso con personal') : chip('gray', 'Por iniciar')}</p>`, ch, ctx);
    if (/\b(cuando (empezo|inicio|arranco|comenzo)|fecha de inicio|inicio del proyecto)\b/.test(q)) { const A_ = asgOf(p).filter(a => !a.fd).map(a => a.ini).sort(); return A('pr_start', `<p>${A_.length ? pj(p) + ' tiene asignaciones con fechas reales de inicio desde el <b>' + A_[0] + '</b>.' : 'No hay fechas de inicio reales para ' + pj(p) + ': las asignaciones tienen el valor de relleno 01/01/1990 o no existen.'}</p>`, ch, ctx); }
    if (/\b(industria|giro|sector)\b/.test(q)) return A('pr_ind', `<p>El cliente de ${pj(p)} es del sector <b>${esc(p.ind || (cliOf(p) || {}).ind || '—')}</b>.</p>`, ch, ctx);
    if (/\b(roles?|puestos?)\b.*\b(hay|tiene|necesita)\b|\bque roles\b/.test(q)) { const g = {}; asgOf(p).forEach(a => { const k = a.rol || 'Sin rol definido'; g[k] = (g[k] || 0) + 1; }); return A('pr_roles', `<p>Roles en ${pj(p)}:</p>${table(['Rol', 'Personas'], Object.entries(g).map(x => [esc(tcase(x[0])), x[1]]))}`, ch, ctx); }
    if (/\b(cuantas personas|cuanta gente|numero de personas|tamano|cuantos (son|trabajan|hay|estan))\b/.test(q)) return A('pr_n', `<p>${pj(p)} tiene <b>${p.n}</b> persona(s) asignada(s).</p>`, ch, ctx);
    if (/\b(porcentaje|peso|representa|que parte)\b/.test(q)) return A('pr_pct', `<p>${pj(p)} concentra <b>${pct1(p.n, D.A.length)}</b> de las ${D.A.length} asignaciones.</p>`, ch, ctx);
  }
  if (e.clients.length === 1 && !e.projects.length && !e.person) {
    const c = e.clients[0], L = projsOf(c), ch = ['proyectos de ' + c.n, 'personas en ' + c.n], ctx = { client: c };
    const n = L.reduce((s, p) => s + p.n, 0);
    if (/\b(vencidos?)\b/.test(q)) { const V = L.filter(p => p.v); return A('cl_venc', `<p>${cn(c)} tiene <b>${V.length}</b> proyecto(s) vencido(s)${V.length ? ':' : '.'}</p>${V.length ? projTable(V) : ''}`, ch, ctx); }
    if (/\b(sin personal|sin gente|vacios?|sin nadie)\b/.test(q)) { const V = L.filter(p => p.sp && p.est === 'EN CURSO'); return A('cl_sp', `<p>${cn(c)} tiene <b>${V.length}</b> proyecto(s) en curso sin personal${V.length ? ':' : '.'}</p>${V.length ? projTable(V) : ''}`, ch, ctx); }
    if (/\b(sin pm|pm vacio)\b/.test(q)) { const V = L.filter(p => !p.pm); return A('cl_nopm', `<p>${cn(c)}: ${V.length} de ${L.length} proyectos sin PM.</p>`, ch, ctx); }
    if (/\b(pm|responsables?|gerentes?)\b/.test(q)) return A('cl_pm', `<p>PM de los proyectos de ${cn(c)}:</p>${table(['Proyecto', 'PM'], L.map(p => [pj(p), p.pm ? esc(p.pm) : chip('warn', 'Sin PM')]))}`, ch, ctx);
    if (/\b(cuantos proyectos|numero de proyectos|total de proyectos)\b/.test(q)) return A('cl_nproj', `<p>${cn(c)} tiene <b>${L.length}</b> proyecto(s): ${L.filter(p => p.est === 'EN CURSO').length} en curso.</p>`, ch, ctx);
    if (/\b(porcentaje|peso|representa|que parte|dependencia|depende|concentra|concentracion)\b/.test(q)) return A('cl_pct', `<p>${cn(c)} concentra <b>${pct1(n, D.A.length)}</b> de las ${D.A.length} asignaciones (${n} personas) y ${pct1(L.reduce((s, p) => s + p.cm, 0), L.length ? D.P.reduce((s, p) => s + p.cm, 0) : 1)} del costo asignado a proyectos.</p>`, ch, ctx);
    if (/\b(cuantas personas|cuanta gente|numero de personas)\b/.test(q)) return A('cl_n', `<p>${cn(c)} tiene <b>${n}</b> persona(s) asignada(s).</p>`, ch, ctx);
  }
  return null;
});

/* ---------------- banca, pronóstico y conteos ---------------- */
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length || e.equipo) return null;
  const B = ACT.filter(c => c.s !== 'P');
  if (/\bbanca\b/.test(q) && /\b(por puesto|por rol|por tipo de puesto|que puestos)\b/.test(q)) { const g = {}; B.forEach(c => { const k = c.pu ? tcase(c.pu) : 'Sin puesto'; g[k] = (g[k] || 0) + 1; }); return A('banca_puesto', `<p>La banca por puesto:</p>${table(['Puesto', 'Personas'], Object.entries(g).sort((a, b) => b[1] - a[1]).map(x => [esc(x[0]), '<b>' + x[1] + '</b>']))}`, ['banca de consultoria', 'cuanto cuesta la banca']); }
  if (/\bbanca\b/.test(q) && /\b(por departamento|por area|que departamento)\b/.test(q)) { const g = {}; B.forEach(c => { const k = c.dep ? tcase(c.dep) : 'Sin departamento'; g[k] = (g[k] || 0) + 1; }); return A('banca_dept', `<p>La banca por departamento:</p>${table(['Departamento', 'Personas'], Object.entries(g).sort((a, b) => b[1] - a[1]).map(x => [esc(x[0]), '<b>' + x[1] + '</b>']))}`, ['abrir por departamento']); }
  if (/\bbanca\b/.test(q) && /\b(mas versatil|mas habilidades|mejor preparad|mas capacitad|mas completo|mejores|mas fuertes)\b/.test(q)) { const L = B.map(c => ppl[c.id]).map(p => ({ p, n: Object.values(p.sk || {}).filter(l => l >= 3).length })).sort((a, b) => b.n - a.n).slice(0, 8); return A('banca_best', `<p>En banca, quién tiene más habilidades Avanzadas o Expertas:</p>${table(['Colaborador', 'Habilidades fuertes', 'Puesto'], L.map(x => [pn(x.p), '<b>' + x.n + '</b>', esc(tcase(x.p.pu || '—'))]))}`, ['proyectos sin personal']); }
  if (/\bbanca\b/.test(q) && /\b(porcentaje|que porcentaje|cuanto representa|que parte)\b/.test(q) && /\bconsultor/.test(q)) return A('banca_pct_c', `<p>La banca de consultoría son <b>${ACT.filter(c => c.s === 'BC').length}</b> personas: ${pct1(ACT.filter(c => c.s === 'BC').length, ACT.length)} de los activos y ${pct1(O.NOM.BC, O.nomTot)} de la nómina.</p>`, ['cuanto cuesta la banca']);
  if (/\bbanca\b/.test(q) && /\b(mas cara|mas costosa|cuesta mas|donde (esta|se concentra) el costo)\b/.test(q)) { const L = ['BC', 'BN', 'BS'].map(k => [O.SEG[k][0], O.segN(k), O.NOM[k]]).sort((a, b) => b[2] - a[2]); return A('banca_cost_top', `<p>El mayor costo de banca está en <b>${esc(L[0][0])}</b>: ${mon(L[0][2])} al mes (${L[0][1]} personas).</p>${table(['Tipo', 'Personas', 'Costo mensual'], L.map(x => [esc(x[0]), x[1], mon(x[2])]))}`, ['cuanto cuesta la banca']); }
  if (/\b(cuanto cuesta|costo de) (cada|una|una sola) (persona|banca)|\bcosto por persona\b/.test(q)) return C.H.privacy(e);
  if (/\b(quien|quienes|cual)\b.*\b(termina|termino|libera|queda libre)\b.*\b(primero|primera|proximo|siguiente|antes)\b|\bsiguiente (en|asignacion)\b|\bprimera asignacion en terminar\b|\bquien se libera primero\b/.test(q)) { const f = T.forecast(), L = f.ev.filter(x => x.day > 0).slice(0, 4); return A('fc_next', L.length ? `<p>Las próximas asignaciones en terminar:</p>${table(['Colaborador', 'Proyecto', 'Fin'], L.map(x => [pn(ppl[x.id]), esc(x.pr), x.day + ' d (' + T.dateOf(x.day) + ')']))}` : `<p>No hay asignaciones con fecha de fin futura.</p>`, ['quien queda libre en 90 dias']); }
  if (/\b(cuanto costara|costo de la banca|cuanto costaria)\b.*\b(30|60|90|180|365)\b/.test(q)) { const n = +q.match(/\b(30|60|90|180|365)\b/)[1], f = T.forecast(), L = f.ev.filter(x => x.day <= n); return A('fc_cost', `<p>En ${n} días la banca pasaría de ${nBanca} a <b>${nBanca + L.length}</b> personas y costaría <b>${mon(O.bancaCost + L.reduce((s, x) => s + x.cost, 0))}</b> al mes (hoy ${mon(O.bancaCost)}).</p>`, ['quien queda libre en ' + n + ' dias']); }
  if (/\b(cuantos|cuantas) proyectos\b.*\b(terminan|vencen|acaban)\b/.test(q)) { const n = +((q.match(/\b(30|60|90|180|365)\b/) || [])[1] || 90), L = D.P.filter(p => p.dd != null && p.dd >= 0 && p.dd <= n); return A('fc_proj', `<p><b>${L.length}</b> proyecto(s) terminan en los próximos ${n} días.</p>${L.length ? projTable(L) : ''}`, ['proyectos vencidos']); }
  if (/\b(sin fecha de fin|indefinid[ao]s?)\b/.test(q) && /\b(asignaciones?|personas|quien|quienes|cuantos)\b/.test(q)) { const f = T.forecast(); return A('asig_indef', `<p><b>${f.indef.length}</b> personas están en asignaciones sin fecha de fin (no entran al pronóstico):</p>${peopleTable(f.indef.slice(0, 15).map(i => ppl[i]), null, 15)}`, ['quien queda libre en 90 dias']); }
  const CNT = [[/\bproyectos?\b/, 'proyectos', () => `<b>${D.P.length}</b> proyectos: ${O.enCurso.length} en curso (${O.enCurso.filter(p => p.sp).length} sin personal, ${O.vencidos.length} vencidos) y ${D.P.length - O.enCurso.length} por iniciar`, 'proyectos en curso'], [/\b(roles|puestos)\b/, 'puestos', () => `<b>${D.R.length}</b> puestos en el catálogo`, 'puestos'], [/\bdepartamentos\b/, 'departamentos', () => `<b>${D.DP.length}</b> departamentos`, 'departamentos'], [/\bhabilidades\b/, 'habilidades', () => `<b>${D.H.length}</b> habilidades en el catálogo`, 'cuantas habilidades hay'], [/\basignaciones\b/, 'asignaciones', () => `<b>${D.A.length}</b> asignaciones de ${O.conAsg} personas`, 'asignaciones'], [/\b(colaboradores|empleados|trabajadores|personas|plantilla)\b/, 'personas', () => `<b>${D.C.length}</b> colaboradores: ${ACT.length} activos y ${BAJ.length} bajas`, 'cuantos activos hay'], [/\b(usuarios)\b/, 'usuarios', () => `<b>6</b> usuarios de la aplicación`, 'ayuda'], [/\b(hombres|mujeres|genero)\b/, 'género', () => `<b>77</b> hombres y <b>30</b> mujeres entre los 107 colaboradores`, 'cuantos activos hay'], [/\b(seniors?)\b/, 'seniors', () => `<b>${ACT.filter(c => norm(c.pu || '').includes('senior')).length}</b> personas activas con puesto senior`, 'cuantos seniors'], [/\b(gerentes?)\b/, 'gerentes', () => `<b>${ACT.filter(c => norm(c.pu || '').includes('gerente')).length}</b> personas activas con puesto de gerente`, 'puestos']];
  if (/\b(cuantos|cuantas)\b.*\b(en proyecto|trabajando|asignados|con proyecto|ocupados)\b/.test(q)) return A('count_proj_people', `<p><b>${O.conAsg}</b> de ${ACT.length} activos están en un proyecto (${pct1(O.conAsg, ACT.length)}); la meta es 85%.</p>`, ['quien esta en banca', 'tasa de utilizacion']);
  if (/^(cuantos|cuantas|numero de|total de|cantidad de)\b/.test(q) && !e.dept) { const k = CNT.find(x => x[0].test(q)); if (k && !/\b(banca|libres?|equipos?|expedientes?|bajas?|indicadores|clientes|sin|con|tienen|saben)\b/.test(q)) return A('count_' + k[1], `<p>Hay ${k[2]()}.</p>`, [k[3], 'resumen de indicadores']); }
  if (/\b(que (dia|fecha) es|fecha de hoy|hoy es)\b|\bcorte de los datos\b/.test(q)) return A('date', `<p>Los datos están cortados al <b>17-nov-2026</b>. Todos los cálculos de días (vencimientos, pronóstico) parten de esa fecha.</p>`, ['de donde salen los datos']);
  return null;
});

/* ---------------- departamentos ---------------- */
const deptNames = D.DP.map(d => d.n);
const deptStats = name => { const L = ACT.filter(c => (name === '__sin' ? !c.dep : c.dep && norm(c.dep) === norm(name))); const P = L.filter(c => c.s === 'P').length; return { L, n: L.length, P, B: L.length - P, exp: L.filter(c => c.d === 7).length }; };
X(e => {
  const q = e.qn;
  if (e.person || e.projects.length || e.clients.length) return null;
  if (/^(vista )?(por )?(departamento|departamentos|area|areas)$/.test(q)) { const rows = deptNames.concat(['__sin']).map(n => { const s = deptStats(n); return [n === '__sin' ? 'Sin departamento' : ask('departamento ' + n, n), s.n, s.P, s.B, s.n ? Math.round(s.P / s.n * 100) + '%' : '—']; }); return A('dept_table', `<p>Los departamentos de un vistazo:</p>${table(['Departamento', 'Activos', 'En proyecto', 'Banca', 'Utilización'], rows)}<p>${go('por departamento', 'Abrir la vista por departamento')}</p>`, ['banca por departamento']); }
  const sin = /\b(sin departamento|sin area|sin depto)\b/.test(q);
  const d = sin ? { n: '__sin' } : e.dept;
  if (d && /\b(como esta|como va|como andan|resumen|situacion|estatus|panorama|que tal|cuantos|cuantas|personas|gente|banca|proyectos|equipos|habilidades|indicadores|utilizacion|tablero|vista|desempeno|numeros|metricas)\b/.test(q)) {
    const s = deptStats(d.n), nombre = d.n === '__sin' ? 'Sin departamento' : d.n;
    const sk = {}; s.L.forEach(c => Object.entries(ppl[c.id].sk || {}).forEach(([k, l]) => { if (l >= 3) sk[k] = (sk[k] || 0) + 1; }));
    const topSk = Object.entries(sk).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const E = D.E.filter(x => s.L.some(c => c.id === x.rid));
    const util = s.n ? Math.round(s.P / s.n * 100) : 0;
    return A('dept_view', `<p><b>${esc(nombre)}</b>: <b>${s.n}</b> personas activas · <b>${s.P}</b> en proyecto · <b>${s.B}</b> en banca · utilización ${s.n ? chip(util >= 85 ? 'ok' : util >= 50 ? 'warn' : 'bad', util + '%') : '—'}</p>${kv([['Expedientes completos', s.exp + ' de ' + s.n], ['Equipos a su nombre', E.length], ['Equipos por recuperar', E.filter(x => x.rec).length], ['Habilidades fuertes', topSk.length ? topSk.map(x => esc(T.skName(x[0])) + ' (' + x[1] + ')').join(', ') : '—']])}<p>${ask('abrir depto ' + nombre, 'Abrir la vista de ' + nombre)}</p>`, ['departamentos', 'banca por departamento']);
  }
  if (/\b(por departamento|cada departamento|todos los departamentos|departamentos)\b/.test(q) && /\b(como estan|resumen|utilizacion|comparar|tabla|panorama|numeros|cuantas personas|cuantos activos)\b/.test(q)) {
    const rows = deptNames.concat(['__sin']).map(n => { const s = deptStats(n); return [n === '__sin' ? 'Sin departamento' : ask('departamento ' + n, n), s.n, s.P, s.B, s.n ? Math.round(s.P / s.n * 100) + '%' : '—']; });
    return A('dept_table', `<p>Los departamentos de un vistazo:</p>${table(['Departamento', 'Activos', 'En proyecto', 'Banca', 'Utilización'], rows)}<p>${go('por departamento', 'Abrir la vista por departamento')}</p>`, ['banca por departamento']);
  }
  if (e.dept && /\b(objetivo|para que sirve|que hace|funcion|responsabilidad|de que se encarga)\b/.test(q)) return A('dept_obj', `<p><b>${esc(e.dept.n)}</b>: ${esc(e.dept.obj)}</p>`, ['departamentos']);
  if (e.dept && /\b(quien|quienes|integrantes|miembros|equipo|personas|lista|nombres)\b/.test(q)) { const s = deptStats(e.dept.n); return A('dept_people', `<p>${esc(e.dept.n)}: <b>${s.n}</b> personas activas.</p>${s.n ? peopleTable(s.L.map(c => ppl[c.id]), null, 15) : ''}`, ['departamentos']); }
  return null;
});

/* ---------------- después del enrutador: último intento ---------------- */
XP(e => {
  const q = e.qn, toks = C.qTokens(q);
  // personas por apellido o nombre suelto
  if (e.people.length > 1 && e.people.length <= 6) return C.H.ambiguous(e);
  // una sola palabra de dominio: dar un menú
  const KEY = { banca: 'quien esta en banca', proyectos: 'proyectos en curso', equipos: 'equipos', indicadores: 'resumen de indicadores', habilidades: 'habilidades sin experto', bajas: 'cuantas bajas hay', clientes: 'clientes', nomina: 'nomina total', departamentos: 'departamentos', pronostico: 'quien queda libre en 90 dias' };
  if (toks.length === 1 && KEY[toks[0]]) return C.answer(KEY[toks[0]]);
  // pregunta de sí o no con tema reconocible
  if (/^(hay|existe|tenemos|tiene)\b/.test(q)) {
    if (/\bproyectos?\b/.test(q)) return C.answer('proyectos sin personal');
    if (/\b(banca|libres|disponibles)\b/.test(q)) return C.answer('quien esta en banca');
    if (/\b(vencid[oa]s?)\b/.test(q)) return C.answer('proyectos vencidos');
    if (/\b(equipos?|laptops?)\b/.test(q)) return C.answer('equipos por recuperar');
  }
  return null;
});
})();
