/* Pulido: frase de resumen en los módulos largos, paginación de tablas, guía de inicio, glosario e impresión. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, V_ = O.V_, S = O.S, ACT = O.ACT, chip = O.chip, mon = O.mon;

/* ---------- frase de resumen (solo en "Con la propuesta") ---------- */
const head = (icon, title, text, btns) => `<div class="mh"><i class="fa-solid fa-${icon}"></i><div><b>${title}</b><p>${text}</p></div>${(btns || []).map(b => `<button class="btn slate" data-pol="${b[1]}">${b[0]}</button>`).join('')}</div>`;
const HEAD = {
  colab: () => { const ok = ACT.filter(c => c.d === 7).length, sp = ACT.filter(c => c.s === 'BS').length; return head('users', `${ACT.length} personas activas`, `${O.conAsg} trabajan en un proyecto y ${O.banca} están libres. ${ok} tienen el expediente completo y ${sp} de las libres no tienen puesto registrado.`, [['Ver solo a quienes están libres', 'colSit:banca'], ['Ver todos', 'colSit:all']]); },
  asig: () => { const A = D.A, sr = A.filter(a => !a.rol).length, f9 = A.filter(a => a.fd).length; return head('user-check', `${A.length} asignaciones`, `${sr} no tienen rol y ${f9} empiezan el 01/01/1990, una fecha de relleno. Mientras eso no se capture bien, no se puede saber cuánto dura nadie en un proyecto.`, [['Ver las que no tienen rol', 'asgF:rol'], ['Ver todas', 'asgF:all']]); },
  activos: () => { const E = D.E, rec = E.filter(e => e.rec).length, nc = E.filter(e => !e.costo).length; return head('laptop', `${E.length} equipos de cómputo`, `${rec} siguen a nombre de alguien que ya se fue y ${nc} no tienen el costo registrado. Recuperar los primeros y capturar las facturas de los segundos es lo más rápido para ordenar el inventario.`); },
  matriz: () => head('table-cells', 'Quién sabe qué', `Cada fila es una persona y cada columna de habilidad tiene un nivel. Una celda vacía quiere decir “no se ha evaluado”, no que la persona no sepa.`),
  hab: () => head('star', `${D.H.length} habilidades`, `${D.H.filter(h => h.a < 2).length} tienen menos de 2 personas que las dominen. Esa es la lista a vigilar si alguien se va.`),
  roles: () => head('briefcase', `${D.R.length} roles`, `Cada rol muestra cuánto cuesta una hora de quien lo ocupa y cuántas de esas personas están en proyecto.`),
};
Object.keys(HEAD).forEach(k => { const orig = V_[k]; V_[k] = function () { const h = orig.apply(this, arguments); return O.getV() === 'd' ? HEAD[k]() + h : h; }; });

/* ---------- resumen: guía de inicio ---------- */
const GUIDE = `<div class="gd"><div class="gd-h"><b>¿Por dónde empiezo?</b><span>Elige la pregunta que quieres resolver</span></div><div class="gd-g">
  ${[['user-clock', '¿Quién está libre?', 'Ve a las personas sin proyecto por departamento', 'depto'], ['user-plus', '¿Quién cubre un proyecto sin gente?', 'Te propongo candidatos de la banca', 'staff'], ['calculator', '¿Cuánto cuesta una hora?', 'Arma un equipo y ve el costo y el margen', 'sim'], ['plug', '¿Qué se está vendiendo?', 'Las oportunidades del CRM contra la banca', 'crm'], ['flag-checkered', '¿Qué concluimos?', 'Las 11 preguntas del reto, respondidas', 'concl']].map(g => `<button data-go="${g[3]}"><i class="fa-solid fa-${g[0]}"></i><b>${g[1]}</b><span>${g[2]}</span></button>`).join('')}
</div></div>`;
const dash0 = V_.dash; V_.dash = function () { const h = dash0.apply(this, arguments); return O.getV() === 'd' ? h.replace('<div class="grid g4 kp4">', GUIDE + '<div class="grid g4 kp4">') : h; };

/* ---------- conclusiones: imprimir y glosario ---------- */
const GLO = [['Banca', 'Personas activas que no están en ningún proyecto, pero cuyo sueldo sí se paga.'], ['Utilización', 'De cada 100 personas activas, cuántas están trabajando en un proyecto. La meta es 85.'], ['Asignación', 'Una persona puesta en un proyecto con un rol y unas fechas.'], ['Pipeline', 'La lista de oportunidades de venta que el CRM tiene abiertas, ordenadas por etapa.'], ['Probabilidad', 'Qué tan seguro es que una oportunidad se cierre. $100 con 50% cuentan como $50 esperados.'], ['Margen', 'Lo que cobra OT menos lo que cuesta la gente. Si es negativo, el proyecto pierde dinero.'], ['Cobertura de habilidad', 'Cuántas personas dominan una habilidad. Con menos de 2 hay riesgo.'], ['CRM', 'La herramienta de ventas donde viven los clientes, las oportunidades y el dinero.']];
O.glossary = GLO;
const con0 = V_.concl; V_.concl = function () {
  const h = con0.apply(this, arguments); if (O.getV() !== 'd') return h;
  return h.replace('<div class="sech"><b><em class="fa-solid fa-route">', '<div class="no-print" style="display:flex;justify-content:flex-end"><button class="btn slate" data-pol="print"><i class="fa-solid fa-print"></i> Imprimir o guardar en PDF</button></div><div class="sech"><b><em class="fa-solid fa-route">')
    + `<div class="card"><h3><i class="fa-solid fa-book-open" style="color:var(--red)"></i> Glosario: las palabras que se usan aquí</h3><div class="glo">${GLO.map(g => `<div><b>${g[0]}</b><span>${g[1]}</span></div>`).join('')}</div></div>`;
};

/* ---------- paginación de tablas largas ---------- */
const PGN = 25, PG = { m: '', n: {} };
function paginate() {
  const m = O.getM(); if (PG.m !== m) { PG.m = m; PG.n = {}; }
  document.querySelectorAll('#view .tw').forEach((tw, ti) => {
    const tb = tw.querySelector('tbody'); if (!tb || tw.dataset.pg) return;
    const rows = [...tb.children].filter(r => r.tagName === 'TR'); if (rows.length <= PGN + 5) return;
    tw.dataset.pg = '1'; let shown = PG.n[ti] || PGN;
    const bar = document.createElement('div'); bar.className = 'pgbar no-print';
    const upd = () => { rows.forEach((r, i) => { r.hidden = i >= shown; }); const vis = Math.min(shown, rows.length); bar.innerHTML = `<span>Mostrando <b>${vis}</b> de <b>${rows.length}</b></span>${vis < rows.length ? '<button class="btn slate" data-pgn="more">Mostrar 25 más</button><button class="btn slate" data-pgn="all">Mostrar todo</button>' : '<button class="btn slate" data-pgn="less">Mostrar menos</button>'}`; PG.n[ti] = shown; };
    bar.addEventListener('click', e => { const b = e.target.closest('[data-pgn]'); if (!b) return; const a = b.dataset.pgn; shown = a === 'more' ? shown + PGN : a === 'all' ? rows.length : PGN; upd(); });
    tw.after(bar); upd();
  });
}
const view = document.getElementById('view');
if (view) new MutationObserver(paginate).observe(view, { childList: true });
paginate();

/* ---------- acciones de los botones nuevos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pol]'); if (!b) return;
  const v = b.dataset.pol; if (v === 'print') { window.print(); return; }
  const [k, val] = v.split(':'); S[k] = val; O.render(true);
});
})();
