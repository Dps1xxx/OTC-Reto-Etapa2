/* Cargar archivos: Excel, CSV, JSON y PDF. Todo se lee en el navegador; nada se sube a ningún servidor. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, esc = O.esc, chip = O.chip, kpi = O.kpi, tbl = O.tbl, V_ = O.V_, pain = O.pain, nb = O.nb, S = O.S;
const nrm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const nk = s => nrm(s).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const ck = s => String(s || '').trim().toUpperCase().slice(0, 5);

/* ---------- qué tipos de tabla reconoce ---------- */
const SCH = {
  'Colaboradores': { ic: 'users', use: 'Lista de personas con puesto y departamento.', need: { id: ['id', 'id_colaborador', 'clave', 'numero_empleado', 'no_empleado'], nombre: ['nombre', 'colaborador', 'nombre_completo', 'empleado'], puesto: ['puesto', 'rol', 'cargo'], departamento: ['departamento', 'area', 'depto'] }, req: ['nombre'] },
  'Proyectos': { ic: 'diagram-project', use: 'Proyectos con su cliente y estatus.', need: { proyecto: ['proyecto', 'nombre_proyecto'], cliente: ['cliente', 'cuenta'], estatus: ['estatus', 'estado', 'status'], pm: ['pm', 'responsable', 'lider'] }, req: ['proyecto', 'cliente'] },
  'Asignaciones': { ic: 'user-check', use: 'Qué persona trabaja en qué proyecto, con rol y fechas.', need: { colaborador: ['id', 'id_colaborador', 'colaborador', 'nombre'], proyecto: ['proyecto', 'nombre_proyecto'], rol: ['rol', 'puesto'], inicio: ['fecha_inicio', 'inicio'], fin: ['fecha_fin', 'fin', 'termino'] }, req: ['colaborador', 'proyecto'] },
  'Equipos de cómputo': { ic: 'laptop', use: 'Laptops y monitores con su responsable.', need: { codigo: ['codigo', 'cod', 'codigo_activo', 'activo'], descripcion: ['descripcion', 'equipo'], marca: ['marca'], modelo: ['modelo'], responsable: ['responsable', 'asignado_a', 'usuario'] }, req: ['codigo'] },
  'Oportunidades del CRM': { ic: 'plug', use: 'Tratos de ventas con monto, etapa y probabilidad.', need: { cliente: ['cliente', 'cuenta', 'account', 'empresa', 'account_name'], oportunidad: ['oportunidad', 'nombre_oportunidad', 'deal', 'deal_name', 'opportunity'], etapa: ['etapa', 'stage', 'dealstage', 'fase'], monto: ['monto', 'importe', 'amount', 'valor', 'value'], prob: ['probabilidad', 'prob', 'probability'], cierre: ['cierre', 'fecha_cierre', 'close_date', 'closedate'] }, req: ['cliente', 'etapa', 'monto'] },
};
const FLD = { id: 'ID', nombre: 'Nombre', puesto: 'Puesto', departamento: 'Departamento', proyecto: 'Proyecto', cliente: 'Cliente', estatus: 'Estatus', pm: 'Responsable (PM)', colaborador: 'Colaborador', rol: 'Rol', inicio: 'Fecha de inicio', fin: 'Fecha de fin', codigo: 'Código', descripcion: 'Descripción', marca: 'Marca', modelo: 'Modelo', responsable: 'Responsable', oportunidad: 'Oportunidad', etapa: 'Etapa', monto: 'Monto', prob: 'Probabilidad', cierre: 'Fecha de cierre' };
const SENS_H = /(^|_)(sueldo|salario|curp|rfc|nss|seguro_social|correo|email|e_mail|mail|telefono|celular|tel|contrasena|password|clabe|cuenta_banc|direccion|domicilio)/;
const RX = { email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, curp: /\b[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d\b/g, rfc: /\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b/g, nss: /\b\d{11}\b/g, tel: /\b\d{10}\b/g, clabe: /\b\d{18}\b/g };
const SENS_V = [['correo', RX.email], ['CURP', RX.curp], ['RFC', RX.rfc], ['teléfono', /^\d{10}$/], ['CLABE', /^\d{18}$/]];

/* ---------- lectura de archivos ---------- */
function parseCSV(t) {
  t = t.replace(/^﻿/, ''); const first = t.split(/\r?\n/)[0] || '', sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : ',';
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { r.push(c); c = ''; } else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else if (ch !== '\r') c += ch; }
  if (c !== '' || r.length) { r.push(c); rows.push(r); }
  return rows;
}
const loaded = {};
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('No pude cargar la librería (¿sin internet?).')); document.head.appendChild(s); }); }
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const lib = k => loaded[k] || (loaded[k] = (k === 'xlsx' ? loadScript(CDN + 'xlsx/0.18.5/xlsx.full.min.js').then(() => window.XLSX) : loadScript(CDN + 'pdf.js/3.11.174/pdf.min.js').then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js'; return window.pdfjsLib; })).catch(e => { delete loaded[k]; throw e; }));
const decode = buf => { let t = new TextDecoder('utf-8').decode(buf); if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf); return t; };

/* ---------- análisis de una tabla ---------- */
const numRx = /^-?\$?\s?[\d,]+(\.\d+)?%?$/, dateRx = /^(\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/;
const scoreHead = r => r.filter(c => c && Object.values(SCH).some(s => Object.values(s.need).some(al => al.includes(nk(c))))).length;
function analyze(rows0) {
  const rows = rows0.map(r => r.map(c => String(c == null ? '' : c).trim()));
  let hi = 0, best = -1;
  for (let i = 0; i < Math.min(rows.length, 12); i++) { const sc = scoreHead(rows[i]) * 100 + rows[i].filter(Boolean).length; if (sc > best) { best = sc; hi = i; } }
  const head = (rows[hi] || []).map((h, i) => h || 'Columna ' + (i + 1)), w = head.length;
  const raw = rows.slice(hi + 1).map(r => head.map((_, i) => r[i] || ''));
  const body = raw.filter(r => r.some(Boolean));
  const hk = head.map(nk);
  let bk = null;
  Object.entries(SCH).forEach(([k, s]) => { const found = {}; Object.entries(s.need).forEach(([f, al]) => { const ix = hk.findIndex(h => al.includes(h)); if (ix >= 0) found[f] = ix; }); const n = Object.keys(found).length, tot = Object.keys(s.need).length; const sc = n / tot + (s.req.every(f => found[f] != null) ? .01 : 0); if (!bk || sc > bk.sc) bk = { k, found, n, tot, sc }; });
  const kind = bk && bk.n >= 2 && bk.n / bk.tot >= .4 ? bk.k : null;
  const cols = head.map((h, i) => {
    const vals = body.map(r => r[i]), filled = vals.filter(Boolean), samp = filled.slice(0, 200);
    const isNum = samp.length && samp.filter(v => numRx.test(v)).length / samp.length >= .8, isDate = samp.length && samp.filter(v => dateRx.test(v)).length / samp.length >= .8;
    const sensV = SENS_V.find(([, rx]) => samp.length && samp.filter(v => { rx.lastIndex = 0; return rx.test(v); }).length / samp.length >= .6);
    const sens = SENS_H.test(hk[i]) ? 'por el nombre de la columna' : sensV ? 'trae ' + sensV[0] : '';
    return { h, i, fill: body.length ? filled.length / body.length : 0, uniq: new Set(filled).size, type: isDate ? 'fecha' : isNum ? 'número' : 'texto', sens, empty: body.length - filled.length, allEmpty: !filled.length };
  });
  const used = cols.filter(c => !c.allEmpty), cells = body.length * used.length, empt = used.reduce((s, c) => s + c.empty, 0);
  const keyCol = bk && kind ? (bk.found.id != null ? bk.found.id : bk.found.codigo != null ? bk.found.codigo : bk.found.nombre != null ? bk.found.nombre : bk.found.proyecto != null ? bk.found.proyecto : null) : null;
  let dup = 0; if (keyCol != null) { const seen = new Set(); body.forEach(r => { const v = nrm(r[keyCol]); if (!v) return; if (seen.has(v)) dup++; seen.add(v); }); }
  const dupRows = (() => { const seen = new Set(); let n = 0; body.forEach(r => { const v = r.join('|'); if (seen.has(v)) n++; seen.add(v); }); return n; })();
  const emptyPct = cells ? empt / cells * 100 : 0;
  return { hi, head, body, cols, kind, found: kind ? bk.found : {}, fitN: kind ? bk.n : 0, fitTot: kind ? bk.tot : 0, missing: kind ? Object.keys(SCH[kind].need).filter(f => bk.found[f] == null) : [], blank: raw.length - body.length, emptyPct, dup, dupRows, keyCol, sens: cols.filter(c => c.sens), grade: !body.length ? 'bad' : emptyPct < 5 && !dup ? 'ok' : emptyPct < 20 && dup < 3 ? 'warn' : 'bad' };
}
const GR = { ok: 'Buena', warn: 'Regular', bad: 'Con problemas' };

/* ---------- análisis de un PDF ---------- */
function analyzePdf(pages) {
  const txt = pages.join('\n'), up = txt.toUpperCase();
  const uniq = (rx, src) => [...new Set((src || txt).match(rx) || [])];
  const money = uniq(/\$\s?[\d,]+(?:\.\d{2})?/g), dates = uniq(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b\d{1,2} de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) de \d{4}\b/gi);
  const sens = [['correos', uniq(RX.email)], ['CURP', uniq(RX.curp, up)], ['RFC', uniq(RX.rfc, up)], ['NSS', uniq(RX.nss)], ['teléfonos', uniq(RX.tel)], ['CLABE', uniq(RX.clabe)]].filter(x => x[1].length);
  const norm = nrm(txt);
  const cli = D.CL.filter(c => norm.includes(nrm(c.n.trim()).slice(0, 8))).map(c => c.n.trim());
  const proj = D.P.filter(p => p.pr.length > 5 && norm.includes(nrm(p.pr))).map(p => p.pr);
  const ppl = D.C.filter(c => c.n.length > 8 && norm.includes(nrm(c.n))).map(c => c.n);
  return { chars: txt.length, words: (txt.match(/\S+/g) || []).length, scanned: txt.replace(/\s/g, '').length < 40 * Math.max(pages.length, 1), money, dates, sens, cli, proj, ppl };
}

/* ---------- estado ---------- */
const FS = { files: [], sel: null, busy: '', show: false, mask: true, err: '', drag: false };
let nid = 1;
const cur = f => f.sheets && f.sheets[f.sheet];
const tc = s => String(s || '').trim().toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase());

async function addFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase(), f = { id: nid++, name: file.name, size: file.size, ext, kind: ext === 'pdf' ? 'pdf' : /^xls/.test(ext) ? 'excel' : ext === 'json' ? 'json' : 'csv' };
  FS.busy = 'Leyendo ' + file.name + '…'; O.render(true);
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error('El archivo pesa más de 25 MB.');
    const buf = await file.arrayBuffer();
    if (f.kind === 'pdf') {
      const P = await lib('pdf'), doc = await P.getDocument({ data: new Uint8Array(buf) }).promise, pages = [], N = Math.min(doc.numPages, 200);
      for (let i = 1; i <= N; i++) { const pg = await doc.getPage(i), tx = await pg.getTextContent(); pages.push(tx.items.map(x => x.str).join(' ')); }
      f.pages = pages; f.total = doc.numPages; f.an = analyzePdf(pages);
    } else if (f.kind === 'excel') {
      const X = await lib('xlsx'), wb = X.read(new Uint8Array(buf), { type: 'array', cellDates: true, dateNF: 'yyyy-mm-dd' });
      f.sheets = wb.SheetNames.map(n => { const rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' }).slice(0, 20001); return { name: n, rows, an: analyze(rows) }; });
      f.sheets = f.sheets.filter(s => s.rows.some(r => r.some(c => String(c).trim())));
      if (!f.sheets.length) throw new Error('El Excel no tiene datos.');
      f.sheet = Math.max(0, f.sheets.findIndex(s => s.an.kind));
    } else if (f.kind === 'json') {
      const j = JSON.parse(decode(buf)), arr = Array.isArray(j) ? j : (Object.values(j).find(Array.isArray) || []); if (!arr.length) throw new Error('El JSON no trae una lista de registros.');
      const hd = [...new Set(arr.flatMap(o => Object.keys(o || {})))], rows = [hd].concat(arr.map(o => hd.map(h => (o[h] != null && typeof o[h] === 'object') ? '' : o[h])));
      f.sheets = [{ name: 'JSON', rows, an: analyze(rows) }]; f.sheet = 0;
    } else {
      const rows = parseCSV(decode(buf)); if (rows.length < 2) throw new Error('El archivo no tiene filas.');
      f.sheets = [{ name: 'Datos', rows, an: analyze(rows) }]; f.sheet = 0;
    }
    FS.files.push(f); FS.sel = f.id; FS.err = '';
  } catch (e) { FS.err = file.name + ': ' + (e.message || e); }
  FS.busy = ''; O.render(true);
}
const sample = () => {
  const P = D.C.filter(c => c.act).slice(0, 9), rows = [['ID', 'Nombre', 'Puesto', 'Departamento', 'Correo', 'Teléfono']];
  P.forEach((c, i) => rows.push([c.id, tc(c.n), i === 2 ? 'Gerente de Proyectos' : tc(c.pu || ''), tc(c.dep || ''), 'persona' + (i + 1) + '@example.com', '55000000' + String(10 + i)]));
  rows.push(['X-901', 'Persona Nueva Uno', 'Consultor Técnico Oracle Ebs', 'Operaciones y Soporte', 'nuevo1@example.com', '5500000099']);
  rows.push(['X-902', 'Persona Nueva Dos', '', 'Operaciones y Soporte', '', '']);
  rows.push(rows[2].slice());
  const f = { id: nid++, name: 'ejemplo-colaboradores.csv', size: 0, ext: 'csv', kind: 'csv', sheets: [{ name: 'Datos', rows, an: analyze(rows) }], sheet: 0, demo: true };
  FS.files.push(f); FS.sel = f.id; O.render(true);
};

/* ---------- acciones sobre una tabla ---------- */
const masked = v => v ? '••••••' : '';
function csvOf(an, mask) {
  const q = v => { v = String(v == null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const seen = new Set(), rows = [];
  an.body.forEach(r => { const k = r.join('|'); if (seen.has(k)) return; seen.add(k); rows.push(r.map((v, i) => mask && an.cols[i].sens ? masked(v) : v)); });
  return [an.head].concat(rows).map(r => r.map(q).join(',')).join('\n');
}
function download(name, text) { const u = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); }
function compare(an) {
  const f = an.found, v = (r, k) => f[k] != null ? r[f[k]] : '';
  if (an.kind === 'Colaboradores') {
    const byId = new Map(D.C.map(c => [nrm(c.id), c])), byN = new Map(D.C.map(c => [nrm(c.n), c])), hit = new Set(), nuevos = [], cambios = [];
    an.body.forEach(r => { const c = byId.get(nrm(v(r, 'id'))) || byN.get(nrm(v(r, 'nombre'))); if (!c) { nuevos.push(v(r, 'nombre') || v(r, 'id')); return; } hit.add(c.id); if (f.puesto != null && v(r, 'puesto') && nrm(v(r, 'puesto')) !== nrm(c.pu)) cambios.push(tc(c.n) + ': ' + tc(c.pu || 'sin puesto') + ' → ' + v(r, 'puesto')); });
    const faltan = D.C.filter(c => c.act && !hit.has(c.id));
    return { rows: [['Ya están en el ERP', hit.size, 'ok'], ['Personas nuevas (no están en el ERP)', nuevos.length, nuevos.length ? 'warn' : 'ok'], ['Con puesto distinto al del ERP', cambios.length, cambios.length ? 'warn' : 'ok'], ['Activas del ERP que no vienen en el archivo', faltan.length, 'gray']], ex: [['Nuevas', nuevos], ['Puesto distinto', cambios]] };
  }
  if (an.kind === 'Proyectos') {
    const ps = new Set(D.P.map(p => nrm(p.pr))), cs = new Set(D.CL.map(c => ck(c.n))), nuevos = [], cn = new Set();
    an.body.forEach(r => { if (!ps.has(nrm(v(r, 'proyecto')))) nuevos.push(v(r, 'proyecto')); if (v(r, 'cliente') && !cs.has(ck(v(r, 'cliente')))) cn.add(v(r, 'cliente')); });
    return { rows: [['Proyectos que ya existen', an.body.length - nuevos.length, 'ok'], ['Proyectos nuevos', nuevos.length, nuevos.length ? 'warn' : 'ok'], ['Clientes que no están en el ERP', cn.size, cn.size ? 'warn' : 'ok']], ex: [['Proyectos nuevos', nuevos], ['Clientes nuevos', [...cn]]] };
  }
  if (an.kind === 'Equipos de cómputo') {
    const es = new Set(D.E.map(e => nrm(e.cod))), nuevos = an.body.filter(r => !es.has(nrm(v(r, 'codigo')))).map(r => v(r, 'codigo'));
    return { rows: [['Equipos que ya existen', an.body.length - nuevos.length, 'ok'], ['Equipos nuevos', nuevos.length, nuevos.length ? 'warn' : 'ok']], ex: [['Nuevos', nuevos]] };
  }
  if (an.kind === 'Asignaciones') {
    const ids = new Set(D.C.map(c => nrm(c.id))), names = new Set(D.C.map(c => nrm(c.n)));
    const noP = an.body.filter(r => !ids.has(nrm(v(r, 'colaborador'))) && !names.has(nrm(v(r, 'colaborador')))).length, sinRol = f.rol != null ? an.body.filter(r => !v(r, 'rol') || /pendiente/i.test(v(r, 'rol'))).length : 0, f90 = f.inicio != null ? an.body.filter(r => /^1990|01[\/-]01[\/-]1990/.test(v(r, 'inicio'))).length : 0, inv = f.inicio != null && f.fin != null ? an.body.filter(r => v(r, 'inicio') && v(r, 'fin') && v(r, 'fin') < v(r, 'inicio') && /^\d{4}-/.test(v(r, 'fin'))).length : 0;
    return { rows: [['Personas que no existen en el ERP', noP, noP ? 'bad' : 'ok'], ['Sin rol o con rol pendiente', sinRol, sinRol ? 'warn' : 'ok'], ['Con inicio de relleno (1990)', f90, f90 ? 'warn' : 'ok'], ['Fin anterior al inicio', inv, inv ? 'bad' : 'ok']], ex: [] };
  }
  if (an.kind === 'Oportunidades del CRM') {
    const cs = new Set(D.CL.map(c => ck(c.n))), cli = new Set(an.body.map(r => v(r, 'cliente')).filter(Boolean)), ya = [...cli].filter(c => cs.has(ck(c))), nu = [...cli].filter(c => !cs.has(ck(c)));
    return { rows: [['Tratos en el archivo', an.body.length, 'gray'], ['Clientes que ya son del ERP', ya.length, 'ok'], ['Prospectos nuevos', nu.length, nu.length ? 'warn' : 'ok']], ex: [['Prospectos nuevos', nu]] };
  }
  return null;
}

/* ---------- vistas ---------- */
const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const TI = { pdf: ['file-pdf', 'PDF', 'bad'], excel: ['file-excel', 'Excel', 'ok'], json: ['file-code', 'JSON', 'blue'], csv: ['file-csv', 'CSV', 'blue'] };
const GUIDE = [['file-excel', 'Excel de personas, proyectos o equipos', 'Detecto qué tabla es, qué columnas le faltan y la comparo con el ERP.'], ['file-csv', 'CSV exportado del CRM', 'Lo uso como pipeline: las oportunidades aparecen en Clientes y en Demanda vs banca.'], ['file-pdf', 'PDF de contratos, propuestas o CV', 'Extraigo el texto, encuentro montos, fechas y clientes, y aviso si trae datos personales.'], ['file-code', 'JSON de otra herramienta', 'Lo convierto a tabla y lo reviso igual que un Excel.']];
function tablePanel(f) {
  const sh = cur(f), an = sh.an, hit = O.crm ? null : null; const cmp = an.kind ? compare(an) : null;
  const sens = an.sens.length;
  const sheetTabs = f.sheets.length > 1 ? `<div class="fs-sheets">${f.sheets.map((s, i) => `<button data-fs-sheet="${i}" class="${i === f.sheet ? 'on' : ''}">${esc(s.name)}${s.an.kind ? ' <small>' + esc(s.an.kind) + '</small>' : ''}</button>`).join('')}</div>` : '';
  const kindBox = an.kind ? `<div class="fs-kind ok"><i class="fa-solid fa-${SCH[an.kind].ic}"></i><div><b>Parece una tabla de: ${esc(an.kind)}</b><span>${esc(SCH[an.kind].use)} Encontré ${an.fitN} de ${an.fitTot} columnas esperadas.</span></div></div>` : `<div class="fs-kind warn"><i class="fa-solid fa-circle-question"></i><div><b>No reconozco el tipo de tabla</b><span>Puedes usarla igual, pero no la puedo comparar con el ERP. Revisa que la primera fila tenga los nombres de columna (por ejemplo Nombre, Cliente, Monto).</span></div></div>`;
  const cols = an.kind ? `<div class="pchips">${Object.keys(SCH[an.kind].need).map(k => an.found[k] != null ? `<span style="border-color:var(--ok);color:var(--ok)">✓ ${FLD[k]}</span>` : `<span style="border-color:var(--warn);color:var(--warn)">falta ${FLD[k]}</span>`).join('')}</div>` : '';
  const show = FS.show;
  const prev = tbl(an.head.map((h, i) => `<th>${an.cols[i].sens ? '🔒 ' : ''}${esc(h)}</th>`).join(''), an.body.slice(0, 10).map(r => `<tr>${r.map((v, i) => `<td>${an.cols[i].sens && !show ? '<span class="muted">••••••</span>' : esc(v) || '<span class="muted">—</span>'}</td>`).join('')}</tr>`).join(''));
  const colsT = tbl('<th>Columna</th><th>Tipo</th><th class="r">Llenada</th><th class="r">Valores distintos</th><th>Nota</th>', an.cols.filter(c => !c.allEmpty).map(c => `<tr><td><b>${esc(c.h)}</b></td><td>${c.type}</td><td class="r">${Math.round(c.fill * 100)}%</td><td class="r">${c.uniq}</td><td>${c.sens ? chip('bad', 'Dato sensible: ' + c.sens) : c.fill < .8 ? chip('warn', 'Le faltan datos') : ''}</td></tr>`).join(''));
  const acts = [];
  if (an.kind === 'Oportunidades del CRM') acts.push(`<button class="btn red" data-fs-act="crm"><i class="fa-solid fa-plug"></i> Usar como pipeline del CRM</button>`);
  acts.push(`<button class="btn slate" data-fs-act="csv"><i class="fa-solid fa-broom"></i> Descargar CSV limpio${sens && FS.mask ? ' (datos sensibles ocultos)' : ''}</button>`);
  return `${sheetTabs}${kindBox}
  <div class="grid g4">${kpi('Filas con datos', an.body.length, an.blank ? an.blank + ' filas vacías se ignoran' : 'Sin filas vacías', 'plain')}${kpi('Calidad', GR[an.grade], an.emptyPct.toFixed(0) + '% de celdas vacías', an.grade)}${kpi('Repetidos', an.dup + an.dupRows - (an.dup && an.dupRows ? Math.min(an.dup, an.dupRows) : 0), an.keyCol != null ? 'Por ' + esc(an.head[an.keyCol]) : 'Filas idénticas', an.dup || an.dupRows ? 'warn' : 'ok')}${kpi('Datos sensibles', sens, sens ? an.sens.map(c => esc(c.h)).join(', ') : 'Ninguna columna', sens ? 'bad' : 'ok')}</div>
  ${cols ? `<div class="card"><h3>Columnas que esperaba</h3>${cols}</div>` : ''}
  ${cmp ? `<div class="card"><h3>Comparado con el ERP ${nb}</h3><div class="fs-cmp">${cmp.rows.map(r => `<div class="${r[2]}"><b>${r[1]}</b><span>${r[0]}</span></div>`).join('')}</div>${cmp.ex.filter(e => e[1].length).map(e => `<p class="fine" style="margin-top:10px"><b>${e[0]}:</b> ${e[1].slice(0, 6).map(esc).join(' · ')}${e[1].length > 6 ? ' … y ' + (e[1].length - 6) + ' más' : ''}</p>`).join('')}</div>` : ''}
  <div class="card"><div class="fs-ph"><h3 style="margin:0">Vista previa (10 filas)</h3>${sens ? `<label class="fs-sw"><input type="checkbox" data-fs-tog="show" ${show ? 'checked' : ''}> Mostrar datos sensibles</label><label class="fs-sw"><input type="checkbox" data-fs-tog="mask" ${FS.mask ? 'checked' : ''}> Ocultarlos en el CSV limpio</label>` : ''}</div>${prev}<div class="fs-acts">${acts.join('')}</div></div>
  <details class="card"><summary><b>Detalle de las ${an.cols.filter(c => !c.allEmpty).length} columnas</b></summary>${colsT}</details>`;
}
function pdfPanel(f) {
  const a = f.an, q = (S.fsQ || '').trim(), nq = nrm(q);
  const hits = []; if (nq.length >= 2) f.pages.forEach((p, i) => { const n = nrm(p); let at = 0, c = 0; while ((at = n.indexOf(nq, at)) >= 0 && c < 5) { hits.push([i + 1, p.slice(Math.max(0, at - 60), at + nq.length + 60), at - Math.max(0, at - 60), nq.length]); at += nq.length; c++; } });
  const hl = h => esc(h[1].slice(0, h[2])) + '<mark>' + esc(h[1].slice(h[2], h[2] + h[3])) + '</mark>' + esc(h[1].slice(h[2] + h[3]));
  const list = (t, arr) => arr.length ? `<div class="fs-fl"><b>${t} (${arr.length})</b><div class="pchips">${arr.slice(0, 12).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>` : '';
  return `${a.scanned ? `<div class="fs-kind warn"><i class="fa-solid fa-image"></i><div><b>Este PDF parece escaneado</b><span>No tiene texto que se pueda leer: es una foto de una hoja. Para usarlo hace falta pasarlo por un OCR (reconocimiento de texto).</span></div></div>` : `<div class="fs-kind ok"><i class="fa-solid fa-file-lines"></i><div><b>Leí ${f.pages.length} página${f.pages.length === 1 ? '' : 's'} y ${a.words.toLocaleString('en-US')} palabras</b><span>${f.total > f.pages.length ? 'Solo se leen las primeras 200 páginas. ' : ''}El texto se queda en tu navegador.</span></div></div>`}
  <div class="grid g4">${kpi('Páginas', f.total, a.words.toLocaleString('en-US') + ' palabras', 'plain')}${kpi('Montos', a.money.length, a.money.slice(0, 2).join(' · ') || 'Ninguno', 'plain')}${kpi('Fechas', a.dates.length, a.dates.slice(0, 2).join(' · ') || 'Ninguna', 'plain')}${kpi('Datos personales', a.sens.reduce((s, x) => s + x[1].length, 0), a.sens.length ? a.sens.map(x => x[0]).join(', ') : 'No encontré', a.sens.length ? 'bad' : 'ok')}</div>
  ${a.sens.length ? `<div class="fs-kind bad"><i class="fa-solid fa-user-shield"></i><div><b>Ojo: este PDF trae datos personales</b><span>${a.sens.map(x => x[1].length + ' ' + x[0]).join(', ')}. Antes de compartirlo o subirlo a otro sistema, quita o tacha esos datos.</span></div></div>` : ''}
  ${(a.cli.length || a.proj.length || a.ppl.length) ? `<div class="card"><h3>Lo que encontré del ERP en este PDF ${nb}</h3>${list('Clientes', a.cli)}${list('Proyectos', a.proj)}${list('Personas', a.ppl)}</div>` : ''}
  <div class="card"><h3>Buscar dentro del PDF</h3><input class="in" data-q="fs" placeholder="Escribe una palabra, un cliente o un monto" value="${esc(S.fsQ || '')}" style="max-width:420px" aria-label="Buscar en el PDF">
  ${nq.length >= 2 ? `<p class="fine" style="margin:10px 0">${hits.length ? hits.length + ' resultado' + (hits.length === 1 ? '' : 's') : 'Sin resultados'}${hits.length >= 1 ? ' (máx. 5 por página)' : ''}</p>${hits.slice(0, 20).map(h => `<div class="fs-hit"><span>pág. ${h[0]}</span><p>…${hl(h)}…</p></div>`).join('')}` : '<p class="fine" style="margin-top:8px">Escribe al menos 2 letras.</p>'}</div>
  <details class="card"><summary><b>Ver el texto de la primera página</b></summary><pre class="fs-pre">${esc((f.pages[0] || '').slice(0, 3000))}</pre></details>`;
}
V_.carga = () => {
  if (O.getV() === 'a') return `<div class="banner a">Hoy solo se pueden importar archivos con plantilla fija; si falla una columna se descubre hasta el final.</div>${pain([['¿Mi archivo trae las columnas correctas?', 'Se descubre al importar y fallar.'], ['¿Qué datos personales trae?', 'Nadie lo revisa antes de cargar.'], ['¿Y los PDF y Excel de ventas?', 'Se leen a ojo; no se cruzan con el ERP.']])}`;
  const f = FS.files.find(x => x.id === FS.sel);
  const head = `<div class="hero fs-hero"><div class="hero-t"><span class="hero-k">Cargar archivos</span><h2>Sube un Excel, un CSV, un JSON o un PDF y te digo qué trae.</h2><p>Reviso las columnas, la calidad, los datos personales y lo comparo con el ERP. Todo se lee en tu navegador: ningún archivo se sube a un servidor.</p></div></div>`;
  const drop = `<div class="fs-drop ${FS.drag ? 'on' : ''}" id="fsDrop"><i class="fa-solid fa-cloud-arrow-up"></i><div><b>Arrastra tus archivos aquí</b><span>o elígelos desde tu computadora (puedes varios a la vez · máx. 25 MB c/u)</span></div><label class="btn red"><i class="fa-solid fa-folder-open"></i> Elegir archivos<input type="file" id="fsIn" multiple accept=".xlsx,.xls,.csv,.json,.txt,.tsv,.pdf" hidden></label><button class="btn slate" data-fs-act="demo"><i class="fa-solid fa-flask"></i> Probar con un archivo de ejemplo</button></div>`;
  const msg = (FS.busy ? `<div class="crm-test"><i class="fa-solid fa-spinner fa-spin"></i> ${esc(FS.busy)}</div>` : '') + (FS.err ? `<div class="crm-test bad"><i class="fa-solid fa-circle-exclamation"></i> ${esc(FS.err)}</div>` : '');
  const guide = `<div class="grid g4 fs-guide">${GUIDE.map(g => `<div class="card"><i class="fa-solid fa-${g[0]}"></i><b>${g[1]}</b><span>${g[2]}</span></div>`).join('')}</div>
  <div class="card fs-tpl"><b>¿No sabes cómo armar tu archivo?</b><span>Descarga una plantilla y llénala:</span><button class="btn slate" data-fs-act="tpl:col">Personas</button><button class="btn slate" data-fs-act="tpl:pro">Proyectos</button><button class="btn slate" data-fs-act="tpl:opp">Oportunidades del CRM</button></div>`;
  const list = FS.files.length ? `<div class="fs-list">${FS.files.map(x => { const t = TI[x.kind], sub = x.kind === 'pdf' ? x.total + ' pág.' : x.sheets.length > 1 ? x.sheets.length + ' hojas' : cur(x).an.body.length + ' filas'; return `<div class="fs-f ${x.id === FS.sel ? 'on' : ''}" data-fs-sel="${x.id}"><i class="fa-solid fa-${t[0]} ${t[2]}"></i><div><b>${esc(x.name)}</b><span>${t[1]} · ${sub}${x.size ? ' · ' + kb(x.size) : ' · ejemplo'}</span></div><button data-fs-act="rm:${x.id}" title="Quitar" aria-label="Quitar archivo"><i class="fa-solid fa-xmark"></i></button></div>`; }).join('')}</div>` : '';
  return `${head}${drop}${msg}${list}${f ? (f.kind === 'pdf' ? pdfPanel(f) : tablePanel(f)) : guide}`;
};

/* ---------- eventos ---------- */
const TPL = { col: ['plantilla-personas.csv', 'ID,Nombre,Puesto,Departamento\nOT-001,Nombre Apellido,Consultor Técnico Oracle eBS Senior,Operaciones y Soporte\n'], pro: ['plantilla-proyectos.csv', 'Proyecto,Cliente,Estatus,PM\nSoporte AMS,Cliente Ejemplo,EN CURSO,Nombre del responsable\n'], opp: ['plantilla-oportunidades.csv', 'Cliente,Oportunidad,Etapa,Monto,Probabilidad,Cierre,Inicio,Personas,Meses,Perfil\nCliente Ejemplo,Soporte DBA Oracle,Negociación,780000,75,2026-12-10,2027-01-04,2,12,dba\n'] };
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest || !t.closest('#view')) return; let el;
  if ((el = t.closest('[data-fs-act]'))) {
    e.stopPropagation(); const [a, arg] = el.dataset.fsAct.split(':'), f = FS.files.find(x => x.id === FS.sel);
    if (a === 'demo') sample();
    else if (a === 'rm') { FS.files = FS.files.filter(x => x.id !== +arg); if (FS.sel === +arg) FS.sel = FS.files.length ? FS.files[FS.files.length - 1].id : null; O.render(true); }
    else if (a === 'tpl') download(TPL[arg][0], TPL[arg][1]);
    else if (a === 'csv' && f) { const an = cur(f).an; download(f.name.replace(/\.[^.]+$/, '') + '-limpio.csv', csvOf(an, FS.mask)); O.toast('Descargado: filas vacías y repetidas quitadas' + (an.sens.length && FS.mask ? ', datos sensibles ocultos' : '')); }
    else if (a === 'crm' && f) { try { const n = O.crm.fromRows(cur(f).an.head ? [cur(f).an.head].concat(cur(f).an.body) : cur(f).rows, f.name); O.toast('Listo: ' + n + ' oportunidades cargadas al CRM'); O.go('clientes'); } catch (err) { FS.err = err.message; O.render(true); } }
    return;
  }
  if ((el = t.closest('[data-fs-sel]'))) { FS.sel = +el.dataset.fsSel; FS.err = ''; O.render(true); return; }
  if ((el = t.closest('[data-fs-sheet]'))) { const f = FS.files.find(x => x.id === FS.sel); if (f) { f.sheet = +el.dataset.fsSheet; O.render(true); } return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fsIn') { [...t.files].forEach(f => addFile(f)); t.value = ''; }
  if (t.dataset && t.dataset.fsTog) { FS[t.dataset.fsTog] = t.checked; O.render(true); }
});
['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { const d = e.target.closest && e.target.closest('#fsDrop'); if (d) { e.preventDefault(); if (!FS.drag) { FS.drag = true; d.classList.add('on'); } } }));
document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#fsDrop'); if (d && !d.contains(e.relatedTarget)) { FS.drag = false; d.classList.remove('on'); } });
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#fsDrop'); if (!d) return; e.preventDefault(); FS.drag = false; [...e.dataTransfer.files].forEach(f => addFile(f)); });
document.addEventListener('dragover', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
O.files = { FS, analyze };
})();
