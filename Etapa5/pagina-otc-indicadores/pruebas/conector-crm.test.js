/* Pruebas del conector de CRM (api/_crm.js, api/crm.js), del CRM de muestra (api/_demo-crm.js, api/demo-crm.js) y de la función de alertas (api/alertas.js).
   No usan ningún CRM real ni mandan correos: levantan un servidor falso en tu computadora y simulan Resend.
   Se corren con:  node pruebas/conector-crm.test.js   (necesita Node 18 o más nuevo) */
const http = require('http'), assert = require('assert'), path = require('path');
const crmMod = require(path.join(__dirname, '..', 'api', '_crm.js'));
const crmFn = require(path.join(__dirname, '..', 'api', 'crm.js'));
const alertFn = require(path.join(__dirname, '..', 'api', 'alertas.js'));
const demoMod = require(path.join(__dirname, '..', 'api', '_demo-crm.js'));
const demoFn = require(path.join(__dirname, '..', 'api', 'demo-crm.js'));

const DEALS = [
  { id: 1, name: 'Soporte DBA', account: { name: 'Cliente A' }, stage: 'Negotiation', amount: '780000', probability: 75, close_date: '2026-12-10', people: 2, months: 12 },
  { id: 2, name: 'Cloud GL', account: { name: 'Cliente B' }, stage: 'Closed Won', amount: 1800000, probability: 100, close_date: '2026-11-20' },
  { id: 3, name: 'Perdido', account: { name: 'Cliente C' }, stage: 'Closed Lost', amount: 5, probability: 0, close_date: '2026-10-01' },
];
const seen = [];
const srv = http.createServer((q, r) => {
  let body = ''; q.on('data', c => body += c); q.on('end', () => {
    seen.push(q.url);
    const u = new URL(q.url, 'http://x'), send = (c, j) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(typeof j === 'string' ? j : JSON.stringify(j)); };
    switch (u.pathname) {
      case '/bearer': return q.headers.authorization === 'Bearer T0K' ? send(200, DEALS) : send(401, {});
      case '/header': return q.headers['x-api-key'] === 'T0K' ? send(200, { data: { items: DEALS } }) : send(401, {});
      case '/query': return u.searchParams.get('api_key') === 'T0K' ? send(200, { results: DEALS }) : send(401, {});
      case '/basic': return q.headers.authorization === 'Basic ' + Buffer.from('usr:T0K').toString('base64') ? send(200, DEALS) : send(401, {});
      case '/open': return send(200, DEALS);
      case '/next': { const pg = +(u.searchParams.get('p') || 1); return send(200, { items: [DEALS[pg - 1]], links: { next: pg < 3 ? 'http://127.0.0.1:' + srv.address().port + '/next?p=' + (pg + 1) : null } }); }
      case '/evil': return send(200, { items: [DEALS[0]], links: { next: 'http://evil.example/steal' } });
      case '/pages': { const pg = +u.searchParams.get('page'); return send(200, { rows: pg <= 2 ? [DEALS[pg - 1]] : [] }); }
      case '/post': return send(200, q.method === 'POST' && JSON.parse(body).estado === 'abiertas' ? DEALS : []);
      case '/api/demo-crm': { const o = { setHeader() {}, status(c) { o.c = c; return o; }, json: j => send(o.c || 200, j) }; return demoFn({ method: q.method, query: Object.fromEntries(u.searchParams) }, o); }
      case '/html': r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<html>');
      case '/redir': r.writeHead(302, { location: 'http://evil.example/' }); return r.end();
      default: return send(404, {});
    }
  });
});

let ok = 0, bad = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  ✓', name); } catch (e) { bad++; console.log('  ✗', name, '→', e.message); } };

srv.listen(0, '127.0.0.1', async () => {
  const base = 'http://127.0.0.1:' + srv.address().port;
  const rows = env => crmMod.FETCHERS.rest(crmMod.readEnv(Object.assign({ CRM_PROVIDER: 'rest', CRM_BASE_URL: base, CRM_TOKEN: 'T0K' }, env)));
  const fails = async (env, re) => { let m = ''; try { await rows(env); } catch (e) { m = e.message; } assert.ok(re.test(m), 'mensaje inesperado: «' + m + '»'); };

  console.log('Conector REST (API / JSON)');
  await t('bearer: lee y normaliza (nombres en inglés sin mapa)', async () => { const r = await rows({ CRM_PATH: '/bearer' }); assert.strictEqual(r.length, 3); assert.deepStrictEqual([r[0].cli, r[0].nom, r[0].etapa, r[0].monto, r[0].prob, r[0].cierre, r[0].personas, r[0].meses], ['Cliente A', 'Soporte DBA', 'Negotiation', 780000, 75, '2026-12-10', 2, 12]); });
  await t('token incorrecto: explica qué revisar', () => fails({ CRM_PATH: '/bearer', CRM_TOKEN: 'x' }, /401.*CRM_TOKEN/));
  await t('header personalizado + CRM_ARRAY_PATH', async () => assert.strictEqual((await rows({ CRM_PATH: '/header', CRM_AUTH: 'header', CRM_ARRAY_PATH: 'data.items' })).length, 3));
  await t('sin CRM_ARRAY_PATH y lista anidada: pide definirlo', () => fails({ CRM_PATH: '/header', CRM_AUTH: 'header' }, /CRM_ARRAY_PATH/));
  await t('token en la dirección (query)', async () => assert.strictEqual((await rows({ CRM_PATH: '/query', CRM_AUTH: 'query' })).length, 3));
  await t('autenticación basic', async () => assert.strictEqual((await rows({ CRM_PATH: '/basic', CRM_AUTH: 'basic', CRM_USER: 'usr' })).length, 3));
  await t('API abierta (CRM_AUTH=none) sin token', async () => assert.strictEqual((await rows({ CRM_PATH: '/open', CRM_AUTH: 'none', CRM_TOKEN: '' })).length, 3));
  await t('sin token y con auth: avisa', () => fails({ CRM_PATH: '/open', CRM_TOKEN: '' }, /CRM_TOKEN/));
  await t('paginación con CRM_NEXT_PATH', async () => assert.strictEqual((await rows({ CRM_PATH: '/next', CRM_AUTH: 'none', CRM_NEXT_PATH: 'links.next' })).length, 3));
  await t('no sigue la página siguiente si es de otro servidor', async () => { const r = await rows({ CRM_PATH: '/evil', CRM_AUTH: 'none', CRM_NEXT_PATH: 'links.next' }); assert.strictEqual(r.length, 1); assert.ok(!seen.some(u => u.includes('steal'))); });
  await t('paginación con CRM_PAGE_PARAM', async () => assert.strictEqual((await rows({ CRM_PATH: '/pages', CRM_AUTH: 'none', CRM_PAGE_PARAM: 'page' })).length, 2));
  await t('consulta por POST con cuerpo JSON', async () => assert.strictEqual((await rows({ CRM_PATH: '/post', CRM_AUTH: 'none', CRM_METHOD: 'POST', CRM_BODY: '{"estado":"abiertas"}' })).length, 3));
  await t('CRM_BODY inválido: avisa', () => fails({ CRM_PATH: '/post', CRM_AUTH: 'none', CRM_METHOD: 'POST', CRM_BODY: '{no' }, /CRM_BODY no es un JSON/));
  await t('mapa de campos propio', async () => { const r = await rows({ CRM_PATH: '/open', CRM_AUTH: 'none', CRM_FIELD_MAP: '{"cli":"account.name","nom":"name","personas":"people"}' }); assert.strictEqual(r[0].cli, 'Cliente A'); assert.strictEqual(r[0].personas, 2); });
  await t('CRM_FIELD_MAP inválido: avisa', () => fails({ CRM_PATH: '/open', CRM_AUTH: 'none', CRM_FIELD_MAP: '{x' }, /CRM_FIELD_MAP no es un JSON/));
  await t('respuesta que no es JSON', () => fails({ CRM_PATH: '/html', CRM_AUTH: 'none' }, /JSON válido/));
  await t('ruta inexistente (404)', () => fails({ CRM_PATH: '/nada', CRM_AUTH: 'none' }, /404.*CRM_PATH/));

  console.log('Protecciones');
  await t('no sigue redirecciones', () => fails({ CRM_PATH: '/redir', CRM_AUTH: 'none' }, /No se pudo conectar/));
  await t('CRM_PATH absoluto no se acepta', () => fails({ CRM_PATH: 'http://evil.example/x', CRM_AUTH: 'none' }, /solo la ruta/));
  await t('http solo se permite en localhost', () => fails({ CRM_BASE_URL: 'http://example.com', CRM_PATH: '/x', CRM_AUTH: 'none' }, /https/));

  console.log('Función /api/crm');
  Object.assign(process.env, { CRM_PROVIDER: 'rest', CRM_BASE_URL: base, CRM_TOKEN: 'T0K', CRM_PATH: '/bearer', CRM_ACCESS_KEY: 'k' });
  const call = (fn, query, headers) => new Promise(res => { const o = { setHeader() {}, status(c) { o.c = c; return o; }, json: j => res(Object.assign({ _c: o.c }, j)) }; fn({ query, headers: headers || {} }, o); });
  await t('sin clave de acceso no entrega datos', async () => { const j = await call(crmFn, { action: 'opps' }, {}); assert.ok(j.locked && !j.opps); });
  await t('con clave: ping cuenta registros', async () => assert.strictEqual((await call(crmFn, { action: 'ping' }, { 'x-access-key': 'k' })).count, 3));
  await t('con clave: opps entrega los datos limpios', async () => { const j = await call(crmFn, { action: 'opps' }, { 'x-access-key': 'k' }); assert.strictEqual(j.opps.length, 3); assert.strictEqual(j.opps[0].cli, 'Cliente A'); });
  await t('fields: dice qué campos trae y cuáles reconoce, sin valores', async () => { const j = await call(crmFn, { action: 'fields' }, { 'x-access-key': 'k' }); assert.ok(j.keys.includes('account.name') && j.found.cli && j.found.monto && !j.found.perfil); assert.ok(!JSON.stringify(j).includes('780000')); });
  await t('sin configurar responde configured:false', async () => { const keep = process.env.CRM_PROVIDER; delete process.env.CRM_PROVIDER; const j = await call(crmFn, {}, {}); process.env.CRM_PROVIDER = keep; assert.strictEqual(j.configured, false); });

  console.log('CRM de muestra (datos de ejemplo, sin llaves)');
  const FK = ['cli', 'nom', 'etapa', 'monto', 'prob', 'cierre', 'inicio', 'personas', 'meses', 'perfil'], N = demoMod.ITEMS.length;
  await t('la lista de ejemplo trae todas sus oportunidades (más de 20) con los 10 campos, sin mapa', async () => { const r = await crmMod.FETCHERS.demo(); assert.ok(N > 20); assert.strictEqual(r.length, N); r.forEach(x => FK.forEach(k => assert.ok(x[k] != null && x[k] !== '', 'falta ' + k + ' en ' + x.nom))); assert.strictEqual(typeof r[0].monto, 'number'); });
  await t('el conector lee todas las páginas con meta.next (paginación)', async () => { const e = demoMod.env(crmMod.readEnv); let n = 0; const f = e.fetch; e.fetch = (...a) => { n++; return f(...a); }; const r = await crmMod.FETCHERS.rest(e); assert.strictEqual(n, Math.ceil(N / 10)); assert.strictEqual(r.length, N); });
  await t('la ruta /api/demo-crm: página, siguiente y marca de ejemplo', async () => { const a = await call(demoFn, { page: '1', per_page: '5' }); assert.strictEqual(a.data.items.length, 5); assert.ok(a.meta.example && /page=2/.test(a.meta.next) && a.meta.total === N); const last = Math.ceil(N / 5), z = await call(demoFn, { page: String(last), per_page: '5' }); assert.strictEqual(z.data.items.length, N - 5 * (last - 1)); assert.strictEqual(z.meta.next, null); });
  await t('per_page se limita y una página fuera de rango se corrige', async () => { assert.strictEqual((await call(demoFn, { per_page: '9999' })).data.items.length, N); assert.strictEqual((await call(demoFn, { page: '99', per_page: '5' })).meta.page, Math.ceil(N / 5)); assert.strictEqual((await call(demoFn, { page: 'x', per_page: '-3' })).meta.page, 1); });
  await t('es de solo lectura: POST responde 405', async () => { const j = await new Promise(res => { const o = { setHeader() {}, status(c) { o.c = c; return o; }, json: x => res(Object.assign({ _c: o.c }, x)) }; demoFn({ method: 'POST', query: {} }, o); }); assert.strictEqual(j._c, 405); });
  await t('por HTTP real: el conector (rest) lee la ruta con todas sus páginas', async () => { const before = seen.filter(u => u.startsWith('/api/demo-crm')).length; const r = await rows({ CRM_PATH: '/api/demo-crm?per_page=10', CRM_AUTH: 'none', CRM_TOKEN: '', CRM_ARRAY_PATH: 'data.items', CRM_NEXT_PATH: 'meta.next' }); assert.strictEqual(r.length, N); assert.strictEqual(seen.filter(u => u.startsWith('/api/demo-crm')).length - before, Math.ceil(N / 10)); assert.strictEqual(r[0].cli, 'Allegion'); });
  await t('/api/crm?demo=1 responde sin clave y sin variables (ignora el CRM configurado)', async () => { const n = seen.length; const j = await call(crmFn, { action: 'opps', demo: '1' }, {}); assert.ok(j.ok && j.demo && j.provider === 'demo' && j.count === N && j.opps.length === N); assert.strictEqual(seen.length, n, 'no debe consultar el CRM real'); });
  await t('demo=1 no toca el CRM real ni deja ver sus llaves', async () => { const keep = ['CRM_PROVIDER', 'CRM_TOKEN'].map(k => [k, process.env[k]]); process.env.CRM_PROVIDER = 'hubspot'; process.env.CRM_TOKEN = 'SECRETO123'; const calls = []; const rf = global.fetch; global.fetch = async (u, o) => { calls.push(String(u)); return rf(u, o); }; const j = await call(crmFn, { action: 'opps', demo: '1' }, {}); global.fetch = rf; keep.forEach(([k, v]) => { process.env[k] = v; }); assert.strictEqual(j.count, N); assert.ok(!calls.some(u => /hubapi/.test(u)), 'consultó HubSpot'); assert.ok(!JSON.stringify(j).includes('SECRETO123')); });
  await t('demo=1 también sirve ping y fields (10 campos reconocidos)', async () => { assert.strictEqual((await call(crmFn, { action: 'ping', demo: '1' }, {})).count, N); const f = await call(crmFn, { action: 'fields', demo: '1' }, {}); assert.ok(f.ok && f.demo && f.keys.includes('account.name') && FK.every(k => f.found[k])); });
  await t('sin demo=1 sigue pidiendo la clave', async () => { const j = await call(crmFn, { action: 'opps' }, {}); assert.ok(j.locked && !j.opps); });
  await t('CRM_PROVIDER=demo en el servidor sí exige CRM_ACCESS_KEY', async () => { const keep = process.env.CRM_PROVIDER; process.env.CRM_PROVIDER = 'demo'; const a = await call(crmFn, { action: 'opps' }, {}); const b = await call(crmFn, { action: 'opps' }, { 'x-access-key': 'k' }); process.env.CRM_PROVIDER = keep; assert.ok(a.locked && !a.opps); assert.strictEqual(b.count, N); });
  await t('los datos de ejemplo traen cambios frente a los del tablero (hay qué mostrar al sincronizar)', async () => { const e = (await crmMod.FETCHERS.demo()); assert.ok(e.some(x => x.etapa === 'closed_won' && x.cli === 'Allegion') && e.some(x => x.nom === 'Implementación de BI')); });

  console.log('Función /api/alertas (Resend simulado)');
  Object.assign(process.env, { ALERT_ACCESS_KEY: 'ak', CRON_SECRET: 'cs' });
  const sent = []; const realFetch = global.fetch; global.fetch = async (u, o) => { if (String(u).startsWith('https://api.resend.com')) { sent.push(JSON.parse(o.body)); return { ok: true, json: async () => ({}) }; } return realFetch(u, o); };
  await t('sin clave: 401', async () => assert.strictEqual((await call(alertFn, { action: 'ping' }, {}))._c, 401));
  await t('vista previa arma el resumen', async () => { const j = await call(alertFn, { action: 'preview' }, { 'x-access-key': 'ak' }); assert.ok(j.ok && j.urgent >= 1 && /<html|<!doctype/i.test(j.html)); });
  await t('sin RESEND_API_KEY no envía', async () => assert.match((await call(alertFn, { action: 'send' }, { 'x-access-key': 'ak' })).error, /RESEND_API_KEY/));
  process.env.RESEND_API_KEY = 're_prueba';
  await t('sin destinatarios no envía', async () => assert.match((await call(alertFn, { action: 'send' }, { 'x-access-key': 'ak' })).error, /destinatarios/));
  process.env.ALERT_RECIPIENTS = JSON.stringify([{ n: 'Ana', e: 'ana@empresa.com', c: 'todo', f: 'semanal' }, { n: 'Beto', e: 'beto@empresa.com', c: 'urgente', f: 'semanal' }, { e: 'malo' }]);
  await t('el cron envía a cada persona válida', async () => { sent.length = 0; const j = await call(alertFn, { action: 'send' }, { authorization: 'Bearer cs' }); assert.strictEqual(j.sent, 2); assert.deepStrictEqual(sent.map(x => x.to[0]).sort(), ['ana@empresa.com', 'beto@empresa.com']); });
  await t('"solo urgente" no recibe la sección de vigilar', async () => { const b = sent.find(x => x.to[0] === 'beto@empresa.com'), a = sent.find(x => x.to[0] === 'ana@empresa.com'); assert.ok(!b.html.includes('PARA VIGILAR') && a.html.includes('PARA VIGILAR')); });
  await t('cada opción de «Qué recibe» arma su propio correo (y una opción inventada cae en «todo»)', async () => {
    const keepR = process.env.ALERT_RECIPIENTS;
    process.env.ALERT_RECIPIENTS = JSON.stringify(['gente', 'ventas', 'cifras', 'buenas', 'proyectos', 'orden', 'urg_vig', 'inventada'].map(c => ({ e: c + '@empresa.com', c })));
    sent.length = 0; const j = await call(alertFn, { action: 'send' }, { authorization: 'Bearer cs' }); process.env.ALERT_RECIPIENTS = keepR;
    assert.strictEqual(j.sent, 8);
    const by = c => sent.find(x => x.to[0] === c + '@empresa.com');
    assert.ok(/Gente/.test(by('gente').subject) && !/CIFRAS CLAVE|VENTAS \(CRM\)/.test(by('gente').html) && !/sin nadie asignado/.test(by('gente').html), 'gente');
    assert.ok(/Proyectos/.test(by('proyectos').subject) && /sin nadie asignado/.test(by('proyectos').html) && !/BUENAS NOTICIAS|VENTAS \(CRM\)/.test(by('proyectos').html), 'proyectos');
    assert.ok(/Equipos y datos/.test(by('orden').subject) && /equipo/i.test(by('orden').html) && !/sin nadie asignado/.test(by('orden').html), 'orden');
    assert.ok(/ventas/i.test(by('ventas').subject) && /VENTAS \(CRM\)/.test(by('ventas').html) && !/URGENTE|PARA VIGILAR/.test(by('ventas').html), 'ventas');
    assert.ok(/Cifras clave/.test(by('cifras').subject) && /CIFRAS CLAVE/.test(by('cifras').html) && /Utilización/.test(by('cifras').text) && !/URGENTE/.test(by('cifras').html), 'cifras');
    assert.ok(/Buenas noticias/.test(by('buenas').subject) && !/URGENTE|PARA VIGILAR|CIFRAS CLAVE/.test(by('buenas').html), 'buenas');
    assert.ok(/PARA VIGILAR/.test(by('urg_vig').html) && !/VENTAS \(CRM\)|BUENAS NOTICIAS/.test(by('urg_vig').html), 'urg_vig');
    assert.ok(/PARA VIGILAR/.test(by('inventada').html) && /VENTAS \(CRM\)/.test(by('inventada').html), 'una opción inventada recibe todo');
  });
  await t('la prueba solo llega a la primera persona', async () => { sent.length = 0; const j = await call(alertFn, { action: 'send', test: '1' }, { 'x-access-key': 'ak' }); assert.strictEqual(sent.length, 1); assert.match(sent[0].subject, /^\[Prueba\]/); assert.strictEqual(j.test, true); });
  await t('con CRM_PROVIDER=demo el correo suma la línea de ventas marcada como ejemplo', async () => { const keep = process.env.CRM_PROVIDER; process.env.CRM_PROVIDER = 'demo'; const pv = await call(alertFn, { action: 'preview' }, { 'x-access-key': 'ak' }); const pg = await call(alertFn, { action: 'ping' }, { 'x-access-key': 'ak' }); process.env.CRM_PROVIDER = keep; assert.ok(/Del CRM: se espera vender/.test(pv.html) && /DATOS DE EJEMPLO/.test(pv.html) && /DATOS DE EJEMPLO/.test(pv.text)); assert.strictEqual(pg.checks.crm, true); });
  await t('con un CRM real configurado el correo no dice «ejemplo»', async () => { const pv = await call(alertFn, { action: 'preview' }, { 'x-access-key': 'ak' }); assert.ok(/Del CRM: se espera vender/.test(pv.html) && !/DATOS DE EJEMPLO/.test(pv.html)); });
  global.fetch = realFetch;

  srv.close();
  console.log(`\n${ok} pruebas bien, ${bad} con falla.`);
  process.exit(bad ? 1 : 0);
});
