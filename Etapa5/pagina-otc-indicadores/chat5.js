/* «Modo IA» del asistente (opcional): botón «Gemini» (o «Claude» si el dueño así lo configuró).
   El asistente de la página funciona solo, sin servidor ni llaves. Este archivo agrega un botón «Gemini» al encabezado del chat:
   si el dueño del sitio puso su llave de Google en Vercel (ver README), cada pregunta se manda a /api/asistente y Gemini contesta
   escribiendo en vivo. Si algo falla (sin llave, sin internet, límite, error), la pregunta se contesta con el asistente local.
   La clave de acceso se guarda solo en esta pestaña (sessionStorage) y nunca viaja a otro lado que no sea /api/asistente. */
(function () {
'use strict';
const C = window.OTCChat, O = window.OTCApp;
if (!C || !C.ui || !O) return;
const ui = C.ui, esc = O.esc, URL_ = '/api/asistente';
const SS = { get(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (_) {} } };
let on = SS.get('otc-ia-on') === '1' && !!SS.get('otc-ia-key'), busy = false, turns = [], st = null, ctl = null;

/* ---------- texto del modelo → HTML seguro (primero se escapa todo; solo se reconoce un Markdown sencillo) ---------- */
function inline(s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); }
function md(text) {
  const L = String(text).replace(/\r/g, '').split('\n'), out = []; let i = 0;
  const isRow = l => /^\s*\|.*\|\s*$/.test(l), isSep = l => /^\s*\|[\s:|-]+\|\s*$/.test(l) && /-/.test(l);
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (isRow(l)) {
      const rows = []; while (i < L.length && isRow(L[i])) { if (!isSep(L[i])) rows.push(L[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); i++; }
      if (rows.length) out.push(`<div class="ct"><table><thead><tr>${rows[0].map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    let m;
    if ((m = /^\s{0,3}(#{1,4})\s+(.*)$/.exec(l))) { out.push(`<p><b>${inline(m[2])}</b></p>`); i++; continue; }
    if (/^\s*[-*•]\s+/.test(l)) { const it = []; while (i < L.length && /^\s*[-*•]\s+/.test(L[i])) { it.push(L[i].replace(/^\s*[-*•]\s+/, '')); i++; } out.push(`<ul class="cl-ul">${it.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); continue; }
    if (/^\s*\d+[.)]\s+/.test(l)) { const it = []; while (i < L.length && /^\s*\d+[.)]\s+/.test(L[i])) { it.push(L[i].replace(/^\s*\d+[.)]\s+/, '')); i++; } out.push(`<ol class="cl-ul">${it.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`); continue; }
    if (/^\s*(-{3,}|_{3,}|\*{3,})\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    const para = []; while (i < L.length && L[i].trim() && !isRow(L[i]) && !/^\s{0,3}#{1,4}\s/.test(L[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(L[i])) { para.push(inline(L[i])); i++; }
    out.push(`<p>${para.join('<br>')}</p>`);
  }
  return out.join('');
}

/* ---------- encabezado: botón del modo IA + estado ---------- */
let LBL = 'Gemini';   // se corrige con lo que diga el servidor (GET /api/asistente → label)
const hb = document.querySelector('#chatRoot .chat-hb'), sub = document.querySelector('#chatRoot .chat-h span'), panel = ui.panel;
const SUB0 = sub ? sub.textContent : '', IN0 = ui.inp.placeholder;
const btn = document.createElement('button'); btn.id = 'chatIA'; btn.type = 'button'; btn.className = 'chat-mode'; btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i><span>Gemini</span>'; btn.setAttribute('aria-pressed', 'false');
if (hb) hb.insertBefore(btn, hb.firstChild);
function paint() {
  btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); panel.classList.toggle('ia', on);
  btn.title = on ? `Modo ${LBL} encendido: clic para volver al asistente local` : `Modo ${LBL}: respuestas libres y con razonamiento (opcional)`;
  btn.querySelector('span').textContent = LBL;
  if (sub) sub.textContent = on ? `Modo ${LBL} · razona con los datos del ERP` : SUB0;
  ui.inp.placeholder = on ? `Pregúntale a ${LBL} lo que quieras sobre el ERP` : IN0; ui.inp.maxLength = on ? 800 : 200;
}
paint();
const say = (html, chips) => ui.addMsg('bot', html, chips || [], true);

async function status() {
  try { const r = await fetch(URL_, { cache: 'no-store' }); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return { unavailable: true }; return await r.json(); } catch (_) { return { unavailable: true }; }
}
function setOn(v) { on = v; SS.set('otc-ia-on', v ? '1' : null); paint(); }

function keyForm() {
  const el = say(`<p><b>Modo ${LBL}.</b> Para usarlo escribe la <b>clave de acceso</b> del sitio (la que el dueño puso en Vercel como <code>ASSISTANT_ACCESS_KEY</code>). Se queda solo en esta pestaña.</p>
    <form class="cl-key"><input type="password" autocomplete="off" placeholder="Clave de acceso" aria-label="Clave de acceso"><button type="submit" class="btn dark">Activar</button></form><div class="fine cl-msg"></div>`);
  const f = el.querySelector('form'), msg = el.querySelector('.cl-msg'), inp = f.querySelector('input'); setTimeout(() => inp.focus(), 50);
  f.addEventListener('submit', async e => {
    e.preventDefault(); const k = inp.value.trim(); if (!k) return; msg.textContent = 'Revisando…';
    try {
      const r = await fetch(URL_ + '?action=check', { headers: { 'x-access-key': k }, cache: 'no-store' });
      if (r.ok) { SS.set('otc-ia-key', k); f.remove(); msg.textContent = ''; setOn(true); say('<p><b>Modo ${LBL} encendido.</b> Pregúntame lo que quieras: datos del ERP, el CRM, conceptos de BI, planes o textos. Si algo falla, contesto con el asistente local.</p>', ['quien esta en banca y que podria hacer con ellos', 'hazme un resumen para la direccion', 'que riesgos ves en el pipeline']); }
      else msg.textContent = 'Esa clave no es correcta.';
    } catch (_) { msg.textContent = 'No pude conectarme. Revisa tu internet.'; }
  });
}

btn.addEventListener('click', async () => {
  if (busy) return;
  if (on) { setOn(false); say('<p>Volví al <b>asistente local</b> (sin servidor ni llaves).</p>'); return; }
  st = await status(); if (st && st.label) { LBL = st.label; paint(); }
  if (st.unavailable) return void say(`<p>El modo ${LBL} necesita el sitio publicado en Vercel (aquí no hay servidor). El asistente local sigue funcionando igual.</p>`);
  if (!st.configured) return void say(`<p>El <b>modo ${LBL}</b> todavía no está activado en este sitio. El dueño debe agregar en Vercel${st.falta && st.falta.length ? ': <code>' + st.falta.map(esc).join('</code>, <code>') + '</code>' : ''} y volver a publicar. Los pasos están en el README (sección «Modo ${LBL}»).</p><p class="fine">Mientras tanto el asistente local contesta todo lo del tablero y de la clase.</p>`);
  if (SS.get('otc-ia-key')) { setOn(true); say(`<p><b>Modo ${LBL} encendido</b>${st.model ? ' (' + esc(st.model) + ')' : ''}. Pregúntame lo que quieras.</p>`); return; }
  keyForm();
});

status().then(x => { if (x && x.label) { LBL = x.label; paint(); } });

window.addEventListener('otc-chat-clear', () => { turns = []; if (ctl) ctl.abort(); });

/* ---------- contexto del CRM que ve el usuario ---------- */
function crmCtx() {
  try {
    const K = O.crm && O.crm.CRM; if (!K || !K.opps || !K.opps.length) return undefined;
    return { mode: K.mode === 'none' ? 'demo' : K.mode, items: K.opps.slice(0, 120).map(o => ({ cli: o.cli, nom: o.nom, etapa: o.etapa, monto: o.monto, prob: o.prob, cierre: o.cierre, inicio: o.inicio, personas: o.personas, meses: o.meses, perfil: o.perfil })) };
  } catch (_) { return undefined; }
}
const plain = html => { const d = document.createElement('div'); d.innerHTML = html; return d.innerText.replace(/\s+\n/g, '\n').trim(); };

/* ---------- preguntar ---------- */
async function ask(q) {
  busy = true; ctl = new AbortController();
  const el = ui.addMsg('bot', '<div class="typing cl-think"><i></i><i></i><i></i></div><div class="fine cl-st">' + LBL + ' está leyendo los datos…</div>', [], true), bub = el.querySelector('.bub'), key = SS.get('otc-ia-key') || '';
  let txt = '', fail = null, usage = null, model = '', trunc = false, last = 0;
  const draw = (final) => { bub.innerHTML = md(txt) + (final ? '' : '<span class="cl-cur"></span>'); const b = ui.body; if (b.scrollHeight - b.scrollTop - b.clientHeight < 140) b.scrollTop = b.scrollHeight; };
  const handle = ev => {
    if (ev.t === 'meta') { model = ev.model || ''; if (ev.label) { LBL = ev.label; } }
    else if (ev.t === 'think') { const s = bub.querySelector('.cl-st'); if (s && !txt) s.textContent = LBL + ' está razonando…'; }
    else if (ev.t === 'text') { txt += ev.d; const now = Date.now(); if (now - last > 60) { last = now; draw(false); } }
    else if (ev.t === 'done') { usage = ev.usage; trunc = !!ev.truncated; }
    else if (ev.t === 'error') fail = ev;
  };
  try {
    const hist = turns.slice(-8);
    const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', 'x-access-key': key }, body: JSON.stringify({ question: q, history: hist, crm: crmCtx() }), signal: ctl.signal });
    if (!r.ok) { const j = await r.json().catch(() => ({})); fail = { code: r.status === 401 ? 'key' : r.status === 503 ? 'off' : 'http', m: j.error || ('Error ' + r.status) }; }
    else {
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n\n')) >= 0) { const ch = buf.slice(0, i); buf = buf.slice(i + 2); if (ch.startsWith('data: ')) { try { handle(JSON.parse(ch.slice(6))); } catch (_) {} } }
      }
    }
  } catch (e) { if (e && e.name === 'AbortError') { fail = { code: 'abort', m: '' }; } else fail = { code: 'net', m: 'No pude conectarme con ' + LBL + '.' }; }
  busy = false; ctl = null;
  if (fail && fail.code === 'abort') { el.remove(); return; }
  if (fail && fail.code === 'key') { SS.set('otc-ia-key', null); setOn(false); }
  if (fail && fail.code === 'off') setOn(false);
  if (fail && !txt.trim()) {   // no alcanzó a contestar nada: respuesta de respaldo con el asistente local
    el.remove(); ui.localReply(q, (fail.code === 'key' ? 'La clave de acceso ya no es válida; apagué el modo ' + LBL + '. ' : LBL + ' no pudo contestar (' + fail.m + ') ') + 'Contesté con el asistente local.'); return;
  }
  const note = fail ? `<div class="fine cl-warn">Se cortó la respuesta: ${esc(fail.m)}</div>` : trunc ? '<div class="fine cl-warn">La respuesta llegó al tope de longitud; pídeme que continúe.</div>' : '';
  const foot = usage ? `<div class="fine cl-foot">${esc(LBL)}${model ? ' · ' + esc(model) : ''} · ${usage.out.toLocaleString('es-MX')} tokens de respuesta${usage.cacheRead ? ' · ' + usage.cacheRead.toLocaleString('es-MX') + ' leídos de caché' : ''}</div>` : '';
  draw(true); bub.insertAdjacentHTML('beforeend', note + foot);
  turns.push({ role: 'user', content: q }, { role: 'assistant', content: txt });
  ui.remember('bot', bub.innerHTML, []);
}

C.remote = { on: () => on, busy: () => busy, ask, status, md };
})();
