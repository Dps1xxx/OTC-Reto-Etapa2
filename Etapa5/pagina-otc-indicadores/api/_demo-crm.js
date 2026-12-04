/* CRM de muestra: una fuente de datos de EJEMPLO (ficticios) que responde como lo haría la API de un CRM de verdad.
   Sirve para ver el tablero y el conector funcionando de punta a punta mientras no haya un CRM real conectado.
   NO es un CRM: no guarda nada, no se puede editar y no tiene usuarios. Solo devuelve esta lista, de solo lectura.
   Cuando exista el CRM real, se cambian las variables de Vercel (CRM_PROVIDER, CRM_BASE_URL, CRM_PATH, CRM_TOKEN…) y listo:
   el resto del tablero no cambia. Los clientes con nombre real salen del ERP; los demás se llaman «Cliente Ejemplo».

   La forma de la respuesta imita la de un CRM típico (lista dentro de data.items, página siguiente en meta.next, cuenta anidada,
   etapas en inglés), a propósito, para probar que el conector entiende estas variantes sin un mapa de campos.
   El guion bajo al inicio del nombre evita que Vercel publique este archivo como función; la ruta pública es api/demo-crm.js. */

const ROUTE = '/api/demo-crm';

/* Estado «de hoy» del CRM de muestra. Es parecido al que trae el tablero por defecto, pero con unos cambios (tratos ganados, tratos que
   subieron de probabilidad, tratos que avanzaron de etapa y dos nuevos) para que al sincronizar se vea qué cambió. Incluye tratos de IA y de
   Comercios, que el tablero separa en dos secciones del Pipeline. */
const ROWS = [
  ['op_0001', 'Soporte DBA Oracle 24x7', 'ac_01', 'Allegion', 'closed_won', 1680000, 100, '2026-11-30', '2027-01-04', 2, 12, 'dba'],
  ['op_0002', 'Migración a Oracle Cloud financiero', 'ac_02', 'Cliente Ejemplo B', 'proposal', 2450000, 50, '2027-01-20', '2027-02-15', 4, 8, 'cloud-fin'],
  ['op_0003', 'Ampliación de soporte eBS manufactura', 'ac_03', 'METALSA', 'closed_won', 2650000, 100, '2026-11-05', '2026-12-01', 3, 12, 'ebs-fin'],
  ['op_0004', 'Tablero de indicadores BI', 'ac_04', 'Parker Servicios de México', 'qualified', 540000, 25, '2027-02-10', '2027-03-01', 2, 4, 'bi'],
  ['op_0005', 'Mejoras técnicas eBS (formas y reportes)', 'ac_05', 'Grupo Daltile', 'proposal', 980000, 50, '2026-12-20', '2027-01-15', 2, 6, 'ebs-tec'],
  ['op_0006', 'Hosting eBS', 'ac_06', 'Novocast', 'qualified', 1900000, 25, '2027-03-30', '2027-04-15', 2, 12, 'dba'],
  ['op_0007', 'Implementación Cloud GL', 'ac_07', 'CITI', 'negotiation', 1800000, 90, '2026-12-05', '2027-01-10', 3, 6, 'cloud-fin'],
  ['op_0008', 'Apoyo funcional eBS temporal', 'ac_08', 'Cliente Ejemplo H', 'closed_lost', 300000, 0, '2026-10-30', '2026-11-20', 1, 3, 'ebs-fin'],
  ['op_0009', 'Renovación de soporte DBA', 'ac_09', 'Fanosa', 'negotiation', 900000, 75, '2027-01-30', '2027-02-20', 1, 12, 'dba'],
  ['op_0010', 'Optimización de base de datos', 'ac_10', 'Cliente Ejemplo J', 'closed_won', 350000, 100, '2026-11-10', '2026-11-30', 1, 3, 'dba'],
  ['op_0011', 'Ampliación de soporte AMS', 'ac_09', 'Fanosa', 'proposal', 640000, 50, '2027-01-25', '2027-02-10', 2, 6, 'ebs-fin'],
  ['op_0012', 'Implementación de BI', 'ac_11', 'Cliente Ejemplo K', 'prospecting', 1200000, 10, '2027-04-30', '2027-05-15', 3, 6, 'bi'],
  // IA: asistentes, lectura de facturas, predicciones
  ['op_0013', 'Asistente de IA para consultas de compras y proveedores', 'ac_05', 'Grupo Daltile', 'proposal', 820000, 50, '2027-01-12', '2027-02-01', 2, 5, 'ia'],
  ['op_0014', 'Lectura automática de facturas con IA (OCR)', 'ac_07', 'CITI', 'qualified', 1150000, 25, '2027-02-18', '2027-03-08', 2, 6, 'ia'],
  ['op_0015', 'Predicción de demanda de refacciones con aprendizaje automático', 'ac_01', 'Allegion', 'prospecting', 1350000, 10, '2027-04-15', '2027-05-03', 3, 6, 'ia'],
  ['op_0016', 'Agente de IA para la mesa de ayuda de eBS', 'ac_03', 'METALSA', 'negotiation', 1450000, 90, '2026-12-18', '2027-01-11', 3, 6, 'ia'],
  ['op_0017', 'Copiloto de datos para finanzas (preguntas en lenguaje natural)', 'ac_12', 'Cliente Ejemplo L', 'proposal', 960000, 50, '2027-01-28', '2027-02-15', 2, 4, 'ia'],
  ['op_0018', 'Detección de anomalías en pólizas contables con IA', 'ac_04', 'Parker Servicios de México', 'closed_won', 690000, 100, '2026-11-12', '2026-12-07', 2, 4, 'ia'],
  ['op_0019', 'Chatbot de IA para clientes y cobranza', 'ac_09', 'Fanosa', 'closed_lost', 520000, 0, '2026-11-03', '2026-11-24', 2, 4, 'ia'],
  // Comercios: tiendas, farmacias, comercio en línea
  ['op_0020', 'Integración de puntos de venta con Oracle eBS', 'ac_13', 'Tiendas Ejemplo del Norte', 'negotiation', 1750000, 75, '2026-12-14', '2027-01-11', 3, 8, 'comercio'],
  ['op_0021', 'Inventarios por tienda y reabasto automático', 'ac_14', 'Súper Ejemplo', 'proposal', 1320000, 50, '2027-01-22', '2027-02-15', 3, 6, 'comercio'],
  ['op_0022', 'Conciliación diaria de ventas de sucursales', 'ac_15', 'Farmacias Ejemplo', 'closed_won', 880000, 100, '2026-11-09', '2026-12-01', 2, 6, 'comercio'],
  ['op_0023', 'Tienda en línea conectada al ERP (e-commerce)', 'ac_16', 'Tienda en Línea Ejemplo', 'proposal', 1560000, 50, '2027-02-26', '2027-03-15', 3, 7, 'comercio'],
  ['op_0024', 'Cobranza y crédito a distribuidores', 'ac_17', 'Cliente Ejemplo M (mayorista)', 'prospecting', 740000, 10, '2027-04-02', '2027-04-26', 2, 5, 'ebs-fin'],
  ['op_0025', 'Precios y promociones por sucursal', 'ac_18', 'Grupo Ejemplo Retail', 'proposal', 1090000, 50, '2027-02-05', '2027-02-22', 2, 5, 'comercio'],
  ['op_0026', 'Predicción de ventas por tienda con IA', 'ac_14', 'Súper Ejemplo', 'qualified', 1240000, 25, '2027-03-12', '2027-04-01', 3, 6, 'ia'],
  // Más ejemplos de soporte, bases de datos y tableros
  ['op_0027', 'Renovación de soporte eBS de cobranza', 'ac_19', 'Rent A Center', 'negotiation', 1100000, 75, '2026-12-22', '2027-01-18', 2, 12, 'ebs-fin'],
  ['op_0028', 'Mantenimiento de reportes y formas personalizadas', 'ac_06', 'Novocast', 'qualified', 430000, 25, '2027-02-14', '2027-03-01', 1, 6, 'ebs-tec'],
  ['op_0029', 'Migración de base de datos Oracle a la nube (OCI)', 'ac_20', 'Cliente Ejemplo P', 'proposal', 2100000, 50, '2027-01-18', '2027-02-08', 3, 7, 'dba'],
  ['op_0030', 'Tablero de utilización y costos de proyectos', 'ac_01', 'Allegion', 'closed_won', 410000, 100, '2026-11-16', '2026-12-02', 1, 3, 'bi'],
];
const ITEMS = ROWS.map(r => ({
  id: r[0], title: r[1], account: { id: r[2], name: r[3] }, stage: r[4], amount: r[5], currency: 'MXN', probability: r[6],
  close_date: r[7], start_date: r[8], headcount: r[9], duration_months: r[10], skill: r[11], example: true,
}));

const PER_PAGE_DEFAULT = 10, PER_PAGE_MAX = 50;

/* Una página de la respuesta. query: { page, per_page } (como llega de la dirección). */
function page(query) {
  const q = query || {};
  const per = Math.max(1, Math.min(PER_PAGE_MAX, parseInt(q.per_page, 10) || PER_PAGE_DEFAULT));
  const pages = Math.max(1, Math.ceil(ITEMS.length / per));
  const pg = Math.max(1, Math.min(pages, parseInt(q.page, 10) || 1));
  return {
    status: 200,
    body: {
      data: { items: ITEMS.slice((pg - 1) * per, pg * per) },
      meta: { example: true, note: 'CRM de muestra: datos de ejemplo (ficticios), solo lectura.', page: pg, per_page: per, total: ITEMS.length, pages, next: pg < pages ? ROUTE + '?page=' + (pg + 1) + '&per_page=' + per : null },
    },
  };
}

/* fetch de mentiras que contesta con esta misma lista, para que el conector (el mismo que usaría con un CRM real) la lea sin red. */
async function fetchSample(url) {
  let u; try { u = new URL(String(url)); } catch (e) { throw new TypeError('dirección inválida'); }
  const r = u.pathname === ROUTE ? page({ page: u.searchParams.get('page'), per_page: u.searchParams.get('per_page') }) : { status: 404, body: { error: 'No existe' } };
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
}

/* Variables de entorno equivalentes, ya armadas: es lo que se pondría en Vercel para consultar esta ruta por HTTP real
   (CRM_PROVIDER=rest, CRM_BASE_URL=<tu sitio>, CRM_PATH=/api/demo-crm, CRM_AUTH=none, CRM_ARRAY_PATH=data.items, CRM_NEXT_PATH=meta.next). */
function env(readEnv) {
  const e = readEnv({ CRM_PROVIDER: 'rest', CRM_BASE_URL: 'https://crm-de-muestra.invalid', CRM_PATH: ROUTE, CRM_AUTH: 'none', CRM_ARRAY_PATH: 'data.items', CRM_NEXT_PATH: 'meta.next', CRM_PAGE_MAX: '10' });
  e.fetch = fetchSample;
  return e;
}

module.exports = { ROUTE, ITEMS, page, fetchSample, env };
