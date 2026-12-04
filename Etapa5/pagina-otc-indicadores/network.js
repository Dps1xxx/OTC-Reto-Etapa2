/* Quién trabaja dónde: vista simple de tarjetas (sin grafo). Tres pestañas:
   Clientes y proyectos, Habilidades y Gente sin proyecto. Corre en el navegador con los datos embebidos. */
(function () {
'use strict';
const O = window.OTCApp, D = O.D, $ = O.$, esc = O.esc, mon = O.mon, chip = O.chip, tp = O.tp, S = O.S;
const kpi = O.kpi, V_ = O.V_, ACT = O.ACT, T = O.tools, ppl = T.ppl, pain = O.pain;
const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tc = s => String(s || '').trim().replace(/è/g, 'é').toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bDe\b/g, 'de').replace(/\bRac\b/, 'RAC').replace(/\bAms\b/, 'AMS').replace(/\bEbs\b/g, 'eBS').replace(/\bDba\b/, 'DBA');
const ckey = s => String(s || '').trim().toUpperCase().slice(0, 5);
const ini = id => { const w = tc(ppl[id].n).split(' '); return (w[0][0] + (w.length > 2 ? w[w.length - 2][0] : (w[1] || ' ')[0])).toUpperCase().trim(); };
const NX = { tab: 'cli' };

/* ---------- modelo ---------- */
const projs = D.P.map((p, i) => Object.assign({ i, ck: ckey(p.cl) }, p));
const inP = {}; D.A.forEach(a => { const p = projs.find(p => p.pr === a.pr && p.ck === ckey(a.cl)); if (!p) return; (inP[p.i] = inP[p.i] || []); if (!inP[p.i].includes(a.id)) inP[p.i].push(a.id); });
const exp = {}, mid = {}; D.H.forEach(h => { exp[h.cod] = []; mid[h.cod] = []; });
ACT.forEach(c => { const sk = (ppl[c.id] || {}).sk || {}; Object.keys(sk).forEach(k => { if (!exp[k]) return; if (sk[k] >= 3) exp[k].push(c.id); else if (sk[k] === 2) mid[k].push(c.id); }); });
const pstat = p => p.v ? ['bad', 'Vencido'] : p.est === 'EN CURSO' ? (inP[p.i] ? ['ok', 'Con personal'] : ['bad', 'Sin personal']) : ['gray', 'Por iniciar'];
const bancaIds = ACT.filter(c => c.s !== 'P').map(c => c.id);
const totalAsg = Object.values(inP).reduce((s, l) => s + l.length, 0);
function bestFit(id) {
  return projs.filter(q => !inP[q.i] && q.est === 'EN CURSO').map(q => { const pr = T.profileFor(q); return { q, sc: T.rank(pr.req, 3, [ppl[id]])[0].sc }; }).sort((a, b) => b.sc - a.sc)[0];
}
const avatars = (ids, max) => `<div class="av-row">${ids.slice(0, max).map(id => `<span class="av" ${tp(`<b>${esc(tc(ppl[id].n))}</b><br>${esc(tc(ppl[id].pu || 'Sin puesto'))}`)}>${ini(id)}</span>`).join('')}${ids.length > max ? `<span class="av more">+${ids.length - max}</span>` : ''}</div>`;

/* ---------- pestañas ---------- */
function tabCli() {
  const q = nrm(S.nxQ || '').trim();
  const cl = D.CL.map(c => { const L = projs.filter(p => p.ck === ckey(c.n)); const n = L.reduce((s, p) => s + (inP[p.i] || []).length, 0); return { c, L, n }; }).sort((a, b) => b.n - a.n || a.c.n.localeCompare(b.c.n));
  const match = (c, L) => !q || nrm(c.n).includes(q) || L.some(p => nrm(p.pr).includes(q) || (inP[p.i] || []).some(id => nrm(ppl[id].n).includes(q)));
  const withP = cl.filter(x => x.n && match(x.c, x.L)), noP = cl.filter(x => !x.n && match(x.c, x.L));
  const card = x => `<div class="card cl-card"><div class="cl-h"><div><h3 style="margin:0">${esc(tc(x.c.n))}</h3><div class="fine">${esc(x.c.ind)} · ${x.L.length} proyecto${x.L.length === 1 ? '' : 's'}</div></div><div class="cl-n"><b>${x.n}</b><span>${x.n === 1 ? 'persona' : 'personas'}</span></div></div>
    <div class="share" ${tp(`${x.n} de ${totalAsg} asignaciones`)}><i style="width:${Math.max(3, x.n / totalAsg * 100)}%"></i></div><div class="fine" style="margin:4px 0 8px">${Math.round(x.n / totalAsg * 100)}% de toda la gente asignada${x.n / totalAsg > .4 ? ' · <b style="color:var(--bad)">dependencia alta de este cliente</b>' : ''}</div>
    ${x.L.map(p => { const st = pstat(p), ids = inP[p.i] || []; return `<div class="pj"><div class="pj-t"><b>${esc(p.pr)}</b>${chip(st[0], st[1])}</div><div class="pj-b">${ids.length ? avatars(ids, 12) + `<span class="fine">${ids.length} ${ids.length === 1 ? 'persona' : 'personas'}</span>` : (p.est === 'EN CURSO' ? `<span class="pj-gap"><i class="fa-solid fa-triangle-exclamation"></i> Nadie trabaja aquí</span><button class="btn red sm" data-go-staff="${p.i}"><i class="fa-solid fa-user-plus"></i> Buscar candidatos</button>` : '<span class="fine">Aún no arranca y no tiene gente.</span>')}</div><div class="fine">${p.pm ? 'Responsable: ' + esc(p.pm) : '<span style="color:var(--bad)">Sin responsable (PM)</span>'}${p.cm ? ' · cuesta ' + mon(p.cm) + ' al mes' : ''}</div></div>`; }).join('')}</div>`;
  return `<div class="card nx-q"><input class="in" data-q="nx" placeholder="Buscar cliente, proyecto o persona" value="${esc(S.nxQ || '')}" aria-label="Buscar"></div>
  <div class="grid g2 cl-grid">${withP.map(card).join('') || '<div class="card"><p class="muted">Nada coincide con la búsqueda.</p></div>'}</div>
  ${noP.length ? `<div class="card"><h3>Clientes sin gente asignada <span class="chip c-gray">${noP.length}</span></h3><div class="cl-none">${noP.map(x => `<div><b>${esc(tc(x.c.n))}</b>${x.L.map(p => `<span class="fine">${esc(p.pr)} · ${pstat(p)[1]}</span>`).join('')}</div>`).join('')}</div></div>` : ''}`;
}
function tabSk() {
  const all = D.H.map(h => ({ h, e: exp[h.cod], m: mid[h.cod] })), zero = all.filter(x => !x.e.length), one = all.filter(x => x.e.length === 1), ok = all.filter(x => x.e.length >= 2);
  const row = x => `<div class="sk-r"><div class="sk-n"><b>${esc(T.skName(x.h.cod))}</b><span class="dots">${[0, 1].map(i => `<i class="${i < x.e.length ? 'on' : ''}"></i>`).join('')}</span></div><div class="fine">${x.e.length ? 'Lo domina: ' + x.e.map(id => esc(tc(ppl[id].n))).join(', ') : 'Nadie lo domina hoy.'}</div>${x.m.length ? `<div class="fine">Podrían crecer: ${x.m.slice(0, 4).map(id => esc(tc(ppl[id].n).split(' ').slice(0, 2).join(' '))).join(', ')}${x.m.length > 4 ? '…' : ''}</div>` : '<div class="fine">Nadie en nivel intermedio: habría que formar o contratar.</div>'}</div>`;
  return `<div class="how" style="margin-top:0"><p>Una habilidad está <b>sana</b> si al menos <b>2 personas</b> la dominan (nivel avanzado o experto). Con solo una, si esa persona se va, se pierde. Los puntos <span class="dots inl"><i class="on"></i><i class="on"></i></span> muestran cuántas personas la dominan.</p></div>
  <div class="grid g2"><div class="card sk-bad"><h3>Nadie la domina <span class="chip c-bad">${zero.length}</span></h3>${zero.map(row).join('')}</div><div class="card sk-warn"><h3>Solo una persona la domina <span class="chip c-warn">${one.length}</span></h3>${one.map(row).join('')}</div></div>
  <details class="card adj"><summary>Habilidades con respaldo (${ok.length})</summary><div class="pchips" style="margin-top:10px">${ok.map(x => `<span ${tp(`${x.e.length} personas la dominan`)}>${esc(T.skName(x.h.cod))} · ${x.e.length}</span>`).join('')}</div></details>`;
}
function tabBanca() {
  const q = nrm(S.nxQ || '').trim();
  const L = bancaIds.map(id => ({ id, p: ppl[id], f: bestFit(id) })).filter(x => !q || nrm(x.p.n + ' ' + (x.p.pu || '')).includes(q)).sort((a, b) => (b.f ? b.f.sc : 0) - (a.f ? a.f.sc : 0));
  const groups = [['BC', 'Banca de consultoría'], ['BS', 'Sin puesto registrado'], ['BN', 'Banca no consultiva']];
  return `<div class="how" style="margin-top:0"><p>Estas son las <b>${bancaIds.length} personas que hoy no están en ningún proyecto</b>. Junto a cada una aparece el proyecto vacío donde mejor encajaría, según sus habilidades.</p></div>
  <div class="card nx-q"><input class="in" data-q="nx" placeholder="Buscar persona o puesto" value="${esc(S.nxQ || '')}" aria-label="Buscar"></div>
  ${groups.map(([k, t]) => { const G = L.filter(x => x.p.s === k); return G.length ? `<div class="card"><h3>${t} <span class="chip c-gray">${G.length}</span></h3><div class="bn-g">${G.map(x => `<div class="bn"><span class="av lg">${ini(x.id)}</span><div class="bn-b"><b>${esc(tc(x.p.n))}</b><div class="fine">${esc(tc(x.p.pu || 'Sin puesto registrado'))}</div></div><div class="bn-f">${x.f && x.f.sc >= 30 ? `<span class="fine">Encaja en</span><b>${esc(x.f.q.pr)}</b>${chip(x.f.sc >= 60 ? 'ok' : 'warn', Math.round(x.f.sc) + '%')}` : '<span class="fine">Sin proyecto claro</span>'}</div></div>`).join('')}</div></div>` : ''; }).join('')}`;
}

V_.red = () => {
  if (O.getV() === 'a') return `<div class="empty-state"><i class="fa-solid fa-ban"></i><div><b>No existe hoy en el ERP</b><div class="fine">ver quién trabaja en qué cliente y proyecto en una sola pantalla</div></div></div>${pain([['¿Dónde se concentra el equipo?', 'Hay que sumar por cliente a mano.'], ['¿Qué proyecto no tiene gente?', 'Aparece en listas separadas.'], ['¿Qué habilidad depende de una sola persona?', 'Nadie lo calcula.']])}`;
  const topC = D.CL.map(c => ({ c, n: projs.filter(p => p.ck === ckey(c.n)).reduce((s, p) => s + (inP[p.i] || []).length, 0) })).sort((a, b) => b.n - a.n)[0];
  const vac = projs.filter(p => p.est === 'EN CURSO' && !inP[p.i]).length;
  const one = D.H.filter(h => exp[h.cod].length <= 1).length;
  const tabs = [['cli', 'Clientes y proyectos', 'handshake'], ['sk', 'Habilidades', 'star'], ['ban', 'Gente sin proyecto', 'user-clock']];
  return `<div class="grid g4">${kpi('Cliente que más pesa', `${esc(tc(topC.c.n))} · ${Math.round(topC.n / totalAsg * 100)}%`, `${topC.n} de ${totalAsg} personas asignadas`, topC.n / totalAsg > .4 ? 'bad' : 'ok')}${kpi('Proyectos en curso sin gente', vac, 'Hay trabajo sin personas', vac ? 'bad' : 'ok')}${kpi('Personas sin proyecto', bancaIds.length, 'Hay personas sin trabajo', 'bad')}${kpi('Habilidades en riesgo', one, 'Con 0 o 1 persona que las domine', one ? 'warn' : 'ok')}</div>
  <div class="nx-tabs" role="tablist">${tabs.map(t => `<button role="tab" data-nxtab="${t[0]}" class="${NX.tab === t[0] ? 'on' : ''}"><i class="fa-solid fa-${t[2]}"></i> ${t[1]}</button>`).join('')}</div>
  ${NX.tab === 'sk' ? tabSk() : NX.tab === 'ban' ? tabBanca() : tabCli()}`;
};
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-nxtab]'); if (el) { NX.tab = el.dataset.nxtab; S.nxQ = ''; O.render(true); } });
})();
