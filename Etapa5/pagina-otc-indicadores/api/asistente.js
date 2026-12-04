/* Función serverless de Vercel: «modo IA» del asistente («Pregúntale al ERP»), con Gemini (Google) por defecto y Claude (Anthropic) como alternativa.
   El asistente de la página funciona solo, sin servidor y sin llaves. Este modo es opcional: cuando el dueño pone su llave, cada pregunta se contesta
   con el modelo, que recibe la base de conocimiento del sitio y un resumen de los datos del ERP (ver api/_asistente.js).
   Solo lectura: no escribe nada en el ERP ni en el CRM. Todo secreto sale de variables de entorno (nunca del navegador ni del repo).

     GEMINI_API_KEY        tu llave de Google AI Studio (aistudio.google.com/apikey). También se acepta GOOGLE_API_KEY.
     ASSISTANT_ACCESS_KEY  clave para poder usar el modo desde la página (protege tu cuenta: sin ella no se contesta nada).
                           Si no la defines usa ALERT_ACCESS_KEY, la misma de los botones del módulo Alertas.
     ASSISTANT_PROVIDER    (opcional) gemini (por defecto) o claude. Con claude se usa ANTHROPIC_API_KEY.
     ASSISTANT_MODEL       (opcional) modelo. Si no lo pones, con Gemini se prueban gemini-3.8-flash, gemini-3-flash-preview y gemini-2.5-flash
                           (el primero que exista); con Claude, claude-opus-5-5. Para lo más fuerte de Gemini: gemini-3.1-pro-preview (de pago).
     ASSISTANT_EFFORT      (opcional) cuánto razona: low | medium | high | xhigh | max; por defecto high
     ASSISTANT_MAX_TOKENS  (opcional) tope de tokens por respuesta (1000–32000); por defecto 16000

   GET  /api/asistente                       → estado (si está listo y qué falta), sin gastar nada
   GET  /api/asistente?action=check          → revisa la clave de acceso (cabecera x-access-key), sin gastar nada
   POST /api/asistente  {question, history, crm}  → responde en streaming (text/event-stream) */
const crypto = require('crypto');
const { systemText, crmText } = require('./_asistente');

const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const CLAUDE_DEFAULT = 'claude-opus-5-5';
const GEMINI_DEFAULTS = ['gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
const LIM = { question: 800, turn: 4000, turns: 8, body: 60000, perWindow: 30, windowMs: 10 * 60 * 1000, deadlineMs: 55000 };
let GEMINI_OK = null;   // el modelo de Gemini que sí existió la última vez (por instancia)

const cfg = () => {
  const e = process.env, provider = String(e.ASSISTANT_PROVIDER || 'gemini').toLowerCase() === 'claude' ? 'claude' : 'gemini';
  const label = provider === 'claude' ? 'Claude' : 'Gemini';
  const okModel = provider === 'claude' ? /^claude-[a-z0-9.\-]{2,60}$/i : /^(gemini|gemma)-[a-z0-9.\-]{2,60}$/i;
  const fixed = okModel.test(e.ASSISTANT_MODEL || '') ? e.ASSISTANT_MODEL : '';
  const effort = EFFORTS.includes((e.ASSISTANT_EFFORT || '').toLowerCase()) ? e.ASSISTANT_EFFORT.toLowerCase() : 'high';
  const maxTokens = Math.max(1000, Math.min(32000, parseInt(e.ASSISTANT_MAX_TOKENS, 10) || 16000));
  const apiKey = String((provider === 'claude' ? e.ANTHROPIC_API_KEY : (e.GEMINI_API_KEY || e.GOOGLE_API_KEY)) || '').trim();
  const access = String(e.ASSISTANT_ACCESS_KEY || e.ALERT_ACCESS_KEY || '').trim();
  const keyName = provider === 'claude' ? 'ANTHROPIC_API_KEY' : 'GEMINI_API_KEY';
  return { provider, label, fixed, effort, maxTokens, apiKey, access, keyName, falta: [!apiKey && keyName, !access && 'ASSISTANT_ACCESS_KEY'].filter(Boolean) };
};

const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => !!a && !!b && crypto.timingSafeEqual(sha(a), sha(b));

/* tope sencillo por instancia: no sustituye a la clave de acceso, solo frena abusos si se filtra */
const HITS = new Map();
function limited(ip) {
  const now = Date.now(), L = (HITS.get(ip) || []).filter(t => now - t < LIM.windowMs);
  L.push(now); HITS.set(ip, L);
  if (HITS.size > 500) for (const [k, v] of HITS) if (!v.some(t => now - t < LIM.windowMs)) HITS.delete(k);
  return L.length > LIM.perWindow;
}

const readBody = req => new Promise((ok, no) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return ok(req.body);
  if (typeof req.body === 'string') { try { return ok(JSON.parse(req.body)); } catch (e) { return no(new Error('JSON inválido')); } }
  let n = 0; const ch = [];
  req.on('data', c => { n += c.length; if (n > LIM.body) { no(new Error('Mensaje demasiado grande')); req.destroy(); } else ch.push(c); });
  req.on('end', () => { try { ok(JSON.parse(Buffer.concat(ch).toString('utf8') || '{}')); } catch (e) { no(new Error('JSON inválido')); } });
  req.on('error', no);
});

const clip = (s, n) => String(s == null ? '' : s).replace(/\u0000/g, '').slice(0, n);

/* historial: solo user/assistant, que se alternen y empiecen con el usuario */
function cleanHistory(h) {
  const out = [];
  (Array.isArray(h) ? h : []).slice(-LIM.turns).forEach(m => {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') return;
    const text = clip(m.content, LIM.turn).trim(); if (!text) return;
    if (!out.length && m.role !== 'user') return;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += '\n' + text; else out.push({ role: m.role, content: text });
  });
  if (out.length && out[out.length - 1].role === 'user') out.pop();   // la última pregunta va aparte
  return out;
}

function fail(e, label) {
  const st = e && e.status, msg = clip(e && e.message, 200), keyBad = /API[ _]?KEY|key not valid|invalid x-api-key/i.test(msg + ' ' + (e && e.reason || ''));
  if (st === 401 || st === 403 || (st === 400 && keyBad)) return { code: 'auth', m: `La llave de ${label} no es válida o no tiene permiso para este modelo.`, detail: msg };
  if (st === 429 || st === 402) return { code: 'rate', m: `${label} está limitando las consultas o la cuenta se quedó sin saldo. Intenta de nuevo en un minuto.`, detail: msg };
  if (st === 404) return { code: 'model', m: `${label} no encontró el modelo configurado (ASSISTANT_MODEL).`, detail: msg };
  if (st === 400) return { code: 'bad', m: `${label} rechazó la consulta.`, detail: msg };
  if (st >= 500 || st === 529) return { code: 'busy', m: `${label} está saturado en este momento. Intenta de nuevo.`, detail: msg };
  return { code: 'error', m: `No pude completar la consulta con ${label}.`, detail: msg };
}

/* ---------------------------------- Claude (Anthropic) ---------------------------------- */
async function runClaude(C, system, messages, signal, send) {
  const Anthropic = require('@anthropic-ai/sdk').default || require('@anthropic-ai/sdk');
  const model = C.fixed || CLAUDE_DEFAULT;
  send({ t: 'meta', provider: 'claude', label: C.label, model, effort: C.effort });
  const client = new Anthropic({ apiKey: C.apiKey, maxRetries: 1, timeout: LIM.deadlineMs });
  const stream = client.messages.stream({
    model, max_tokens: C.maxTokens,
    thinking: { type: 'adaptive' }, output_config: { effort: C.effort },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral', ttl: '1h' } }],
    messages,
  }, { signal });
  let thinking = false;
  for await (const ev of stream) {
    if (ev.type === 'content_block_start' && ev.content_block && ev.content_block.type === 'thinking' && !thinking) { thinking = true; send({ t: 'think' }); }
    else if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta' && ev.delta.text) send({ t: 'text', d: ev.delta.text });
  }
  const fin = await stream.finalMessage();
  if (fin.stop_reason === 'refusal') return send({ t: 'error', code: 'refusal', m: 'Claude no pudo contestar esa pregunta.' });
  const u = fin.usage || {};
  send({ t: 'done', model, stop: fin.stop_reason, truncated: fin.stop_reason === 'max_tokens', usage: { in: u.input_tokens || 0, out: u.output_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0 } });
}

/* ---------------------------------- Gemini (Google) ---------------------------------- */
/* Gemini 2.5 razona con presupuesto de tokens (thinkingBudget); Gemini 3 y 4, con nivel (thinkingLevel: low | medium | high). No se mandan los dos a la vez. */
const thinkingFor = (model, effort) => /^gemini-2\.5/.test(model)
  ? { thinkingBudget: { low: 1024, medium: 8192, high: 16384, xhigh: 24576, max: 24576 }[effort] || 8192 }
  : { thinkingLevel: effort === 'xhigh' || effort === 'max' ? 'high' : effort };

async function geminiCall(C, model, system, contents, signal) {
  const base = String(process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
  const r = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': C.apiKey },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] }, contents,
      generationConfig: { maxOutputTokens: C.maxTokens, thinkingConfig: thinkingFor(model, C.effort) },
    }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({})), er = (j && j.error) || {};
    const e = new Error(clip(er.message || ('HTTP ' + r.status), 300)); e.status = r.status; e.reason = er.status || ''; throw e;
  }
  return r;
}

async function runGemini(C, system, messages, signal, send) {
  const contents = messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const candidates = C.fixed ? [C.fixed] : (GEMINI_OK ? [GEMINI_OK] : GEMINI_DEFAULTS);
  send({ t: 'think' });
  let r = null, model = '';
  for (let i = 0; i < candidates.length; i++) {
    model = candidates[i];
    try { r = await geminiCall(C, model, system, contents, signal); break; }
    catch (e) { if (e && e.status === 404 && i < candidates.length - 1) continue; if (e && e.status === 404) GEMINI_OK = null; throw e; }
  }
  if (!C.fixed) GEMINI_OK = model;
  send({ t: 'meta', provider: 'gemini', label: C.label, model, effort: C.effort });

  const dec = new TextDecoder(); let buf = '', chars = 0, finish = null, usage = null, blocked = null;
  const onData = j => {
    if (j.error) { const e = new Error(clip(j.error.message, 300)); e.status = j.error.code || 500; e.reason = j.error.status || ''; throw e; }
    if (j.promptFeedback && j.promptFeedback.blockReason) blocked = j.promptFeedback.blockReason;
    const c = j.candidates && j.candidates[0];
    if (c) {
      for (const p of (c.content && c.content.parts) || []) if (p && typeof p.text === 'string' && p.text && !p.thought) { chars += p.text.length; send({ t: 'text', d: p.text }); }
      if (c.finishReason) finish = c.finishReason;
    }
    if (j.usageMetadata) usage = j.usageMetadata;
  };
  const eat = block => block.split(/\r?\n/).forEach(l => { if (l.startsWith('data:')) { let j; try { j = JSON.parse(l.slice(5).trim()); } catch (e) { return; } onData(j); } });
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    for (let m; (m = /\r?\n\r?\n/.exec(buf));) { const block = buf.slice(0, m.index); buf = buf.slice(m.index + m[0].length); eat(block); }
  }
  buf += dec.decode(); if (buf.trim()) eat(buf);

  if (!chars) return send({ t: 'error', code: blocked || (finish && finish !== 'STOP' && finish !== 'MAX_TOKENS') ? 'refusal' : 'empty', m: blocked || (finish && finish !== 'STOP' && finish !== 'MAX_TOKENS') ? 'Gemini no pudo contestar esa pregunta.' : 'Gemini no devolvió texto. Intenta de nuevo.' });
  const u = usage || {};
  send({ t: 'done', model, stop: finish || 'STOP', truncated: finish === 'MAX_TOKENS', usage: { in: u.promptTokenCount || 0, out: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0), cacheRead: u.cachedContentTokenCount || 0, cacheWrite: 0 } });
}

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
  const C = cfg(), q = req.query || {};
  const json = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
  const key = String((req.headers && (req.headers['x-access-key'] || '')) || '');

  if (req.method === 'GET') {
    if (q.action === 'check') return same(key, C.access) ? json(200, { ok: true }) : json(401, { ok: false, error: 'Clave incorrecta.' });
    return json(200, { configured: !C.falta.length, needsKey: true, provider: C.provider, label: C.label, model: C.fixed || (C.provider === 'claude' ? CLAUDE_DEFAULT : GEMINI_OK), effort: C.effort, falta: C.falta });
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(405, { error: 'Método no permitido' }); }

  if (C.falta.length) return json(503, { error: `El modo ${C.label} no está activado. Falta en Vercel: ${C.falta.join(', ')}.`, falta: C.falta });
  if (!same(key, C.access)) return json(401, { error: 'Falta la clave de acceso o es incorrecta.' });
  const ip = String(((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0] || (req.socket && req.socket.remoteAddress) || '?').trim();
  if (limited(ip)) return json(429, { error: 'Demasiadas preguntas seguidas. Espera unos minutos.' });

  let b; try { b = await readBody(req); } catch (e) { return json(400, { error: e.message }); }
  const question = clip(b && b.question, LIM.question + 1).trim();
  if (!question) return json(400, { error: 'Escribe una pregunta.' });
  if (question.length > LIM.question) return json(400, { error: `La pregunta es muy larga (máximo ${LIM.question} caracteres).` });

  const crm = crmText(b.crm);
  const messages = cleanHistory(b.history);
  messages.push({ role: 'user', content: (crm ? crm + '\n\n' : '') + 'Pregunta del usuario: ' + question });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache, no-transform'); res.setHeader('X-Accel-Buffering', 'no'); res.setHeader('Connection', 'keep-alive');
  const send = o => { if (!res.writableEnded) { res.write('data: ' + JSON.stringify(o) + '\n\n'); if (typeof res.flush === 'function') res.flush(); } };

  const ac = new AbortController(); let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ac.abort(); }, LIM.deadlineMs);
  res.on('close', () => { clearTimeout(timer); if (!res.writableEnded) ac.abort(); });

  try {
    await (C.provider === 'claude' ? runClaude : runGemini)(C, systemText(), messages, ac.signal, send);
  } catch (e) {
    if (timedOut) send({ t: 'error', code: 'timeout', m: `${C.label} tardó demasiado en contestar. Prueba con una pregunta más corta o baja ASSISTANT_EFFORT.` });
    else if (!ac.signal.aborted) { console.error('[asistente]', C.provider, e && e.status, e && e.message); send(Object.assign({ t: 'error' }, fail(e, C.label))); }
  } finally { clearTimeout(timer); if (!res.writableEnded) res.end(); }
};

module.exports = handler;
module.exports._reset = () => { GEMINI_OK = null; };   // solo para las pruebas
