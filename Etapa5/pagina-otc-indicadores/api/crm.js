/* Función serverless de Vercel: lee oportunidades de un CRM y las entrega normalizadas al tablero.
   Solo lectura. El token y la URL salen de variables de entorno (nunca del navegador ni del repo).
   Todas las variables y el modo "rest" (API/JSON, incluido un CRM propio en Vercel) están explicados en api/_crm.js.

     CRM_PROVIDER   hubspot | pipedrive | salesforce | rest | demo
     CRM_TOKEN      token de acceso del CRM
     CRM_ACCESS_KEY clave que debe mandar la página en el encabezado x-access-key (obligatoria)
     (modo rest) CRM_BASE_URL, CRM_PATH, CRM_AUTH, CRM_FIELD_MAP, CRM_ARRAY_PATH, CRM_NEXT_PATH… → ver api/_crm.js

   Acciones:  /api/crm?action=ping    prueba la conexión y cuenta registros
              /api/crm?action=opps    entrega las oportunidades
              /api/crm?action=fields  (rest) muestra los campos que trae el CRM y cuáles ya reconoce el tablero, sin valores

   CRM de muestra: agrega &demo=1 a cualquiera de las acciones y la función lee la lista de EJEMPLO de api/_demo-crm.js con el mismo
   conector, sin variables, sin token y sin clave (no hay nada que proteger). Ese modo ignora por completo el CRM real y sus llaves. */
const { FETCHERS, clean, same, readEnv, isConfigured, inspect } = require('./_crm');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const q = req.query || {}, sample = String(q.demo || '') === '1';
  // Con demo=1 no se lee ninguna variable: el entorno queda vacío y solo cuenta el proveedor de muestra.
  const env = sample ? Object.assign(readEnv({}), { provider: 'demo' }) : readEnv();
  if (!sample) {
    if (!env.provider || !isConfigured(env)) return res.status(200).json({ configured: false });
    if (!env.key) return res.status(200).json({ configured: true, locked: true, error: 'Falta definir CRM_ACCESS_KEY en el servidor: sin ella la función no entrega datos.' });
    if (!same(req.headers['x-access-key'] || '', env.key)) return res.status(200).json({ configured: true, locked: true, error: 'Clave de acceso incorrecta.' });
  }
  const action = String(q.action || 'ping'), demo = env.provider === 'demo';
  try {
    if (action === 'fields') return res.status(200).json(Object.assign({ configured: true, ok: true, provider: env.provider, demo }, await inspect(env)));
    const rows = await FETCHERS[env.provider](env);
    if (action === 'ping') return res.status(200).json({ configured: true, ok: true, provider: env.provider, demo, count: rows.length });
    const opps = rows.slice(0, 500).map(r => ({ cli: clean(r.cli), nom: clean(r.nom), etapa: clean(r.etapa, 40), monto: r.monto, prob: r.prob, cierre: clean(r.cierre, 30), inicio: clean(r.inicio, 30), personas: r.personas == null ? null : r.personas, meses: r.meses == null ? null : r.meses, perfil: clean(r.perfil, 40) }));
    return res.status(200).json({ configured: true, ok: true, provider: env.provider, demo, count: opps.length, opps });
  } catch (e) {
    return res.status(200).json({ configured: true, ok: false, error: clean(e && e.message, 200) });
  }
};
