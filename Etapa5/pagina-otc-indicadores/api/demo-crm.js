/* Ruta pública de solo lectura del CRM de muestra (datos de EJEMPLO, ficticios). Ver api/_demo-crm.js.
   Sirve para probar el conector por HTTP real: apunta CRM_BASE_URL a tu sitio y CRM_PATH a /api/demo-crm
   (CRM_PROVIDER=rest, CRM_AUTH=none, CRM_ARRAY_PATH=data.items, CRM_NEXT_PATH=meta.next).
   No hay nada que proteger: solo devuelve la lista de ejemplo, no guarda nada y no acepta cambios.
     /api/demo-crm?page=1&per_page=4 */
const { page } = require('./_demo-crm');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Esta ruta es de solo lectura.' });
  }
  const r = page(req.query);
  return res.status(r.status).json(r.body);
};
