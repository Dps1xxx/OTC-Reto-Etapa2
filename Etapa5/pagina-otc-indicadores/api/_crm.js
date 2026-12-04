/* Conector de CRM compartido por /api/crm y /api/alertas (el guion bajo al inicio evita que Vercel lo publique como función).
   SOLO LECTURA: únicamente hace GET (o POST de consulta si lo pides) y nunca escribe en el CRM.

   Proveedores listos: hubspot, pipedrive, salesforce y "rest" (cualquier API que devuelva JSON, incluido un CRM propio en Vercel).
   Además "demo": el CRM de muestra (datos de ejemplo, ver api/_demo-crm.js). Pasa por el mismo código que "rest", sin variables ni token,
   para ver el conector funcionando mientras no haya un CRM real.

   ── Modo "rest": variables de entorno (Vercel → Settings → Environment Variables) ──────────────────────────────
   CRM_PROVIDER      rest
   CRM_BASE_URL      https://mi-crm.vercel.app                         (obligatoria; debe ser https)
   CRM_PATH          /api/oportunidades?estado=abiertas                (obligatoria; puede traer parámetros)
   CRM_TOKEN         el token o llave de la API                        (no hace falta si CRM_AUTH=none)
   CRM_AUTH          bearer (por defecto) | header | basic | query | none
                     bearer → Authorization: Bearer <token>   · header → <CRM_AUTH_HEADER>: <token>  (por defecto x-api-key)
                     basic  → usuario CRM_USER y token como contraseña · query → ?<CRM_AUTH_QUERY>=<token> (por defecto api_key)
   CRM_HEADERS       (opcional) JSON con encabezados extra, p. ej. {"x-vercel-protection-bypass":"…"}
   CRM_METHOD        (opcional) GET (por defecto) o POST; con POST, CRM_BODY es el JSON de la consulta
   CRM_ARRAY_PATH    (opcional) dónde está la lista en la respuesta, p. ej. data.items. Si falta, se busca sola
   CRM_NEXT_PATH     (opcional) dónde viene la dirección de la página siguiente, p. ej. links.next
   CRM_PAGE_PARAM    (opcional) si se pagina con número de página, el nombre del parámetro, p. ej. page
   CRM_PAGE_MAX      (opcional) máximo de páginas a leer (1 a 10; por defecto 5)
   CRM_FIELD_MAP     (opcional) JSON con el campo del CRM para cada dato del tablero, p. ej.
                     {"cli":"cuenta.nombre","nom":"titulo","etapa":"fase","monto":"importe","prob":"probabilidad","cierre":"fecha_cierre",
                      "inicio":"inicio","personas":"personas","meses":"meses","perfil":"perfil"}
                     Sin mapa, el tablero reconoce nombres comunes en español o inglés (cliente/account, nombre/name, etapa/stage,
                     monto/amount, probabilidad/probability, cierre/close_date…). Mira los nombres con /api/crm?action=fields.
   CRM_ACCESS_KEY    clave que debe mandar la página (encabezado x-access-key); sin ella la función no entrega nada

   Qué espera el tablero de cada oportunidad: cli (cliente), nom (nombre), etapa, monto, prob (0–100), cierre (AAAA-MM-DD);
   opcionales: inicio, personas, meses, perfil. Si tu CRM propio devuelve un arreglo JSON con esos nombres, no necesitas mapa. */
const crypto = require('crypto');

const clean = (v, n) => (v == null ? '' : String(v)).slice(0, n || 120);
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const dig = (o, path) => String(path || '').split('.').filter(Boolean).reduce((a, k) => (a == null ? a : a[k]), o);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/* ---------- variables de entorno ---------- */
function readEnv(e) {
  e = e || process.env;
  return {
    provider: (e.CRM_PROVIDER || '').toLowerCase(), token: e.CRM_TOKEN || '', base: e.CRM_BASE_URL || '', path: e.CRM_PATH || '', map: e.CRM_FIELD_MAP || '', key: e.CRM_ACCESS_KEY || '',
    method: (e.CRM_METHOD || 'GET').toUpperCase(), body: e.CRM_BODY || '', auth: (e.CRM_AUTH || 'bearer').toLowerCase(), authHeader: e.CRM_AUTH_HEADER || 'x-api-key', authQuery: e.CRM_AUTH_QUERY || 'api_key', user: e.CRM_USER || '',
    headers: e.CRM_HEADERS || '', arrayPath: e.CRM_ARRAY_PATH || '', nextPath: e.CRM_NEXT_PATH || '', pageParam: e.CRM_PAGE_PARAM || '', pageMax: Math.max(1, Math.min(10, parseInt(e.CRM_PAGE_MAX, 10) || 5)),
  };
}
const isConfigured = env => !!FETCHERS[env.provider] && (env.provider === 'demo' || !!env.token || (env.provider === 'rest' && env.auth === 'none'));
function jsonEnv(name, s) {
  if (!s) return {};
  try { const j = JSON.parse(s); if (j && typeof j === 'object' && !Array.isArray(j)) return j; } catch (e) { /* cae al error de abajo */ }
  throw new Error(name + ' no es un JSON válido (debe ser un objeto con llaves { }).');
}

/* ---------- petición ---------- */
async function getJson(url, headers, init, fx) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await (fx || fetch)(url, Object.assign({ headers: Object.assign({ Accept: 'application/json' }, headers), signal: ac.signal }, init));
    if (!r.ok) throw new Error('El CRM respondió ' + r.status + (r.status === 401 || r.status === 403 ? ' (revisa CRM_TOKEN y CRM_AUTH)' : r.status === 404 ? ' (revisa CRM_BASE_URL y CRM_PATH)' : ''));
    const txt = await r.text();
    if (txt.length > 5e6) throw new Error('La respuesta del CRM pesa más de 5 MB; pídele menos registros.');
    try { return JSON.parse(txt); } catch (e) { throw new Error('El CRM no respondió un JSON válido (¿es la ruta correcta?).'); }
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('El CRM tardó más de 12 segundos en responder.');
    if (e instanceof TypeError) throw new Error('No se pudo conectar con el CRM (¿está caído, o redirige a otra dirección?).');
    throw e;
  } finally { clearTimeout(t); }
}

/* ---------- modo REST genérico ---------- */
const AUTO_ARRAYS = ['records', 'data', 'value', 'results', 'items', 'deals', 'opportunities', 'oportunidades', 'rows'];
async function restRaw(env) {
  if (!env.base || !env.path) throw new Error('Falta CRM_BASE_URL o CRM_PATH');
  let base; try { base = new URL(env.base); } catch (e) { throw new Error('CRM_BASE_URL no es una dirección válida.'); }
  if (!(base.protocol === 'https:' || (base.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(base.hostname)))) throw new Error('CRM_BASE_URL debe empezar con https://');
  if (/^https?:/i.test(env.path)) throw new Error('CRM_PATH debe ser solo la ruta (por ejemplo /api/oportunidades); la dirección va en CRM_BASE_URL.');
  const extra = jsonEnv('CRM_HEADERS', env.headers), method = env.method === 'POST' ? 'POST' : 'GET';
  const hdr = {}; Object.keys(extra).slice(0, 10).forEach(k => { if (/^[A-Za-z0-9-]{1,60}$/.test(k)) hdr[k] = clean(extra[k], 500); });
  if (method === 'POST') { jsonEnv('CRM_BODY', env.body); hdr['Content-Type'] = 'application/json'; }
  const mode = ['bearer', 'header', 'basic', 'query', 'none'].includes(env.auth) ? env.auth : 'bearer';
  if (mode !== 'none' && !env.token) throw new Error('Falta CRM_TOKEN (o usa CRM_AUTH=none si la API es abierta).');
  if (mode === 'bearer') hdr.Authorization = 'Bearer ' + env.token;
  if (mode === 'basic') hdr.Authorization = 'Basic ' + Buffer.from((env.user || '') + ':' + env.token).toString('base64');
  if (mode === 'header') { if (!/^[A-Za-z0-9-]{1,60}$/.test(env.authHeader)) throw new Error('CRM_AUTH_HEADER no es un nombre de encabezado válido.'); hdr[env.authHeader] = env.token; }
  const root = base.origin + base.pathname.replace(/\/$/, '');
  let url = new URL(root + (env.path[0] === '/' ? '' : '/') + env.path);
  const out = [];
  for (let page = 1; page <= env.pageMax && out.length < 500; page++) {
    if (env.pageParam) url.searchParams.set(env.pageParam, String(page));
    if (mode === 'query') url.searchParams.set(env.authQuery, env.token);
    const j = await getJson(url.toString(), hdr, { method, redirect: 'error', body: method === 'POST' ? (env.body || '{}') : undefined }, env.fetch);
    const arr = env.arrayPath ? dig(j, env.arrayPath) : (Array.isArray(j) ? j : AUTO_ARRAYS.map(k => j && j[k]).find(Array.isArray));
    if (!Array.isArray(arr)) throw new Error(env.arrayPath ? 'No encontré una lista en «' + clean(env.arrayPath, 60) + '» dentro de la respuesta.' : 'No encontré la lista de oportunidades en la respuesta: define CRM_ARRAY_PATH (por ejemplo data.items).');
    out.push.apply(out, arr);
    if (env.nextPath) { const nx = dig(j, env.nextPath); if (!nx) break; let nu; try { nu = new URL(String(nx), url); } catch (e) { break; } if (nu.origin !== base.origin) break; url = nu; }
    else if (env.pageParam) { if (!arr.length) break; }
    else break;
  }
  return out.slice(0, 500);
}
/* Nombres comunes que se reconocen solos cuando no hay CRM_FIELD_MAP */
const ALT = {
  cli: ['cliente', 'client', 'customer', 'account', 'account_name', 'company', 'empresa', 'org_name'],
  nom: ['nombre', 'name', 'title', 'titulo', 'deal_name', 'dealname', 'oportunidad', 'opportunity'],
  etapa: ['etapa', 'stage', 'stage_name', 'stagename', 'fase', 'status', 'estatus'],
  monto: ['monto', 'amount', 'value', 'valor', 'importe', 'total'],
  prob: ['probabilidad', 'probability', 'prob', 'probabilidad_cierre'],
  cierre: ['cierre', 'close_date', 'closedate', 'expected_close_date', 'fecha_cierre'],
  inicio: ['inicio', 'start_date', 'fecha_inicio'],
  personas: ['personas', 'people', 'headcount', 'num_personas'],
  meses: ['meses', 'months', 'duracion_meses', 'duration_months'],
  perfil: ['perfil', 'profile', 'skill', 'perfil_requerido'],
};
const FIELD_KEYS = Object.keys(ALT);
function pick(r, k, map) {
  if (map[k]) return dig(r, map[k]);
  for (const a of ALT[k]) { const v = r && r[a]; if (v == null) continue; if (typeof v !== 'object') return v; const n = v.name || v.nombre || v.title; if (n) return n; }
  return null;
}
function mapRow(r, map) {
  const nm = v => (v && typeof v === 'object' ? (v.name || v.nombre || v.title || '') : v);
  return { cli: nm(pick(r, 'cli', map)), nom: pick(r, 'nom', map), etapa: nm(pick(r, 'etapa', map)), monto: num(pick(r, 'monto', map)), prob: num(pick(r, 'prob', map)), cierre: pick(r, 'cierre', map), inicio: pick(r, 'inicio', map), personas: num(pick(r, 'personas', map)), meses: num(pick(r, 'meses', map)), perfil: pick(r, 'perfil', map) };
}
/* Rutas de los campos de un registro (sin valores), para ayudar a armar CRM_FIELD_MAP */
function flatKeys(o, pre, depth, out) {
  out = out || []; pre = pre || ''; depth = depth || 0;
  if (o && typeof o === 'object' && !Array.isArray(o) && depth < 3) Object.keys(o).slice(0, 60).forEach(k => { const v = o[k], p = pre ? pre + '.' + k : k; if (v && typeof v === 'object' && !Array.isArray(v)) flatKeys(v, p, depth + 1, out); else out.push(p); });
  return out.slice(0, 120);
}

const FETCHERS = {
  async hubspot(env) {
    const j = await getJson('https://api.hubapi.com/crm/v3/objects/deals?limit=100&properties=dealname,amount,dealstage,closedate,hs_deal_stage_probability', { Authorization: 'Bearer ' + env.token });
    return (j.results || []).map(d => { const p = d.properties || {}; const pr = num(p.hs_deal_stage_probability); return { cli: '', nom: p.dealname, etapa: p.dealstage, monto: num(p.amount), prob: pr == null ? null : (pr <= 1 ? pr * 100 : pr), cierre: p.closedate }; });
  },
  async pipedrive(env) {
    const base = 'https://api.pipedrive.com';
    const j = await getJson(base + '/v1/deals?status=all_not_deleted&limit=100', { 'x-api-token': env.token });
    return (j.data || []).map(d => ({ cli: d.org_name, nom: d.title, etapa: d.status === 'won' ? 'ganada' : d.status === 'lost' ? 'perdida' : String(d.stage_id || ''), monto: num(d.value), prob: num(d.probability), cierre: d.expected_close_date }));
  },
  async salesforce(env) {
    if (!env.base) throw new Error('Falta CRM_BASE_URL');
    const q = env.path || '/services/data/v59.0/query?q=' + encodeURIComponent('SELECT Name, Amount, StageName, Probability, CloseDate, Account.Name FROM Opportunity ORDER BY CloseDate DESC LIMIT 100');
    const j = await getJson(env.base.replace(/\/$/, '') + q, { Authorization: 'Bearer ' + env.token });
    return (j.records || []).map(r => ({ cli: dig(r, 'Account.Name'), nom: r.Name, etapa: r.StageName, monto: num(r.Amount), prob: num(r.Probability), cierre: r.CloseDate }));
  },
  async rest(env) {
    const map = jsonEnv('CRM_FIELD_MAP', env.map), arr = await restRaw(env);
    return arr.map(r => mapRow(r, map));
  },
  /* CRM de muestra: ignora cualquier variable y lee la lista de ejemplo con el mismo código del modo rest */
  async demo() { return FETCHERS.rest(demoEnv()); },
};
const demoEnv = () => require('./_demo-crm').env(readEnv);

/* Revisa el primer registro: qué campos trae el CRM y cuáles datos del tablero ya reconoce (sin devolver valores) */
async function inspect(env) {
  if (env.provider === 'demo') env = demoEnv();
  if (env.provider !== 'rest') throw new Error('Esta revisión solo aplica al modo rest.');
  const map = jsonEnv('CRM_FIELD_MAP', env.map), arr = await restRaw(env), first = arr[0];
  if (!first || typeof first !== 'object') return { count: arr.length, keys: [], found: {} };
  const m = mapRow(first, map), found = {};
  FIELD_KEYS.forEach(k => { found[k] = m[k] != null && m[k] !== ''; });
  return { count: arr.length, keys: flatKeys(first), found };
}

module.exports = { FETCHERS, clean, num, dig, same, readEnv, isConfigured, inspect, demoEnv, FIELD_KEYS };
