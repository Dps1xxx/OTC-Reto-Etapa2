#!/usr/bin/env node
/* Puente de WhatsApp de OT Consulting (demo).
   Manda el resumen semanal a TU PROPIO WhatsApp (al chat "Tú" / "Mensajes contigo mismo").
   Se vincula una sola vez con un código QR (WhatsApp > Dispositivos vinculados) y se queda corriendo:
   cada lunes a las 8:00 (hora de Ciudad de México) manda el resumen, y si le escribes "resumen" a ese chat, te lo manda al momento.

   Qué hace y qué no:
   - Solo MANDA mensajes a tu propio número y solo REACCIONA a dos palabras que tú escribas en ese chat ("resumen" y "ayuda").
     No guarda ni imprime el contenido de ningún chat, no manda nada a otras personas y no descarga el historial.
   - La sesión (que equivale a una llave de tu WhatsApp) se guarda SOLO en tu computadora, fuera del repositorio,
     en ~/.otc-whatsapp-sesion con permisos privados. Nunca la subas a ningún lado.
   - Usa Baileys (@whiskeysockets/baileys), una librería NO oficial: WhatsApp podría bloquear el número. Por eso solo se mandan
     unos pocos mensajes a ti mismo. Al terminar la demo, desvincula el equipo en tu celular y corre:  node puente.mjs --cerrar-sesion
   - Los datos salen de data.js, data2.js y alerts-core.js (los mismos que arman el correo y la página); no usa Vercel ni cuentas.

   Uso:
     node puente.mjs                 conecta (muestra el QR la primera vez), manda un mensaje de prueba con el resumen y se queda esperando al lunes
     node puente.mjs --sin-prueba    igual, pero sin el mensaje inmediato
     node puente.mjs --ver           solo imprime el resumen en la pantalla (no toca WhatsApp)
     node puente.mjs --cerrar-sesion borra la sesión guardada en esta computadora
   Variables opcionales: OTC_SESION (carpeta de la sesión), OTC_HORA (por defecto 08:00), OTC_URL (enlace del tablero en el mensaje),
   y para demostraciones OTC_REP_DIA / OTC_REP_DESDE / OTC_REP_CADA (repetir el resumen cada N minutos un día; "parar" en tu chat lo detiene). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';

const ARGS = new Set(process.argv.slice(2));
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DIR = process.env.OTC_SESION || path.join(os.homedir(), '.otc-whatsapp-sesion');
const TZ = 'America/Mexico_City';
const SITIO = (process.env.OTC_URL || 'https://otc-indicadores.vercel.app').replace(/\/$/, '');
const HORA = /^\d{1,2}:\d{2}$/.test(process.env.OTC_HORA || '') ? process.env.OTC_HORA : '08:00';
const MIN_ENVIO = (+HORA.split(':')[0]) * 60 + (+HORA.split(':')[1]);
const VENTANA_MIN = 12 * 60; // si la computadora estaba dormida a las 8:00, aún lo manda hasta 12 horas después
const log = (...a) => console.log(new Date().toLocaleTimeString('es-MX', { hour12: false }), '·', ...a);

/* ---------- el resumen (mismos datos y mismo texto que el correo) ---------- */
function fuente(f) {
  for (const base of [path.join(AQUI, 'fuente'), path.join(AQUI, '..', '..')]) {
    const p = path.join(base, f);
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  throw new Error('No encontré ' + f + '. Deja data.js, data2.js y alerts-core.js en la carpeta "fuente" junto a este programa.');
}
function armarResumen() {
  const sb = { window: {} }; vm.createContext(sb);
  for (const f of ['data.js', 'data2.js']) vm.runInContext(fuente(f), sb, { filename: f, timeout: 5000 });
  const mod = { exports: {} };
  vm.runInNewContext(fuente('alerts-core.js'), { module: mod }, { filename: 'alerts-core.js', timeout: 5000 });
  const fecha = (fuente('data.js').match(/al (\d{1,2}-[a-z]{3}-\d{4})/i) || [])[1] || '';
  const a = mod.exports.build(sb.window.OTC, sb.window.OTC2, { fecha, crm: null });
  return mod.exports.text(a, SITIO).replace('este correo no cambia', 'este mensaje no cambia');
}

if (ARGS.has('--ver')) { console.log(armarResumen()); process.exit(0); }
if (ARGS.has('--cerrar-sesion')) {
  fs.rmSync(DIR, { recursive: true, force: true });
  console.log('Listo: borré la sesión de esta computadora (' + DIR + ').\nFalta un paso en tu celular: WhatsApp > Ajustes > Dispositivos vinculados > toca este equipo > Cerrar sesión.');
  process.exit(0);
}

/* ---------- WhatsApp ---------- */
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers, jidNormalizedUser } = await import('@whiskeysockets/baileys');
const { default: pino } = await import('pino');
const { default: QRCode } = await import('qrcode');

fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
try { fs.chmodSync(DIR, 0o700); } catch (e) { /* en Windows no aplica */ }
const ESTADO = path.join(DIR, 'estado.json');
const leerEstado = () => { try { return JSON.parse(fs.readFileSync(ESTADO, 'utf8')); } catch (e) { return {}; } };
const guardarEstado = o => fs.writeFileSync(ESTADO, JSON.stringify(Object.assign(leerEstado(), o)), { mode: 0o600 });

let sock = null, listo = false, primeraVez = true, qrAbierto = false, cerrando = false, repParado = false;

const abrir = f => {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [f]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', f]] : ['xdg-open', [f]];
  execFile(cmd, args, () => { /* si no se puede abrir solo, el QR también sale en la terminal */ });
};
async function mostrarQR(qr) {
  const png = path.join(DIR, 'codigo-qr.png'), html = path.join(DIR, 'codigo-qr.html');
  await QRCode.toFile(png, qr, { width: 520, margin: 2 });
  if (!qrAbierto) {
    fs.writeFileSync(html, '<!doctype html><meta charset="utf-8"><title>Vincular WhatsApp</title><body style="font-family:system-ui;text-align:center;margin:40px"><h2>Escanea este código con WhatsApp</h2><p>En tu celular: Ajustes → Dispositivos vinculados → Vincular un dispositivo</p><img id="q" src="codigo-qr.png" width="360" alt="Código QR"><p style="color:#666">Se actualiza solo. Cuando conecte, cierra esta pestaña.</p><script>setInterval(function(){document.getElementById("q").src="codigo-qr.png?"+Date.now()},2000)</script></body>');
    qrAbierto = true; abrir(html);
  }
  console.log('\n' + await QRCode.toString(qr, { type: 'terminal', small: true }));
  log('Escanea el código: WhatsApp > Ajustes > Dispositivos vinculados > Vincular un dispositivo. (Se renueva solo cada ~20 s.)');
}
const limpiarQR = () => { for (const f of ['codigo-qr.png', 'codigo-qr.html']) fs.rmSync(path.join(DIR, f), { force: true }); qrAbierto = false; };

async function mandar(texto) {
  if (!sock || !listo || !sock.user) throw new Error('WhatsApp todavía no está conectado');
  await sock.sendMessage(jidNormalizedUser(sock.user.id), { text: texto });
}
const esMiChat = jid => { const j = jidNormalizedUser(jid || ''); return !!sock && !!sock.user && (j === jidNormalizedUser(sock.user.id) || (!!sock.user.lid && j === jidNormalizedUser(sock.user.lid))); };

const AYUDA = '*OT Consulting · WhatsApp*\nEscribe aquí *resumen* y te mando el resumen semanal al momento.\nCada lunes a las ' + HORA + ' (hora de Ciudad de México) te llega solo, mientras este programa siga corriendo.';
async function enviarResumen(motivo) {
  try { await mandar(armarResumen()); log('Resumen enviado (' + motivo + ').'); return true; }
  catch (e) { log('No pude mandar el resumen:', String(e && e.message || e).slice(0, 160)); return false; }
}

async function conectar() {
  const { state, saveCreds } = await useMultiFileAuthState(DIR);
  const v = await fetchLatestBaileysVersion().catch(() => null);
  sock = makeWASocket({
    auth: state, version: v && v.version, logger: pino({ level: 'silent' }), browser: Browsers.macOS('Desktop'),
    printQRInTerminal: false, markOnlineOnConnect: false, syncFullHistory: false, shouldSyncHistoryMessage: () => false,
  });
  const mio = sock;
  mio.ev.on('creds.update', saveCreds);
  mio.ev.on('connection.update', async u => {
    if (mio !== sock) return;
    if (u.qr) { try { await mostrarQR(u.qr); } catch (e) { log('No pude dibujar el QR:', e.message); } }
    if (u.connection === 'open') {
      listo = true; limpiarQR(); log('Conectado a WhatsApp.');
      if (primeraVez) {
        primeraVez = false;
        if (!ARGS.has('--sin-prueba')) { try { await mandar(AYUDA); } catch (e) { log('No pude mandar la bienvenida:', e.message); } await enviarResumen('prueba al conectar'); }
      }
    }
    if (u.connection === 'close') {
      listo = false;
      const code = u.lastDisconnect && u.lastDisconnect.error && u.lastDisconnect.error.output && u.lastDisconnect.error.output.statusCode;
      if (cerrando) return;
      if (code === DisconnectReason.loggedOut) {
        log('Se cerró la sesión desde el celular. Borro la sesión local; vuelve a correr el programa para vincular otra vez.');
        fs.rmSync(DIR, { recursive: true, force: true }); process.exit(0);
      }
      log('Se perdió la conexión (' + (code || 'sin código') + '). Reconectando en 5 s…');
      setTimeout(() => conectar().catch(e => log('Error al reconectar:', e.message)), 5000);
    }
  });
  /* Solo reacciona a lo que TÚ escribes en tu propio chat: "resumen" o "ayuda". Nunca guarda ni imprime el contenido. */
  mio.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      if (!m.key || !m.key.fromMe || !m.message || !esMiChat(m.key.remoteJid)) continue;
      const t = String(m.message.conversation || (m.message.extendedTextMessage && m.message.extendedTextMessage.text) || '').trim().toLowerCase();
      if (t === 'resumen') await enviarResumen('pedido en el chat');
      else if (t === 'ayuda') { try { await mandar(AYUDA); } catch (e) { /* sin conexión */ } }
      else if (t === 'parar') { repParado = true; log('Repetición detenida desde el chat.'); try { await mandar('Listo: dejo de mandar el resumen repetido. El aviso de los lunes sigue igual.'); } catch (e) { /* sin conexión */ } }
    }
  });
}

/* ---------- aviso semanal: lunes a la hora configurada (hora de Ciudad de México) ---------- */
function ahoraMx() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { dia: p.weekday, ymd: p.year + '-' + p.month + '-' + p.day, min: (+p.hour) * 60 + (+p.minute) };
}
let enviando = false;
async function revisarLunes() {
  const n = ahoraMx();
  if (enviando || !listo || n.dia !== 'Mon' || n.min < MIN_ENVIO || n.min >= MIN_ENVIO + VENTANA_MIN || leerEstado().ultimo === n.ymd) return;
  enviando = true;
  try { if (await enviarResumen('lunes ' + n.ymd)) guardarEstado({ ultimo: n.ymd }); } finally { enviando = false; }
}
setInterval(revisarLunes, 30 * 1000);

/* Aviso repetido (opcional, solo para demostraciones): repite el resumen cada N minutos un día concreto.
   OTC_REP_DIA (AAAA-MM-DD; sin él no hace nada), OTC_REP_DESDE (por defecto 08:30), OTC_REP_CADA (minutos, mínimo 5, por defecto 10).
   Se detiene solo al cambiar la fecha (hora de Ciudad de México) o si escribes "parar" en tu propio chat. */
const REP_DIA = /^\d{4}-\d{2}-\d{2}$/.test(process.env.OTC_REP_DIA || '') ? process.env.OTC_REP_DIA : '';
const REP_H = /^\d{1,2}:\d{2}$/.test(process.env.OTC_REP_DESDE || '') ? process.env.OTC_REP_DESDE : '08:30';
const REP_DESDE = (+REP_H.split(':')[0]) * 60 + (+REP_H.split(':')[1]);
const REP_CADA = Math.max(5, +process.env.OTC_REP_CADA || 10);
let repUltimo = -1;
async function revisarRepetido() {
  const n = ahoraMx();
  if (!REP_DIA || repParado || !listo || n.ymd !== REP_DIA || n.min < REP_DESDE) return;
  const turno = Math.floor((n.min - REP_DESDE) / REP_CADA);
  if (turno === repUltimo) return;
  repUltimo = turno;
  await enviarResumen('cada ' + REP_CADA + ' min, ' + n.ymd);
}
setInterval(revisarRepetido, 30 * 1000);

/* En Mac evita que la computadora se duerma mientras el programa corre (si se duerme, WhatsApp se desconecta).
   En Windows y Linux hay que dejar la suspensión en "Nunca" a mano mientras dure la demo. */
try { if (process.platform === 'darwin') spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore', detached: true }).unref(); } catch (e) { /* si no se puede, dejarla sin suspender a mano */ }
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { cerrando = true; log('Cerrando. La sesión queda guardada para la próxima vez.'); try { sock && sock.end(undefined); } catch (e) { /* ya cerrado */ } setTimeout(() => process.exit(0), 300); });
process.on('unhandledRejection', e => log('Aviso:', String(e && e.message || e).slice(0, 160)));

log('Iniciando… (carpeta de la sesión: ' + DIR + ')');
await conectar();
