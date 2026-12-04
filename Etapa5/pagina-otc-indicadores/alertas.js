/* Alertas por correo: vista previa del resumen semanal, lista de destinatarios (se anota aquí, se guarda solo en este navegador),
   envío SIN CUENTAS desde tu propio correo (borrador, archivo .eml, copiar) con recordatorio semanal en el calendario (.ics),
   y el envío automático opcional con Resend (pasos en Vercel y botones para probar /api/alertas).
   Nunca pide ni guarda llaves ni correos en el repo; todo lo del envío manual se arma aquí, en el navegador. */
(function () {
'use strict';
const O = window.OTCApp, A = window.OTCAlerts;
if (!O || !A) return;
const V_ = O.V_, esc = O.esc, chip = O.chip, ACT = O.ACT;
const CORTE = '17-nov-2026', KEY = 'otc_alert_rcp_v1', MAXR = 30;
if (!O.MODS.some(m => m.k === 'alertas')) {
  let i = O.MODS.findIndex(m => m.k === 'historial'); if (i < 0) i = O.MODS.findIndex(m => m.k === 'ind');
  O.MODS.splice(i + 1, 0, { k: 'alertas', n: 'Alertas por correo', t: 'Alertas semanales por correo', ic: 'bell', nw: 1 });
}

const LS = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const AL = { list: LS.get(KEY, []), draft: { n: '', e: '', r: '', c: 'todo', f: 'semanal' }, prevAud: 'todo', key: '', res: null, checks: null, srv: '', confirm: false, gen: '', msg: '', busy: false, auto: false, sendMsg: '' };
if (!Array.isArray(AL.list)) AL.list = [];
AL.list = AL.list.filter(x => x && EMAIL.test(String(x.e || ''))).slice(0, MAXR);

const base = () => /^https?:/.test(location.origin) ? location.origin : '';
function crmOpts() {
  const C = O.crm && O.crm.CRM; if (!C || !C.opps.length) return null;
  const s = O.crm.stats();
  return { n: C.opps.length, pond: s.pond, need: s.need, nOpen: s.nOpen, libres: ACT.filter(c => c.s === 'BC').length, mode: C.mode };
}
const build = () => A.build(O.D, O.D2, { fecha: CORTE, crm: crmOpts() });
const save = () => LS.set(KEY, AL.list);
const sech = (ic, t, s) => `<div class="sech"><b><em class="fa-solid fa-${ic}"></em></b><div><h3 style="margin:0">${t}</h3><div class="fine">${s}</div></div><i></i></div>`;
const recJson = () => JSON.stringify(AL.list.map(x => ({ n: x.n, e: x.e, r: x.r, c: x.c, f: x.f })));
const CHK = [['resend', 'RESEND_API_KEY', 'la llave de Resend'], ['from', 'ALERT_EMAIL_FROM', 'el remitente (sin él se usa el de pruebas de Resend)'], ['recipients', 'ALERT_RECIPIENTS', 'la lista de destinatarios'], ['cron', 'CRON_SECRET', 'el secreto del envío semanal'], ['key', 'ALERT_ACCESS_KEY', 'la clave de los botones de esta página'], ['crm', 'CRM_PROVIDER y CRM_TOKEN', 'el CRM (opcional)']];

/* ---------- envío sin cuentas: borrador, .eml, copiar y recordatorio semanal ---------- */
/* Una vista del correo por cada opción de "Qué recibe" que alguien de la lista haya elegido */
function groups() {
  const a = build(), g = [], by = k => AL.list.filter(x => (A.AUD[x.c] ? x.c : 'todo') === k);
  Object.keys(A.AUD).forEach(k => { const L = by(k); if (L.length || (k === 'todo' && !AL.list.length)) g.push({ label: AL.list.length ? 'Quienes reciben: ' + A.AUD[k].corto.toLowerCase() : 'Sin destinatarios anotados (escribes el correo al abrir el borrador)', to: L.map(x => x.e), a: A.forAudience(a, k) }); });
  return g;
}
const subjectOf = a => A.subject(a);
const dashUrl = () => (base() ? base() + '/#/alertas' : '');
/* Cuerpo corto para mailto: los programas de correo cortan direcciones muy largas, así que se baja el detalle hasta que quepa. */
function mailBody(a, to) {
  return fitText(a, t => ('mailto:' + to.join(',') + '?subject=' + encodeURIComponent(subjectOf(a)) + '&body=' + encodeURIComponent(t)).length <= 1900);
}
/* Baja el detalle del texto hasta que `ok` lo acepte (direcciones largas se cortan en los programas de correo y en WhatsApp). */
function fitText(a, ok) {
  let t = A.text(a, base()); if (ok(t)) return t;
  const head = 'Resumen semanal de OT Consulting · datos al ' + CORTE + '\n\n' + a.resumen + '\n' + a.head, tail = '\n\nEl resumen completo está en el tablero' + (base() ? ': ' + base() : '.') + '\nSolo lectura: no cambia nada en el ERP ni en el CRM.';
  for (let n = a.urgent.length; n >= 0; n--) { t = head + (n ? '\n\nURGENTE\n' + a.urgent.slice(0, n).map(x => '- ' + x.t).join('\n') + (n < a.urgent.length ? '\n- (y ' + (a.urgent.length - n) + ' más en el tablero)' : '') : '') + tail; if (ok(t)) return t; }
  return head.slice(0, 600) + tail;
}
/* WhatsApp: enlace oficial de "click to chat". Abre WhatsApp (celular, escritorio o web) con el mensaje ya escrito; tú escoges el chat o grupo y das enviar. */
const WA = 'https://wa.me/?text=';
const waText = a => fitText(a, t => (WA + encodeURIComponent(t)).length <= 3000);
const waUrl = g => WA + encodeURIComponent(waText(g.a));
function mailtoUrl(g) { const bcc = g.to.length > 1; return 'mailto:' + (bcc ? '' : g.to.join(',')) + '?' + (bcc ? 'bcc=' + g.to.map(encodeURIComponent).join(',') + '&' : '') + 'subject=' + encodeURIComponent(subjectOf(g.a)) + '&body=' + encodeURIComponent(mailBody(g.a, g.to)); }
const b64 = s => { const by = new TextEncoder().encode(s); let bin = ''; by.forEach(x => { bin += String.fromCharCode(x); }); return btoa(bin); };
const wrap76 = s => s.replace(/(.{76})/g, '$1\r\n');
function encWords(s) {   // asunto con acentos: palabras codificadas (RFC 2047), cada una corta
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const out = []; let cur = '', n = 0;
  for (const ch of s) { const l = new TextEncoder().encode(ch).length; if (n + l > 42) { out.push(cur); cur = ''; n = 0; } cur += ch; n += l; }
  if (cur) out.push(cur);
  return out.map(w => '=?UTF-8?B?' + b64(w) + '?=').join('\r\n ');
}
function emlText(g) {
  const bd = 'otc-' + Math.random().toString(36).slice(2, 12), bcc = g.to.length > 1;
  return ['X-Unsent: 1'].concat(g.to.length ? [(bcc ? 'Bcc: ' : 'To: ') + g.to.join(', ')] : [], ['Subject: ' + encWords(subjectOf(g.a)), 'MIME-Version: 1.0', 'Content-Type: multipart/alternative; boundary="' + bd + '"', '',
    '--' + bd, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(A.text(g.a, base()))), '',
    '--' + bd, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(A.html(g.a, base()))), '', '--' + bd + '--', '']).join('\r\n');
}
function nextMonday() { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + ((1 - d.getDay() + 7) % 7 || 7)); return d; }
const ymd = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = l => { const out = []; let s = l; while (new TextEncoder().encode(s).length > 73) { let k = 70; while (new TextEncoder().encode(s.slice(0, k)).length > 73) k--; out.push(s.slice(0, k)); s = ' ' + s.slice(k); } out.push(s); return out.join('\r\n'); };
const remTitle = 'Mandar el resumen semanal de OT Consulting';
const remNote = () => 'Abre el tablero en Alertas por correo y toca «Abrir en mi correo». El correo sale ya escrito; solo revisa y envía.' + (dashUrl() ? ' ' + dashUrl() : '');
function icsText() {
  const d = nextMonday(), day = ymd(d), now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OT Consulting//Alertas semanales//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:America/Mexico_City', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:-0600', 'TZOFFSETTO:-0600', 'TZNAME:CST', 'END:STANDARD', 'END:VTIMEZONE',
    'BEGIN:VEVENT', 'UID:otc-resumen-semanal-' + day + '@otc-indicadores', 'DTSTAMP:' + now, 'DTSTART;TZID=America/Mexico_City:' + day + 'T080000', 'DTEND;TZID=America/Mexico_City:' + day + 'T081500', 'RRULE:FREQ=WEEKLY;BYDAY=MO',
    'SUMMARY:' + icsEsc(remTitle), 'DESCRIPTION:' + icsEsc(remNote())].concat(dashUrl() ? ['URL:' + dashUrl()] : [], ['BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(remTitle), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']).map(fold).join('\r\n') + '\r\n';
}
function gcalUrl() { const d = nextMonday(), day = ymd(d); return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(remTitle) + '&details=' + encodeURIComponent(remNote()) + '&dates=' + day + 'T080000/' + day + 'T081500&ctz=America%2FMexico_City&recur=' + encodeURIComponent('RRULE:FREQ=WEEKLY;BYDAY=MO'); }
function download(name, mime, text) { const u = URL.createObjectURL(new Blob([text], { type: mime })), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }

function sendCard() {
  const G = groups(), many = G.length > 1;
  const row = (g, i) => `<div class="al-grp"><div class="al-gl"><b>${esc(g.label)}</b>${g.to.length ? ` <span class="fine">· ${g.to.length} ${g.to.length === 1 ? 'persona' : 'personas'}</span>` : ''}</div>
    <div class="al-acts"><button class="btn red" data-al-act="mail" data-g="${i}"><i class="fa-solid fa-envelope-open-text"></i> Abrir en mi correo</button><button class="btn slate" data-al-act="eml" data-g="${i}"><i class="fa-solid fa-file-arrow-down"></i> Descargar el correo (.eml)</button><button class="btn green" data-al-act="wa" data-g="${i}"><i class="fa-brands fa-whatsapp"></i> Abrir en WhatsApp</button></div></div>`;
  return `<div class="card al-send"><h3>Mándalo tú, sin cuentas ni llaves <span class="chip c-ok" style="margin-left:6px">Funciona hoy</span></h3>
    <p class="fine" style="margin:4px 0 6px">El correo se arma aquí con los datos del tablero y sale desde <b>tu propio correo</b>. No hace falta crear ninguna cuenta ni configurar nada en Vercel. La lista de destinatarios no sale de este navegador.</p>
    ${G.map(row).join('')}
    <div class="al-acts" style="margin-top:12px"><button class="btn dark" data-al-act="copyrich"><i class="fa-regular fa-copy"></i> Copiar para pegar en un correo</button><button class="btn dark" data-al-act="copytxt"><i class="fa-regular fa-clipboard"></i> Copiar como texto (WhatsApp)</button></div>
    ${AL.sendMsg ? `<div class="crm-test ${AL.sendMsg[0] === '!' ? 'bad' : 'ok'}"><i class="fa-solid fa-${AL.sendMsg[0] === '!' ? 'circle-exclamation' : 'circle-check'}"></i> ${esc(AL.sendMsg.replace(/^!/, ''))}</div>` : ''}
    <p class="fine" style="margin-top:10px">${many ? 'Cuando hay varias personas, van en copia oculta para que no vean los correos de las demás. ' : AL.list.length > 1 ? '' : ''}<b>Abrir en mi correo</b> usa tu programa de correo predeterminado; si no se abre, usa el <b>.eml</b> (se abre como borrador en Outlook, Apple Mail o Thunderbird) o <b>Copiar</b> y pégalo donde quieras. <b>Abrir en WhatsApp</b> abre WhatsApp (celular, escritorio o web) con el mensaje ya escrito: tú escoges el chat o el grupo y tocas enviar.</p>
    <h3 style="margin-top:16px">Recordatorio cada lunes a las 8:00</h3>
    <p class="fine" style="margin:4px 0 8px">Sin servidor no hay forma de que el correo salga solo, así que el calendario te avisa cada lunes (hora de Ciudad de México) y mandas el resumen con un toque.</p>
    <div class="al-acts"><button class="btn blue" data-al-act="ics"><i class="fa-regular fa-calendar-plus"></i> Descargar recordatorio (.ics)</button><a class="btn slate" href="${esc(gcalUrl())}" target="_blank" rel="noopener" style="text-decoration:none"><i class="fa-brands fa-google"></i> Agregar a Google Calendar</a></div>
    <p class="fine" style="margin-top:8px">El .ics funciona con Calendario de Apple, Outlook y Google Calendar. Se repite cada lunes; para quitarlo, bórralo de tu calendario.</p></div>`;
}

function recTable() {
  if (!AL.list.length) return `<div class="al-empty"><i class="fa-solid fa-envelope-open-text"></i><div><b>Aún no hay nadie en la lista</b><p>Anota abajo a quién le debe llegar el resumen. Los correos se quedan solo en este navegador: no se suben al repositorio ni a ningún servidor.</p></div></div>`;
  return O.tbl('<th>Nombre</th><th>Correo</th><th>Rol</th><th>Recibe</th><th>Cuándo</th><th></th>', AL.list.map((x, i) => `<tr><td><b>${esc(x.n || '—')}</b></td><td>${esc(x.e)}</td><td class="fine">${esc(x.r || '—')}</td><td>${chip((A.AUD[x.c] || A.AUD.todo).tono, (A.AUD[x.c] || A.AUD.todo).corto)}</td><td>${chip('gray', x.f === 'mensual' ? 'Primer lunes del mes' : 'Cada lunes')}</td><td class="r"><button class="btn slate" data-al-act="del" data-i="${i}" aria-label="Quitar a ${esc(x.n || x.e)}"><i class="fa-solid fa-trash"></i></button></td></tr>`).join(''));
}
function form() {
  const d = AL.draft, f = (k, l, ph, t) => `<label>${l}<input class="in" data-al="${k}" type="${t || 'text'}" placeholder="${ph}" value="${esc(d[k])}" autocomplete="off" maxlength="${k === 'e' ? 120 : 60}"></label>`;
  return `<div class="card al-form"><h3>Agregar a alguien</h3><div class="al-grid">${f('n', 'Nombre', 'Ana López')}${f('e', 'Correo', 'ana@empresa.com', 'email')}${f('r', 'Rol o área (opcional)', 'Dirección de operaciones')}
    <label>Qué recibe<select class="sel" data-al="c">${Object.keys(A.AUD).map(k => `<option value="${k}"${d.c === k ? ' selected' : ''}>${esc(A.AUD[k].n)}</option>`).join('')}</select></label>
    <label>Cuándo<select class="sel" data-al="f"><option value="semanal"${d.f === 'semanal' ? ' selected' : ''}>Cada lunes</option><option value="mensual"${d.f === 'mensual' ? ' selected' : ''}>Solo el primer lunes de cada mes</option></select></label>
    <div class="al-add"><button class="btn red" data-al-act="add"><i class="fa-solid fa-user-plus"></i> Agregar a la lista</button></div></div>
    ${AL.msg ? `<div class="crm-test ${AL.msg[0] === '!' ? 'bad' : 'ok'}"><i class="fa-solid fa-${AL.msg[0] === '!' ? 'circle-exclamation' : 'circle-check'}"></i> ${esc(AL.msg.replace(/^!/, ''))}</div>` : ''}</div>`;
}
function steps() {
  const S = [
    ['1', 'Crea tu cuenta en Resend', 'Entra a resend.com (gratis para este volumen) y genera una <b>API key</b>; empieza con <code>re_</code>. No la pegues aquí ni me la mandes: va directo a Vercel.'],
    ['2', 'Elige quién manda el correo', 'Lo ideal es verificar un dominio propio en Resend y usar algo como <code>OT Consulting &lt;alertas@tudominio.com&gt;</code>. Para probar sirve el remitente de pruebas de Resend, pero ese <b>solo entrega al correo con el que abriste la cuenta</b>.'],
    ['3', 'Agrega las variables en Vercel', 'Proyecto → Settings → Environment Variables. Son cinco, y los valores van solo ahí:'],
    ['4', 'Vuelve a desplegar', 'Deployments → los tres puntos del último → Redeploy. Las variables nuevas solo se leen al desplegar.'],
    ['5', 'Pruébalo desde esta página', 'Abajo escribe tu <code>ALERT_ACCESS_KEY</code>, toca “Revisar configuración” y luego “Mandarme una prueba”. Si llega, cada lunes a las 8:00 (hora de Ciudad de México) sale solo.'],
  ];
  const V = [['RESEND_API_KEY', 'la llave del paso 1'], ['ALERT_EMAIL_FROM', 'el remitente del paso 2'], ['ALERT_RECIPIENTS', 'pega el valor que genera la lista de arriba'], ['CRON_SECRET', 'una cadena larga al azar; Vercel la manda sola al hacer el envío semanal'], ['ALERT_ACCESS_KEY', 'otra cadena al azar; es la clave de los botones de abajo']];
  return `<div class="al-steps">${S.map((s, i) => `<div class="al-st"><span class="al-n">${s[0]}</span><div><b>${s[1]}</b><p>${s[2]}</p>${i === 2 ? `<ul class="al-vars">${V.map(v => `<li><code>${v[0]}</code><span>${v[1]}</span></li>`).join('')}</ul><div class="al-gen"><button class="btn slate" data-al-act="gen"><i class="fa-solid fa-dice"></i> Generar una clave al azar</button>${AL.gen ? `<code>${esc(AL.gen)}</code><button class="btn slate" data-al-act="copygen"><i class="fa-regular fa-copy"></i> Copiar</button>` : ''}</div><p class="fine" style="margin-top:6px">La clave se crea en tu navegador y no se guarda ni se envía a ningún lado. Genera una para <code>CRON_SECRET</code> y otra distinta para <code>ALERT_ACCESS_KEY</code>.</p>` : ''}</div></div>`).join('')}</div>`;
}
function tester() {
  const r = AL.res, ck = AL.checks;
  return `<div class="card"><h3>Probar la función</h3><p class="fine" style="margin-bottom:10px">Estos botones hablan con <code>/api/alertas</code>, que solo existe publicado en Vercel. La clave solo vive en la memoria de esta pestaña.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="in" type="password" id="alKey" placeholder="Clave de acceso (ALERT_ACCESS_KEY)" value="${esc(AL.key)}" autocomplete="off" style="min-width:240px">
      <button class="btn blue" data-al-act="ping"${AL.busy ? ' disabled' : ''}><i class="fa-solid fa-stethoscope"></i> Revisar configuración</button>
      <button class="btn slate" data-al-act="preview"${AL.busy ? ' disabled' : ''}><i class="fa-solid fa-eye"></i> Vista previa del servidor</button>
      <button class="btn green" data-al-act="test"${AL.busy ? ' disabled' : ''}><i class="fa-solid fa-paper-plane"></i> Mandarme una prueba</button>
      <button class="btn ${AL.confirm ? 'red' : 'dark'}" data-al-act="send"${AL.busy ? ' disabled' : ''}><i class="fa-solid fa-bullhorn"></i> ${AL.confirm ? '¿Seguro? Toca otra vez para enviar' : 'Enviar a todos ahora'}</button></div>
    <p class="fine" style="margin-top:8px">La prueba llega solo a la <b>primera persona</b> de la lista, con “[Prueba]” en el asunto. “Enviar a todos” manda el resumen real a toda la lista ahora mismo, sin esperar al lunes.</p>
    ${r ? `<div class="crm-test ${r.ok ? 'ok' : 'bad'}"><i class="fa-solid fa-${r.ok ? 'circle-check' : 'circle-exclamation'}"></i> ${esc(r.msg)}</div>` : ''}
    ${ck ? `<ul class="al-ck">${CHK.map(c => { const v = ck[c[0]], ok = c[0] === 'recipients' ? v > 0 : !!v, opt = c[0] === 'crm' || c[0] === 'from'; return `<li class="${ok ? 'ok' : opt ? 'opt' : 'bad'}"><i class="fa-solid fa-${ok ? 'circle-check' : opt ? 'circle-minus' : 'circle-xmark'}"></i><span><code>${c[1]}</code> ${c[0] === 'recipients' ? `· ${v} ${v === 1 ? 'destinatario' : 'destinatarios'}` : ''}<em>${ok ? 'listo' : opt ? 'opcional, no está' : 'falta'} · ${c[2]}</em></span></li>`; }).join('')}</ul>` : ''}</div>`;
}

V_.alertas = () => {
  if (O.getV() === 'a') return `<div class="empty-state"><i class="fa-solid fa-ban"></i><div><b>No existe hoy en el ERP</b><div class="fine">avisar solo cuando algo se pone urgente</div></div></div>${O.pain([['¿Qué se puso urgente esta semana?', 'Nadie lo sabe hasta que alguien revisa pantalla por pantalla.'], ['¿Quién se entera?', 'Depende de que alguien se acuerde de avisar.'], ['¿Qué mejoró desde el mes pasado?', 'No hay con qué comparar.']])}`;
  const a = build(), n = AL.list.length, hasSrv = !!AL.srv, pa = A.AUD[AL.prevAud] ? AL.prevAud : 'todo', av = A.forAudience(a, pa);
  const html = hasSrv ? AL.srv : A.html(av, base());
  return `<div class="mh"><i class="fa-solid fa-bell"></i><div><b>Un resumen cada lunes en tu correo, sin crear cuentas</b><p>El resumen es un correo corto: lo urgente, lo que hay que vigilar y, si el CRM está conectado, lo que se está vendiendo. Se manda desde tu propio correo con un toque, y un recordatorio en tu calendario te avisa cada lunes. Es solo lectura: no cambia nada en el ERP ni en el CRM.</p></div></div>
  <div class="grid g4">${O.kpi('Urgentes esta semana', a.urgent.length, 'Piden acción ya', a.urgent.length ? 'bad' : 'ok')}${O.kpi('Para vigilar', a.watch.length, 'Todavía no explotan', a.watch.length ? 'warn' : 'ok')}${O.kpi('Lo reciben', n + (n === 1 ? ' persona' : ' personas'), n ? 'Según la lista de abajo' : 'Aún sin lista', n ? 'plain' : 'warn')}${O.kpi('Cómo sale', 'Desde tu correo', 'Sin cuentas nuevas · recordatorio los lunes 8:00', 'plain')}</div>
  ${sech('envelope-open-text', 'Así se vería el correo de esta semana', `${hasSrv ? 'Armado por el servidor.' : 'Armado aquí con los datos del corte del ' + CORTE + '.'} ${(O.crm && O.crm.CRM.mode === 'demo') ? 'Las ventas del CRM son datos de ejemplo.' : ''}`)}
  <div class="card al-prev"><div class="al-top"><b>${esc(av.head)}</b><label class="fine al-pa">Verlo como lo recibe quien elige: <select class="sel" data-al="pa" aria-label="Ver el correo según lo que recibe cada persona">${Object.keys(A.AUD).map(k => `<option value="${k}"${pa === k ? ' selected' : ''}>${esc(A.AUD[k].corto)}</option>`).join('')}</select></label>${hasSrv ? `<button class="btn slate" data-al-act="local"><i class="fa-solid fa-rotate-left"></i> Volver a la vista de aquí</button>` : ''}</div><iframe class="al-frame" title="Vista previa del correo semanal" sandbox="" srcdoc="${esc(html)}"></iframe>
    <p class="fine" style="margin-top:8px">Los datos son los del respaldo del ${CORTE}: mientras el ERP no esté conectado, el correo repetirá las mismas cifras cada lunes. Al conectar el ERP y el CRM, se actualiza solo.</p></div>
  ${sech('paper-plane', 'Mandar el resumen', 'Sin cuentas: sale desde tu correo, con un recordatorio semanal en tu calendario.')}
  ${sendCard()}
  ${sech('address-book', '¿Quién lo recibe?', 'Anota aquí a las personas. Cada una elige qué recibe (todo, solo lo urgente, solo ventas, solo gente, solo proyectos, cifras clave…); con ellas se llena el borrador.')}
  <div class="card">${recTable()}</div>
  ${form()}
  ${sech('robot', 'Opcional: que salga solo', 'Si algún día quieren que el correo salga sin que nadie lo mande, se puede con una cuenta gratis de Resend.')}
  <details class="card al-auto" data-al-auto${AL.auto || AL.checks || AL.res || AL.srv || AL.gen ? ' open' : ''}><summary><b>Ver los pasos del envío automático (no es necesario para usar las alertas)</b></summary>
    <p class="fine" style="margin:8px 0">Aquí sí hace falta una cuenta de Resend y variables en Vercel. Sin ellas, todo lo de arriba funciona igual.</p>
    ${n ? `<div class="al-json"><div><b>Valor para Vercel</b><span class="fine"> · variable <code>ALERT_RECIPIENTS</code></span></div><textarea class="in" readonly rows="3" aria-label="Valor de ALERT_RECIPIENTS">${esc(recJson())}</textarea><button class="btn dark" data-al-act="copy"><i class="fa-regular fa-copy"></i> Copiar el valor</button></div>` : ''}
    ${steps()}
    <h3 style="margin-top:14px">Probar que funciona</h3>${tester()}</details>
  <div class="card cn-l"><h3><i class="fa-solid fa-triangle-exclamation"></i> Qué hay que tener presente</h3><ul><li>Los correos se anotan en este navegador. Si abres el sitio en otro equipo o borras los datos del navegador, la lista se pierde y hay que volver a anotarla.</li><li>El envío desde tu correo es manual: el calendario te recuerda y tú das el último clic. Solo el envío automático opcional manda solo.</li><li>Un correo es un dato personal: no lo pongas en el repositorio ni en archivos del sitio.</li><li>Los datos siguen siendo los del respaldo del ${CORTE} hasta que el ERP y el CRM se conecten.</li><li>La lista y las alertas de este módulo no cambian nada en el ERP ni en el CRM.</li></ul></div>`;
};

/* ---------- acciones ---------- */
const note = (ok, msg) => { AL.res = { ok, msg }; };
async function call(action, extra) {
  const r = await fetch('/api/alertas?action=' + action + (extra || ''), { headers: AL.key ? { 'x-access-key': AL.key } : {}, cache: 'no-store' });
  const ct = r.headers.get('content-type') || ''; if (!ct.includes('json')) throw new Error('La función /api/alertas no existe en este servidor (solo funciona publicado en Vercel).');
  return r.json();
}
const rnd = () => { const b = new Uint8Array(24); (window.crypto || window.msCrypto).getRandomValues(b); return Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); };
async function copy(t, ok) {
  try { await navigator.clipboard.writeText(t); O.toast(ok); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); O.toast(ok); } catch (e2) { O.toast('No pude copiar: selecciónalo y cópialo a mano'); } ta.remove(); }
}
const say = m => { AL.sendMsg = m; O.render(true); };
async function sendAct(a, el) {
  const G = groups(), g = G[+(el && el.dataset.g) || 0] || G[0];
  if (a === 'mail') { const l = document.createElement('a'); l.href = mailtoUrl(g); document.body.appendChild(l); l.click(); l.remove(); return say('Abrí tu programa de correo con el resumen listo. Revisa y envía.' + (g.to.length ? '' : ' Escribe a quién va.')); }
  if (a === 'eml') { download('resumen-semanal-ot-consulting' + (G.length > 1 ? '-' + g.a.aud : '') + '.eml', 'message/rfc822', emlText(g)); return say('Descargué el correo (.eml). Ábrelo con doble clic: se abre como borrador listo para enviar.'); }
  if (a === 'wa') { const l = document.createElement('a'); l.href = waUrl(g); l.target = '_blank'; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove(); return say('Abrí WhatsApp con el resumen ya escrito. Escoge el chat o el grupo y toca enviar.'); }
  if (a === 'copytxt') { await copy(A.text(g.a, base()), 'Resumen copiado como texto'); return say('Resumen copiado como texto: pégalo en WhatsApp, Teams o donde quieras.'); }
  if (a === 'copyrich') {
    try { if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) throw new Error('sin soporte'); await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([A.html(g.a, base())], { type: 'text/html' }), 'text/plain': new Blob([A.text(g.a, base())], { type: 'text/plain' }) })]); return say('Resumen copiado con formato: pégalo en el cuerpo de un correo nuevo.'); }
    catch (e) { await copy(A.text(g.a, base()), 'Resumen copiado como texto'); return say('Tu navegador no copia con formato, así que lo copié como texto. Pégalo en un correo nuevo.'); }
  }
  if (a === 'ics') { download('recordatorio-resumen-semanal-ot-consulting.ics', 'text/calendar', icsText()); return say('Descargué el recordatorio (.ics). Ábrelo y se agrega a tu calendario cada lunes a las 8:00.'); }
}
async function act(a, el) {
  if (a === 'add') {
    const d = AL.draft, e = String(d.e).trim();
    if (!EMAIL.test(e)) AL.msg = '!Ese correo no parece válido. Revisa que tenga @ y un dominio.';
    else if (AL.list.some(x => x.e.toLowerCase() === e.toLowerCase())) AL.msg = '!Ese correo ya está en la lista.';
    else if (AL.list.length >= MAXR) AL.msg = '!La lista permite hasta ' + MAXR + ' personas.';
    else { AL.list.push({ n: String(d.n).trim().slice(0, 60), e: e.slice(0, 120), r: String(d.r).trim().slice(0, 60), c: A.AUD[d.c] ? d.c : 'todo', f: d.f === 'mensual' ? 'mensual' : 'semanal' }); AL.draft = { n: '', e: '', r: '', c: d.c, f: d.f }; AL.msg = save() ? 'Listo, agregado. Ya sale en el borrador del correo.' : 'Agregado, pero este navegador no permite guardarlo: se perderá al cerrar la pestaña.'; }
    O.render(true); return;
  }
  if (a === 'del') { AL.list.splice(+el.dataset.i, 1); save(); AL.msg = ''; O.render(true); return; }
  if (a === 'copy') return copy(recJson(), 'Valor copiado. Pégalo en ALERT_RECIPIENTS en Vercel');
  if (['mail', 'eml', 'wa', 'copyrich', 'copytxt', 'ics'].includes(a)) return sendAct(a, el);
  if (a === 'gen') { AL.gen = rnd(); O.render(true); return; }
  if (a === 'copygen') return copy(AL.gen, 'Clave copiada');
  if (a === 'local') { AL.srv = ''; O.render(true); return; }
  if (!['ping', 'preview', 'test', 'send'].includes(a)) return;
  if (a === 'send' && !AL.confirm) { AL.confirm = true; O.render(true); setTimeout(() => { if (AL.confirm) { AL.confirm = false; if (O.getM() === 'alertas') O.render(true); } }, 6000); return; }
  AL.confirm = false;
  if (!AL.key) { note(false, 'Escribe primero la clave de acceso (ALERT_ACCESS_KEY).'); O.render(true); return; }
  AL.busy = true; note(true, 'Consultando…'); O.render(true);
  try {
    const j = await call(a === 'test' ? 'send' : a, a === 'test' ? '&test=1' : '');
    if (!j.configured) note(false, 'El servidor aún no tiene las alertas configuradas. Agrega CRON_SECRET y ALERT_ACCESS_KEY en Vercel y vuelve a desplegar.');
    else if (j.locked) note(false, j.error || 'Clave de acceso incorrecta.');
    else if (!j.ok && j.error) note(false, j.error);
    else if (a === 'ping') { AL.checks = j.checks; const miss = CHK.filter(c => !['crm', 'from'].includes(c[0]) && (c[0] === 'recipients' ? !j.checks[c[0]] : !j.checks[c[0]])).length; note(miss === 0, miss === 0 ? 'La función responde y tiene todo lo necesario.' : 'La función responde, pero faltan ' + miss + (miss === 1 ? ' variable' : ' variables') + ' (marcadas abajo).'); }
    else if (a === 'preview') { AL.srv = j.html; note(true, 'El servidor armó el resumen: ' + j.urgent + ' urgentes y ' + j.watch + ' por vigilar. Míralo arriba en “Así se vería el correo”.'); }
    else { const n = j.sent || 0; if (j.ok) note(true, a === 'test' ? 'Enviado. Revisa tu bandeja (y el spam) en un par de minutos.' : 'Enviado a ' + n + (n === 1 ? ' persona.' : ' personas.')); else note(false, (n ? 'Se envió a ' + n + ' y falló en ' + (j.failed || 0) + '. ' : 'No se envió. ') + ((j.errors || []).join(' ') || 'Revisa Resend.')); }
  } catch (e) { note(false, e.message); }
  AL.busy = false; O.render(true);
}
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-al-act]'); if (el && !el.disabled) act(el.dataset.alAct, el); });
document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.al && t.dataset.al !== 'pa') AL.draft[t.dataset.al] = t.value; if (t && t.id === 'alKey') AL.key = t.value; });
document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.al === 'pa') { AL.prevAud = t.value; AL.srv = ''; O.render(true); return; } if (t && t.dataset && t.dataset.al) AL.draft[t.dataset.al] = t.value; });
document.addEventListener('toggle', e => { const t = e.target; if (t && t.dataset && t.dataset.alAuto !== undefined) AL.auto = t.open; }, true);
O.alertas = { AL, build, groups, subjectOf, mailtoUrl, mailBody, waText, waUrl, emlText, icsText, gcalUrl };
})();
