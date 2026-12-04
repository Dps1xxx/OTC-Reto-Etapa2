/* Conclusiones: cómo se llega a la conclusión, respuesta a cada pregunta del reto (P1 a P11), plan de acción y límites. */
(function () {
'use strict';
const O = window.OTCApp, V_ = O.V_, chip = O.chip, mon = O.mon, esc = O.esc;
if (!O.MODS.some(m => m.k === 'concl')) O.MODS.splice(1, 0, { k: 'concl', n: 'Conclusiones', t: 'Conclusiones del análisis', ic: 'flag-checkered', nw: 1 });
const sm = O.MODS.find(m => m.k === 'sim'); if (sm) { sm.n = 'Costo por hora'; sm.t = 'Calculadora de costo por hora'; sm.ic = 'calculator'; }
const red = O.MODS.find(m => m.k === 'red'); if (red) { red.n = 'Quién trabaja dónde'; red.t = 'Quién trabaja dónde'; red.ic = 'people-arrows'; }

const PATH = [
  ['bullseye', '1. Qué quiere saber OT', 'Se definieron 11 preguntas de negocio (P1 a P11) sobre gente, costo, talento y equipos.'],
  ['magnifying-glass-chart', '2. Mirar los datos', 'Se exploraron las colecciones del ERP: personas, proyectos, asignaciones, habilidades y equipos.'],
  ['broom', '3. Limpiar', 'Se aplicaron 11 reglas (fechas de relleno, textos, datos sensibles fuera) para confiar en las cifras.'],
  ['cubes', '4. Ordenar', 'Se armó un modelo con 3 hechos y 9 dimensiones para contestar cada pregunta con una consulta.'],
  ['display', '5. Mostrar y decidir', 'Tablero, este sitio y el ERP propuesto muestran la respuesta con meta y semáforo.'],
];
const Q = [
  ['P1', 'Capacidad', '¿Cuánta gente está trabajando y cuánta está en banca?', '30 de 75', 'bad', 'Solo el 40% de las personas activas está en un proyecto (meta: 85%). 45 están libres.', 'Mandar primero a las 21 personas de banca de consultoría a proyectos que hoy no tienen gente.', 'staff', 'Asistente de staffing'],
  ['P2', 'Capacidad', '¿Quién termina su asignación en 30, 60 y 90 días?', '0 por vencer · 3 ya vencidas', 'warn', 'Las 3 asignaciones de Marazzi ya vencieron y 24 personas no tienen fecha de fin: no se puede anticipar quién queda libre.', 'Capturar fechas de fin reales y revisar el pronóstico cada mes.', 'pron', 'Pronóstico de banca'],
  ['P3', 'Capacidad', '¿Qué proyectos no tienen personal y qué perfil necesitan?', '4 de 7 sin gente', 'bad', 'AMS Manufactura, CITI, SHINE y Fanosa están en curso sin nadie. Además 2 proyectos vencidos siguen abiertos y 6 no tienen responsable (PM).', 'Cubrir los 4 proyectos con la banca y cerrar o renovar los vencidos.', 'clientes', 'Clientes'],
  ['P4', 'Costo', '¿Cuánto cuesta una hora de cada consultor?', '$349.9 por hora', 'warn', 'Es el promedio de 70 personas con sueldo (mediana $329.1). 5 personas no tienen sueldo y no entran.', 'Usar este costo como piso para fijar tarifas de venta.', 'sim', 'Costo por hora'],
  ['P5', 'Costo', '¿Cuánto cuesta al mes cada proyecto y cada cliente?', '$1.92 M al mes', 'warn', 'Es el costo de la gente asignada. Metalsa concentra 74% de las asignaciones: dependemos mucho de un cliente.', 'Capturar el % de dedicación para repartir mejor el costo y diversificar clientes.', 'clientes', 'Clientes'],
  ['P6', 'Costo', '¿Cuánto cuesta tener gente en banca?', '$1.99 M al mes', 'bad', 'La banca pesa 50.9% de la nómina (meta: 10% o menos): $1.09 M de consultoría, $217 mil no consultiva y $691 mil de 15 personas sin puesto.', 'Bajar la banca de consultoría con proyectos y registrar el puesto de las 15 personas sin clasificar.', 'depto', 'Por departamento'],
  ['P7', 'Talento', '¿Qué habilidades tienen menos de 2 expertos?', '11 en riesgo', 'bad', '6 habilidades no tienen ningún experto activo (como OPM, Taleo, OBI y FUSE) y otras 5 dependen de una sola persona.', 'Capacitar o contratar para las 6 sin experto antes de que se vendan proyectos que las pidan.', 'matriz', 'Matriz de habilidades'],
  ['P8', 'Talento', '¿Quién de la banca sirve para los proyectos sin gente?', '24 con matriz confiable', 'warn', 'Hay candidatos, pero el ERP no guarda qué perfil pide cada proyecto; se usó un perfil propuesto.', 'Capturar el perfil requerido en cada proyecto para que el cruce sea automático.', 'staff', 'Asistente de staffing'],
  ['P9', 'Talento', '¿Cuánta gente se va cada mes y de qué puestos?', '14 de 32 con fecha', 'warn', '18 de 32 bajas no tienen fecha, así que la rotación mensual no se puede calcular con confianza.', 'Hacer obligatorios la fecha y el motivo de baja.', 'colab', 'Colaboradores'],
  ['P10', 'Calidad', '¿Los expedientes y contratos están completos?', '41 de 75 (55%)', 'warn', 'Solo 55% de las personas tienen sus 7 documentos básicos y 61 contratos están pendientes.', 'Cerrar los expedientes por departamento, empezando por los que tienen más gente en proyecto.', 'colab', 'Colaboradores'],
  ['P11', 'Activos', '¿Cuántos equipos siguen en manos de bajas y cuánto valen?', '9 por recuperar', 'bad', '17 equipos están a nombre de bajas; 9 no se han devuelto (valor conocido $40,693; 5 sin costo). Además 70 de 123 equipos no tienen costo.', 'Recuperar los 9 equipos y capturar las facturas de los que no tienen costo.', 'activos', 'Inventario'],
];
const PLAN = [
  ['Esta semana · 30 días', 'bolt', [['Cubrir con la banca los 4 proyectos sin gente', 'staff'], ['Cerrar o renovar Marazzi y SHINE', 'clientes'], ['Poner rol y fechas reales a las 29 asignaciones pendientes', 'asig'], ['Recuperar los 9 equipos de bajas', 'activos']]],
  ['En 60 a 90 días', 'calendar-check', [['Capturar % de dedicación, facturable, tarifa de venta y perfil por proyecto', 'asig'], ['Conectar el CRM para ver dinero y demanda junto a la banca', 'crm'], ['Definir un responsable (PM) en cada proyecto', 'clientes'], ['Evaluar las habilidades sin experto', 'matriz']]],
  ['Más adelante', 'rocket', [['Pronóstico mensual con las ventas del CRM', 'pron'], ['Margen por proyecto con la tarifa real', 'sim'], ['Sincronizar el CRM cada noche y mandar alertas', 'crm'], ['Medir la rotación mes a mes', 'colab']]],
];
const LIM = ['Las metas (85% de utilización, banca de 10% o menos, 2 expertos por habilidad) son sugeridas por el equipo de consultoría y deben validarse con OT.', 'La tarifa de venta por hora no existe en el ERP: los márgenes de la calculadora usan la tarifa que escribes tú.', 'El perfil que pide cada proyecto es una propuesta; hasta que se capture en el ERP, el cruce con la banca es una estimación.', '15 personas activas no tienen puesto, así que su banca no se puede clasificar.', 'Los datos tienen corte al 17 de noviembre de 2026; las oportunidades del CRM que se ven aquí son de ejemplo hasta conectar el CRM real.'];
const SC = { bad: 'Urgente', warn: 'Ojo', ok: 'Va bien' };

V_.concl = () => {
  const V = O.getV();
  if (V === 'a') return `<div class="banner a">Hoy el ERP no concluye nada: cada pantalla lista registros y la conclusión se arma a mano en Excel.</div>${O.pain([['¿Qué decisión tomo primero?', 'No hay prioridad: todo se ve igual de urgente.'], ['¿Qué respuesta tiene cada pregunta de negocio?', 'Cada una se contesta con un Excel distinto.'], ['¿Qué falta para decidir con confianza?', 'Nadie documenta los límites de los datos.']])}`;
  const C = O.crm && O.crm.CRM, opps = C ? C.opps : [], open = opps.filter(o => o.etapa !== 'Ganada' && o.etapa !== 'Perdida'), pond = open.reduce((s, o) => s + (o.monto || 0) * o.prob / 100, 0);
  const cnt = s => Q.filter(q => q[4] === s).length;
  return `<div class="hero"><div class="hero-t"><span class="hero-k">La conclusión</span><h2>OT no tiene falta de gente: tiene gente sin trabajo y trabajo sin gente.</h2><p>Hay <b>45 personas libres</b> que cuestan <b>$1.99 millones al mes</b>, mientras <b>4 de 7 proyectos en curso no tienen a nadie</b>. El problema es de <b>asignación</b> (quién va a dónde) y de <b>datos</b> (no se captura lo necesario para decidir). Ambos se resuelven con un ERP que cruce personas, proyectos y ventas.</p></div>
    <div class="hero-crm"><i class="fa-solid fa-plug"></i><div><b>Y el dinero vive en el CRM</b><p>El ERP sabe cuánto cuesta la gente; el CRM sabe cuánto se va a vender. ${opps.length ? `Con los datos de ${C.mode === 'demo' ? 'ejemplo' : 'tu CRM'} se esperan <b>${mon(pond)}</b> en ${open.length} oportunidades abiertas.` : 'Conéctalo para ver cuánto se espera vender.'} Por eso la integración es la pieza que cierra el análisis.</p></div><button class="btn dark" data-go="crm">Ver integración CRM</button></div></div>
  <div class="sech"><b><em class="fa-solid fa-route"></em></b><div><h3 style="margin:0">Cómo llegamos a la conclusión</h3><div class="fine">Cinco pasos, de la pregunta a la decisión.</div></div><i></i></div>
  <div class="cn-path">${PATH.map(p => `<div class="cn-s"><i class="fa-solid fa-${p[0]}"></i><b>${p[1]}</b><span>${p[2]}</span></div>`).join('')}</div>
  <div class="sech"><b><em class="fa-solid fa-list-check"></em></b><div><h3 style="margin:0">Las 11 preguntas, respondidas</h3><div class="fine">${cnt('bad')} urgentes · ${cnt('warn')} con ojo · ${cnt('ok')} van bien. Toca “Ver” para ir al módulo.</div></div><i></i></div>
  <div class="cn-q">${Q.map(q => `<div class="cn-c ${q[4]}"><div class="cn-h"><span class="cn-n">${q[0]}</span><span class="cn-t">${q[1]}</span>${chip(q[4], SC[q[4]])}</div><h4>${q[2]}</h4><div class="cn-a">${q[3]}</div><p>${q[5]}</p><div class="cn-d"><i class="fa-solid fa-arrow-right"></i><span><b>Qué hacer:</b> ${q[6]}</span></div><a data-go="${q[7]}">Ver en ${q[8]} →</a></div>`).join('')}</div>
  <div class="sech"><b><em class="fa-solid fa-flag-checkered"></em></b><div><h3 style="margin:0">Plan de acción</h3><div class="fine">Qué hacer primero y qué sigue.</div></div><i></i></div>
  <div class="grid g3">${PLAN.map(p => `<div class="card cn-p"><h3><i class="fa-solid fa-${p[1]}"></i> ${p[0]}</h3><ul>${p[2].map(x => `<li><a data-go="${x[1]}">${x[0]} →</a></li>`).join('')}</ul></div>`).join('')}</div>
  <div class="card cn-l"><h3><i class="fa-solid fa-triangle-exclamation"></i> Qué hay que tener presente</h3><ul>${LIM.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
};
O.concl = { Q, PLAN, LIM, PATH, SC };
})();
