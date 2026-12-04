/* Servidor local para probar TODO en tu computadora, igual que en Vercel: la página y las funciones /api/crm, /api/demo-crm y /api/alertas.
   No necesita instalar nada (solo Node 18 o más nuevo) y no sale a internet.

     node pruebas/servidor-local.js            → http://localhost:8780
     node pruebas/servidor-local.js 3000       → http://localhost:3000

   Para probar con variables, ponlas antes del comando, por ejemplo:
     CRM_PROVIDER=demo CRM_ACCESS_KEY=prueba123 node pruebas/servidor-local.js
   (Solo atiende a tu computadora: escucha en 127.0.0.1.) */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = parseInt(process.argv[2], 10) || 8780;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

function shim(res) {   // lo mínimo de la interfaz de Vercel que usan las funciones
  res.status = c => { res.statusCode = c; return res; };
  res.json = j => { if (!res.getHeader('content-type')) res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(j)); return res; };
  return res;
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost'), p = decodeURIComponent(u.pathname);
  const m = /^\/api\/([a-z0-9-]+)\/?$/.exec(p);
  if (m && !m[1].startsWith('_') && fs.existsSync(path.join(ROOT, 'api', m[1] + '.js'))) {
    req.query = Object.fromEntries(u.searchParams);
    Promise.resolve().then(() => require(path.join(ROOT, 'api', m[1] + '.js'))(req, shim(res))).catch(e => { res.statusCode = 500; res.end('Error: ' + e.message); });
    return;
  }
  let f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT + path.sep) && f !== ROOT) { res.statusCode = 403; return res.end('No'); }
  if (/(^|[\\/])(\.git|node_modules)([\\/]|$)/.test(path.relative(ROOT, f))) { res.statusCode = 404; return res.end('No existe'); }
  fs.readFile(f, (e, b) => {
    if (e) { res.statusCode = 404; return res.end('No existe'); }
    res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); res.setHeader('cache-control', 'no-store'); res.end(b);
  });
}).listen(PORT, '127.0.0.1', () => console.log('Listo: http://localhost:' + PORT + '  (Ctrl+C para detener)'));
