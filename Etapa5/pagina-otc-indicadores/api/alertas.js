/* Función serverless de Vercel: arma el resumen semanal de alertas y lo manda por correo (Resend).
   Solo lectura: no escribe nada en el ERP ni en el CRM. Todo secreto y todo correo salen de variables de entorno
   (nunca del navegador ni del repo). Vercel la llama sola cada lunes 8:00 (hora de Ciudad de México) según vercel.json.

     RESEND_API_KEY     llave de Resend (resend.com), la que empieza con re_
     ALERT_EMAIL_FROM   remitente, p. ej.  OT Consulting <alertas@tudominio.com>  (si falta usa el de pruebas de Resend,
                        que solo entrega al dueño de la cuenta de Resend)
     ALERT_RECIPIENTS   JSON con la lista, que genera el módulo Alertas:
                        [{"n":"Ana","e":"ana@empresa.com","r":"Dirección","c":"todo|urgente|urg_vig|ventas|gente|proyectos|orden|buenas|cifras","f":"semanal|mensual"}]
     ALERT_EMAIL_TO     (alternativa simple) correos separados por coma
     CRON_SECRET        secreto que Vercel manda solo al ejecutar el cron
     ALERT_ACCESS_KEY   clave para usar el botón manual (vista previa / prueba / enviar ahora) desde el módulo Alertas
     ALERT_BASE_URL     (opcional) dirección del tablero para los enlaces del correo
   Además, si ya tienes CRM_PROVIDER y CRM_TOKEN (ver api/crm.js), el correo suma una línea de ventas del CRM.
   Con CRM_PROVIDER=demo suma esa línea con el CRM de muestra y la marca como datos de ejemplo. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { FETCHERS, clean, same, readEnv, isConfigured } = require('./_crm');

const ROOTS = [process.cwd(), path.join(__dirname, '..')];
const readRoot = f => { for (const r of ROOTS) { try { return fs.readFileSync(path.join(r, f), 'utf8'); } catch (e) { /* prueba la siguiente */ } } throw new Error('No encontré ' + f + ' en el servidor (revisa functions.includeFiles en vercel.json).'); };
let CACHE = null;
function load() {
  if (CACHE) return CACHE;
  const sb = { window: {} }; vm.createContext(sb);
  ['data.js', 'data2.js'].forEach(f => vm.runInContext(readRoot(f), sb, { filename: f, timeout: 5000 }));
  const core = require(path.join(fs.existsSync(path.join(ROOTS[0], 'alerts-core.js')) ? ROOTS[0] : ROOTS[1], 'alerts-core.js'));
  const hd = (readRoot('data.js').match(/al (\d{1,2}-[a-z]{3}-\d{4})/i) || [])[1] || '';
  return (CACHE = { D: sb.window.OTC, D2: sb.window.OTC2, core, fecha: hd });
}

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
function recipients() {
  const out = [], AUD = load().core.AUD;
  const add = (e, n, r, c, f) => { e = String(e || '').trim(); if (EMAIL.test(e) && e.length <= 120 && !out.some(x => x.e.toLowerCase() === e.toLowerCase())) out.push({ e, n: clean(n, 60), r: clean(r, 60), c: AUD[c] ? c : 'todo', f: f === 'mensual' ? 'mensual' : 'semanal' }); };
  const j = process.env.ALERT_RECIPIENTS;
  if (j) { try { const a = JSON.parse(j); (Array.isArray(a) ? a : []).slice(0, 30).forEach(x => add(x && x.e, x && x.n, x && x.r, x && x.c, x && x.f)); } catch (e) { throw new Error('ALERT_RECIPIENTS no es un JSON válido: copia de nuevo el valor que genera el módulo Alertas.'); } }
  String(process.env.ALERT_EMAIL_TO || '').split(',').slice(0, 30).forEach(e => add(e));
  return out.slice(0, 30);
}

/* Ventas del CRM (si el CRM está configurado). Solo lo que se puede calcular sin adivinar perfiles de personas. */
const stageOf = v => { const t = String(v || '').toLowerCase(); return /ganad|won/.test(t) && !/perd|lost/.test(t) ? 'g' : /perd|lost/.test(t) ? 'p' : 'o'; };
const defProb = v => { const t = String(v || '').toLowerCase(); return /negoci|contrat/.test(t) ? 75 : /propues|proposal|quote|cotiz/.test(t) ? 50 : /califi|qualif/.test(t) ? 25 : 10; };
async function crmLine(libres) {
  const env = readEnv();
  if (!env.provider || !isConfigured(env)) return { crm: null };
  try {
    const rows = await FETCHERS[env.provider](env);
    const open = rows.filter(r => stageOf(r.etapa) === 'o');
    const pond = open.reduce((s, r) => { let p = r.prob; if (p == null) p = defProb(r.etapa); if (p > 0 && p <= 1) p *= 100; return s + (r.monto || 0) * p / 100; }, 0);
    return { crm: { n: rows.length, pond, nOpen: open.length, need: null, libres, mode: env.provider === 'demo' ? 'demo' : 'real' } };
  } catch (e) { return { crm: null, err: 'No se pudo leer el CRM: ' + clean(e && e.message, 120) }; }
}

async function compose(recipient) {
  const { D, D2, core, fecha } = load();
  const libres = D.C.filter(c => c.act && c.s === 'BC').length;
  const { crm, err } = await crmLine(libres);
  const a = core.build(D, D2, { fecha, crm });
  if (err) a.watch.push({ t: 'Esta semana no se pudo leer el CRM', d: err, go: 'crm', gl: 'Integración CRM' });
  const base = (process.env.ALERT_BASE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '')).replace(/\/$/, '');
  const view = core.forAudience(a, recipient && recipient.c);
  return { a: view, base, html: core.html(view, base), text: core.text(view, base) };
}

const scrub = s => clean(s, 200).replace(/[^\s@<>]+@[^\s@<>]+/g, '***');
async function sendOne(from, to, subject, html, text) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, html, text }), signal: ac.signal });
    if (r.ok) return { ok: true };
    let m = ''; try { m = (await r.json()).message || ''; } catch (e) { /* sin cuerpo */ }
    return { ok: false, err: 'Resend respondió ' + r.status + (m ? ': ' + scrub(m) : '') };
  } catch (e) { return { ok: false, err: 'No se pudo contactar a Resend: ' + scrub(e && e.message) }; } finally { clearTimeout(t); }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const cron = process.env.CRON_SECRET || '', key = process.env.ALERT_ACCESS_KEY || '';
  const q = req.query || {}, action = String(q.action || 'ping');
  if (!cron && !key) return res.status(200).json({ configured: false });
  const auth = String(req.headers.authorization || ''), xk = String(req.headers['x-access-key'] || '');
  const isCron = !!cron && same(auth, 'Bearer ' + cron), isUser = !!key && same(xk, key);
  if (!isCron && !isUser) return res.status(401).json({ configured: true, locked: true, error: 'Clave de acceso incorrecta.' });
  try {
    const list = recipients(), from = process.env.ALERT_EMAIL_FROM || 'OT Consulting <onboarding@resend.dev>';
    if (action === 'ping') return res.status(200).json({ configured: true, ok: true, checks: { resend: !!process.env.RESEND_API_KEY, from: !!process.env.ALERT_EMAIL_FROM, recipients: list.length, crm: isConfigured(readEnv()), cron: !!cron, key: !!key } });
    if (action === 'preview') { const c = await compose(); return res.status(200).json({ configured: true, ok: true, head: c.a.head, urgent: c.a.urgent.length, watch: c.a.watch.length, html: c.html, text: c.text }); }
    if (action !== 'send') return res.status(400).json({ configured: true, ok: false, error: 'Acción desconocida.' });
    if (!process.env.RESEND_API_KEY) return res.status(200).json({ configured: true, ok: false, error: 'Falta RESEND_API_KEY en Vercel.' });
    if (!list.length) return res.status(200).json({ configured: true, ok: false, error: 'No hay destinatarios: define ALERT_RECIPIENTS o ALERT_EMAIL_TO en Vercel.' });
    const test = String(q.test || '') === '1';
    const day = new Date().getUTCDate();
    // El cron corre cada lunes; quien pidió "mensual" solo recibe el primer lunes del mes. Las pruebas y el envío manual ignoran esa regla.
    const to = test ? list.slice(0, 1) : (isCron && !isUser ? list.filter(x => x.f !== 'mensual' || day <= 7) : list);
    const out = { sent: 0, failed: 0, errors: [] };
    const cache = {};
    for (const r of to) {
      const k = r.c; const c = cache[k] || (cache[k] = await compose(r));
      const subj = load().core.subject(c.a, test);
      const s = await sendOne(from, r.e, subj, c.html, c.text);
      if (s.ok) out.sent++; else { out.failed++; if (out.errors.length < 3 && !out.errors.includes(s.err)) out.errors.push(s.err); }
    }
    return res.status(200).json(Object.assign({ configured: true, ok: out.failed === 0 && out.sent > 0, test, skipped: list.length - to.length }, out));
  } catch (e) {
    return res.status(200).json({ configured: true, ok: false, error: clean(e && e.message, 200) });
  }
};
