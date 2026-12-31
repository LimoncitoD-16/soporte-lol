/* Overlay v2: muestra solo lo que sirve en cada momento (selección, carga, partida, muerto),
   secciones plegables, build que avanza contigo y modo mini de una franja. */
const { $, esc, call } = U;
const O = { build: null, timers: [], note: '', settings: null, overlay: {}, lcu: {}, live: null, cs: null, scout: null, draft: null, notes: [], alerted: {}, deadAt: 0 };
let FOLD = {}; try { FOLD = JSON.parse(localStorage.getItem('ovFold') || '{}'); } catch { FOLD = {}; }
const FOLD_DEFAULT = { timers: true, quick: true, runes: false, skill: false };
const isFold = (k) => (k in FOLD ? FOLD[k] : !!FOLD_DEFAULT[k]);
const champ = (id) => U.dd && id && U.dd.champs.find(c => c.id === id);
const cimg = (id, cls = 'icon sm') => { const c = champ(id); return c ? `<img class="${cls}" src="${U.champImg(c.image)}" alt="">` : ''; };
const iimg = (it, cls = '') => it ? `<img class="${cls}" title="${esc(it.name)}" src="${U.itemImg(it.image)}" alt="">` : '';

async function init() {
  const d = await call('app:init');
  U.dd = d.dd; O.build = d.overlayBuild; O.timers = d.timers; O.note = d.quickNote || ''; O.settings = d.settings; O.overlay = d.overlay; O.lcu = d.lcu; O.live = d.liveGame; O.cs = d.champSelect; O.scout = d.scout; O.notes = d.activeNotes || [];
  document.body.classList.toggle('perf', !!d.perf);
  window.lol.on('dd', (dd) => { U.dd = dd; render(); });
  window.lol.on('overlayBuild', (b) => { O.build = b; render(); });
  window.lol.on('timers', (t) => { O.timers = t; render(); });
  window.lol.on('quickNote', (q) => { O.note = q; const n = $('#ovNote'); if (n && document.activeElement !== n) n.value = q; });
  window.lol.on('settings', (s) => { O.settings = s; renderHead(); applyLayout(); render(); });
  window.lol.on('overlayLayout', (l) => { if (O.settings) O.settings.overlayLayout = l; applyLayout(); });
  window.lol.on('perf', (on) => document.body.classList.toggle('perf', !!on));
  window.lol.on('overlayState', (o) => { O.overlay = o; renderHead(); });
  window.lol.on('liveGame', (lg) => { const me = lg && lg.players.find(p => p.isMe); if (me && me.dead && !(O.live && (O.live.players.find(p => p.isMe) || {}).dead)) O.deadAt = Date.now(); if (me && me.dead) { O.respawnEnd = Date.now() + (me.respawn || 0) * 1000; } O.live = lg; render(); });
  window.lol.on('activeNotes', (n) => { O.notes = n || []; render(); });
  window.lol.on('reminder', (r) => showReminder(r));
  window.lol.on('champSelect', (cs) => { O.cs = cs; refreshDraft(); render(); });
  window.lol.on('scout', (sc) => { O.scout = sc; render(); });
  window.lol.on('lane', (l) => { O.lane = l; render(); });
  window.lol.on('goals', (g) => { O.goal = g && g.on ? g.current : null; render(); });
  call('coach:lane').then(l => { O.lane = l; render(); }).catch(() => {});
  call('coach:goals').then(g => { O.goal = g && g.on ? g.current : null; render(); }).catch(() => {});
  window.lol.on('shortcutPressed', ({ name }) => { if (name === 'toggleClickThrough') showReminder({ kind: 'nivel', text: O.overlay.clickThrough ? 'Clics a través: ACTIVADOS (el mouse pasa al juego)' : 'Clics a través: desactivados (puedes usar el panel)' }); });
  window.lol.on('overlayShown', () => { const p = $('#panel'); p.classList.remove('again'); void p.offsetWidth; p.classList.add('again'); });
  $('#ovHide').onclick = () => call('overlay:hide');
  $('#ovSize').onclick = () => { const order = ['compacto', 'normal', 'grande']; const cur = ((O.settings.overlayLayout || {}).size) || 'normal'; call('settings:set', { overlayLayout: { size: order[(order.indexOf(cur) + 1) % 3] } }); };
  $('#ovMini').onclick = () => call('settings:set', { overlayLayout: { mini: !((O.settings.overlayLayout || {}).mini) } });
  $('#ovClick').onclick = () => call('overlay:clickthrough');
  document.body.insertAdjacentHTML('beforeend', '<div class="ct-badge" id="ctBadge"></div>');
  $('#body').addEventListener('click', (e) => {
    const h = e.target.closest('.ov-sh'); if (!h) return;
    const k = h.parentElement.dataset.key; FOLD[k] = !isFold(k); try { localStorage.setItem('ovFold', JSON.stringify(FOLD)); } catch { /* nada */ }
    h.parentElement.classList.toggle('fold', isFold(k));
  });
  refreshDraft(); render(); applyLayout();
  setInterval(tick, 250);
}

function applyLayout() {
  const lay = (O.settings && O.settings.overlayLayout) || {};
  const secs = lay.sections || {};
  document.querySelectorAll('[data-sec]').forEach(el => el.classList.toggle('sec-off', secs[el.dataset.sec] === false));
  document.body.classList.toggle('mini', !!lay.mini);
  $('#ovMini').classList.toggle('on', !!lay.mini);
  $('#ovMini').title = lay.mini ? 'Volver al panel completo' : 'Modo mini';
  fitMini();
}
function renderHead() {
  const ct = O.overlay.clickThrough;
  document.body.classList.toggle('ct', !!ct);
  const k = (O.settings.shortcuts.toggleClickThrough || '').replace('Control', 'Ctrl');
  $('#ovClick').textContent = ct ? '🖱 Juego' : '🖱 Panel';
  $('#ovClick').title = ct ? 'Los clics pasan al juego. Toca para usar el panel.' : 'Puedes usar el panel. Toca para que los clics pasen al juego.';
  $('#ovClick').classList.toggle('on', !!ct);
  $('#ctBadge').textContent = 'Clics a través activos · ' + k + ' para editar';
}

// ---------- ¿En qué momento estamos? ----------
function me() { return O.live && O.live.players.find(p => p.isMe); }
function phase() {
  if (O.cs) return 'seleccion';
  if (O.live) return me() && me().dead ? 'muerto' : 'partida';
  if (O.scout) return 'carga';
  return 'espera';
}
const PHASE_LABEL = { seleccion: 'Selección', carga: 'Cargando', partida: 'En partida', muerto: 'Esperando reaparecer', espera: 'Overlay' };

// ---------- Piezas ----------
function sec(key, secKey, title, summary, body, cls = '') {
  return { key, html: `<div class="ov-sec ${cls} ${isFold(key) ? 'fold' : ''}" data-key="${key}" data-sec="${secKey}"><div class="ov-sh"><h4>${title}</h4>${summary ? `<span class="sum">${summary}</span>` : ''}<span class="chev">▼</span></div><div class="ov-sb">${body}</div></div>` };
}
function buildProgress() {
  const b = O.build; if (!b) return null;
  const m = me();
  const owned = new Set((m ? m.items : []).map(i => String(i.id)));
  const next = b.core.find(i => !owned.has(String(i.id))) || null;
  let swap = null;
  const f = O.live && O.live.fight;
  const fi = f && f.items && f.items.find(x => x.fed);
  if (fi) { const c = fi.items.find(i => !owned.has(String(i.id))); if (c && (!next || String(c.id) !== String(next.id))) swap = { item: c, vs: fi.vs, kda: fi.kda, why: fi.why }; }
  const buy = swap ? swap.item : next;
  const gold = O.live ? O.live.myGold : null;
  return { b, owned, next, swap, buy, gold, done: b.core.filter(i => owned.has(String(i.id))).length };
}
// Lo que de verdad te falta pagar: el precio menos los componentes que ya tienes en el inventario
function remainingCost(it) {
  const all = U.dd && U.dd.items; const total = (all && all[String(it.id)] && all[String(it.id)].gold) || it.gold || 0;
  if (!all) return total;
  const m = me(); const inv = (m ? m.items : []).map(i => String(i.id));
  let paid = 0;
  const walk = (id) => { const x = all[String(id)]; for (const c of (x && x.from) || []) { const k = inv.indexOf(String(c)); if (k >= 0) { inv.splice(k, 1); paid += (all[String(c)] && all[String(c)].gold) || 0; } else walk(c); } };
  walk(it.id);
  return Math.max(0, total - paid);
}
function goldLine(it, gold) {
  if (!it || gold == null) return '';
  const cost = remainingCost(it);
  return gold >= cost ? `<span class="gold ok">¡Ya te alcanza! (${cost})</span>` : `<span class="gold">cuesta ${cost} · te faltan ${cost - gold}</span>`;
}
function secBuild() {
  const p = buildProgress(); if (!p) return null;
  const items = p.b.core.map(i => { const own = p.owned.has(String(i.id)); const nx = p.next && String(p.next.id) === String(i.id); return `<span class="it ${own ? 'own' : ''} ${nx ? 'next' : ''}">${iimg(i)}</span>`; }).join('');
  const body = `<div class="bp">${items}</div>
    ${p.next ? `<div class="small" style="margin-top:6px">Siguiente: <b>${esc(p.next.name)}</b> ${goldLine(p.next, p.gold)}</div>` : `<div class="small" style="margin-top:6px;color:#7ff0bd">Build completa ✓</div>`}
    ${p.swap ? `<div class="swap row" style="gap:6px;flex-wrap:nowrap">${iimg(p.swap.item, 'icon sm')}<span>Cómpralo antes: <b>${esc(p.swap.item.name)}</b> contra ${esc(p.swap.vs)} (${esc(p.swap.kda)}). ${goldLine(p.swap.item, p.gold)}</span></div>` : ''}`;
  return sec('build', 'build', 'Tu build', `${p.done}/${p.b.core.length}`, body, p.swap ? 'key' : '');
}
function secFight(compact) {
  const f = O.live && O.live.fight; if (!f || !f.focus) return null;
  const body = `<div class="ov-dl">${cimg(f.focus.id)}<div style="min-width:0"><div class="ov-big">${esc(f.focus.name)}</div><div class="muted small">${esc(f.focus.why)}</div></div></div>
    ${f.protect ? `<div class="ov-dl">${cimg(f.protect.id)}<div style="min-width:0"><b>Protege a ${esc(f.protect.name)}</b><div class="muted small">${esc(f.protect.why)}</div></div></div>` : ''}
    ${!compact && f.tip ? `<div class="muted small" style="margin-top:6px">${esc(f.tip)}</div>` : ''}`;
  const fed = f.threats.filter(t => t.fed).map(t => t.name).join(', ');
  return sec('fight', 'fight', 'Prioridad', fed ? 'Fed: ' + esc(fed) : '', body, f.threats.some(t => t.fed) ? 'hot' : '');
}
function secTimers() {
  const list = O.timers;
  const body = list.length ? list.map(t => `<div class="ov-timer" data-t="${t.id}"><span class="ellipsis">${esc(t.label)}</span><span class="t">--:--</span><div class="b"></div></div>`).join('') : '<div class="muted small">Sin timers. Los objetivos se cuentan solos.</div>';
  return sec('timers', 'timers', 'Timers', list.length ? list.length + ' activo' + (list.length > 1 ? 's' : '') : '', body);
}
function secSkill() {
  const ns = O.live && O.live.nextSkill; if (!ns) return null;
  const cap = (k) => `<kbd class="cap cap-${k}">${k}</kbd>`;
  const body = `${ns.next ? `<div class="row"><span class="muted small">Sube ahora:</span>${cap(ns.next.key)}<span class="muted small">${esc(ns.next.why)}</span></div>` : '<div class="muted small">Sin puntos por asignar.</div>'}
    <div class="row" style="margin-top:6px"><span class="muted small">Orden:</span>${ns.max.map(cap).join('<span class="arrow2">›</span>')}</div>
    ${ns.easy ? `<div class="muted small" style="margin-top:6px">Combo: ${esc(ns.easy)}</div>` : ''}`;
  return sec('skill', 'skill', 'Habilidad', ns.next ? 'sube ' + ns.next.key : '', body);
}
function secNotes() {
  if (!O.notes || !O.notes.length) return null;
  const body = O.notes.map(n => { const c = champ(n.enemy); return `<div class="row" style="align-items:flex-start;flex-wrap:nowrap;margin-bottom:6px">${c ? `<img class="icon sm" src="${U.champImg(c.image)}">` : ''}<div style="min-width:0"><b class="small">Contra ${esc(c ? c.name : n.enemy)}</b><div class="muted small">${esc(n.text)}</div></div></div>`; }).join('');
  return sec('notes', 'notes', 'Tus notas de matchup', O.notes.length + '', body, 'ov-mnotes');
}
function secQuick() {
  return sec('quick', 'quick', 'Nota rápida', '', `<textarea class="ov-note" id="ovNote" placeholder="Escribe una nota…"></textarea>`);
}
function secChamp() {
  const b = O.build;
  if (!b) return sec('champ', 'champ', 'Campeón', '', `<div class="muted small">Se llena solo al elegir campeón en el cliente, o desde "Builds y runas → Enviar al overlay".</div>`);
  const body = `<div class="ov-champ"><div class="champ"><img src="${U.champImg(b.champion.image)}"></div>
      <div style="min-width:0"><b style="font-size:14px">${esc(b.champion.name)}</b><div class="muted small">${esc(b.roleName)} · ${esc(b.archetypeName)}</div></div>
      <span class="spacer"></span>${b.spells.map(s => `<img class="icon sm" title="${esc(s.name)}" src="${U.spellImg(s.image)}">`).join('')}</div>
    <div class="row between" style="margin-top:8px"><div class="ov-runes"><img class="k" title="${esc(b.runes.keystone.name)}" src="${U.runeImg(b.runes.keystone.icon)}">
      ${b.runes.primary.map(r => `<img title="${esc(r.name)}" src="${U.runeImg(r.icon)}">`).join('')}<span class="sep"></span>${b.runes.secondary.map(r => `<img title="${esc(r.name)}" src="${U.runeImg(r.icon)}">`).join('')}</div>
      <button class="ov-btn" id="ovImp" title="Importar runas al cliente">⇩ Importar</button></div>`;
  return sec('champ', 'champ', 'Tu campeón', esc(b.runes.keystone.name), body);
}
function secDraft() {
  const cs = O.cs; const r = O.draft; if (!cs || !r) return null;
  const line = (x, kind) => champ(x.id) ? `<div class="ov-dl ${kind}">${cimg(x.id)}<div style="min-width:0"><b>${kind === 'ban' ? 'Banea a ' : 'Elige a '}${esc(x.name)}</b><div class="muted small">${esc(x.headline || '')}</div></div></div>` : '';
  const parts = [];
  if (r.bans[0] && !(cs.myBan && cs.myBan.done)) parts.push(line(r.bans[0], 'ban'));
  if (r.picks[0] && !(cs.myPick && cs.myPick.done)) parts.push(line(r.picks[0], 'pick'));
  // De tu pool: contra tu línea / contra su equipo / lo mejor de ambos
  const pp = r.poolPicks;
  if (pp && !(cs.myPick && cs.myPick.done) && (pp.vsLane || pp.vsTeam || pp.both)) {
    const pl = (lbl, x) => x ? `<div class="ov-pp">${cimg(x.id)}<div style="min-width:0"><span class="muted">${lbl}</span> <b>${esc(x.name)}</b><div class="muted small">${esc(x.why)}</div></div></div>` : '';
    parts.push(`<div class="ov-phase" style="margin-top:6px">De tu pool</div>${pl('Línea:', pp.vsLane)}${pl('Equipo:', pp.vsTeam)}${pl('Ambos:', pp.both)}`);
  }
  const b = r.bot;
  if (b && b.partner && b.current) parts.push(`<div class="ov-dl">${cimg(b.partner.id)}<div style="min-width:0"><b>Dupla con ${esc(b.partner.name)}</b><div class="muted small">${esc(b.current.reason || 'Combinación normal, sin sinergia especial.')}</div></div></div>`);
  else if (b && b.partner && b.best && b.best[0]) parts.push(`<div class="ov-dl">${cimg(b.partner.id)}<div style="min-width:0"><b>Con tu ${b.role === 'BOTTOM' ? 'support' : 'ADC'} ${esc(b.partner.name)}: ${esc(b.best.slice(0, 3).map(x => x.name).join(', '))}</b><div class="muted small">${esc(b.best[0].name)}: ${esc(b.best[0].reason)}</div></div></div>`);
  else if (b && b.me && b.forPartner && b.forPartner[0]) parts.push(`<div class="ov-dl">${cimg(b.me.id)}<div style="min-width:0"><b>Dile a tu ${b.role === 'BOTTOM' ? 'support' : 'ADC'}: ${esc(b.forPartner.slice(0, 3).map(x => x.name).join(', '))}</b><div class="muted small">Son los que mejor combinan con tu ${esc(b.me.name)}.</div></div></div>`);
  else if (b && !b.partner && b.duos && b.duos[0] && !(cs.myPick && cs.myPick.done)) parts.push(`<div class="muted small" style="margin-top:6px">Tu ${b.role === 'BOTTOM' ? 'support' : 'ADC'} aún no elige. Duplas fuertes: ${esc(b.duos.slice(0, 3).map(d => d.adc.name + ' + ' + d.sup.name).join(' · '))}</div>`);
  if (!parts.length) return null;
  return sec('draft', 'draft', cs.turn ? '<span class="ov-turn">¡Tu turno!</span>' : 'Draft', '', parts.join(''), cs.turn ? 'key' : '');
}
const TIER_S = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'GM', CHALLENGER: 'Retador' };
function secScout() {
  const sc = O.scout; if (!sc) return null;
  const rank = (p) => p.loading ? '…' : p.hidden ? 'Oculto' : p.rank ? `<b style="color:${(U.TIER_COLOR || {})[p.rank.tier] || '#c8aa6e'}">${TIER_S[p.rank.tier] || p.rank.tier} ${p.rank.division || ''}</b>` : 'Sin rango';
  const note = (p, enemy) => { if (p.loading || p.hidden) return ''; const t = (p.tags || [])[0]; const w = enemy ? (p.weaknesses || [])[0] : (p.strengths || [])[0]; return esc(t ? t.t : w || ''); };
  const row = (p, enemy) => { const c = p.champion && champ(p.champion.id); return `<div class="ov-sc">${c ? `<img class="icon sm" src="${U.champImg(c.image)}">` : '<span class="icon sm"></span>'}<div style="min-width:0;flex:1"><div class="row between" style="flex-wrap:nowrap"><span class="ellipsis small">${esc(c ? c.name : '—')}${p.isMe ? ' (tú)' : ''}</span><span class="small">${rank(p)}</span></div>${note(p, enemy) ? `<div class="muted small ellipsis">${note(p, enemy)}</div>` : ''}</div></div>`; };
  const done = [...sc.allies, ...sc.enemies].filter(p => !p.loading).length;
  return sec('scout', 'scout', 'Jugadores', sc.status === 'listo' ? '' : done + '/10', `<div class="ov-phase">Rivales</div>${sc.enemies.map(p => row(p, true)).join('')}<div class="ov-phase" style="margin-top:8px">Aliados</div>${sc.allies.map(p => row(p, false)).join('')}`);
}
// Objetivo de esta partida (opcional): una franja con tu avance en vivo
function secGoal() {
  const g = (O.live && O.live.goal) || (O.cs && O.cs.goal) || O.goal; if (!g) return null;
  const p = g.progress; const cls = p ? { good: 'ok', near: 'near', bad: 'bad' }[p.state] || '' : '';
  return sec('goal', 'goal', 'Objetivo', p ? `<b class="gl ${cls}">${esc(p.text)}</b>` : '', `<div class="ov-goal ${cls}"><b>🎯 ${esc(g.text)}</b><div class="small muted">${esc(g.tip || '')}</div></div>`);
}
// Tu rival de línea: veredicto + 3 consejos (al cargar y los primeros minutos)
function secRival() {
  const l = O.lane; if (!l || !l.opponent || (O.settings && O.settings.laneTips === false)) return null;
  const c = champ(l.opponent.id);
  const v = l.verdict || {};
  return sec('rival', 'rival', 'Rival de línea', esc(l.opponent.name), `<div class="row" style="gap:8px;flex-wrap:nowrap;margin-bottom:6px">${c ? `<img class="icon sm" src="${U.champImg(c.image)}">` : ''}<div class="small ov-lv ${esc(v.k || 'even')}">${esc(v.t || '')}</div></div><ul class="ov-tips">${(l.tips || []).slice(0, 3).map(t => `<li>${esc(t)}</li>`).join('')}</ul>${l.record ? `<div class="small muted">${esc(l.record.text)}</div>` : ''}`);
}
// Aviso "Comprar ahora": cuando el oro ya alcanza para el siguiente objeto (o el que necesitas contra el que va fed)
function secBuyNow() {
  const p = buildProgress(); if (!p || !p.buy || p.gold == null || !O.live || O.live.gameTime < 90) return null;
  const cost = remainingCost(p.buy); if (p.gold < cost) return null;
  const vs = p.swap ? 'contra ' + esc(p.swap.vs) : O.build && O.build.counter ? 'de tu build contra ' + esc(O.build.counter.opponent.name) : 'de tu build';
  const body = `<div class="row" style="gap:8px;flex-wrap:nowrap">${iimg(p.buy, 'icon')}<div style="min-width:0"><b>${esc(p.buy.name)}</b><div class="small">${vs} · <span class="gold ok">te sobran ${p.gold - cost}</span></div></div></div>`;
  return sec('buy', 'buy', 'Comprar ahora', '', body, 'key');
}
function secDead() {
  const p = buildProgress();
  const body = `<div class="dead"><div class="muted small">Reapareces en</div><div class="t" id="ovRespawn">--</div></div>
    ${p && p.buy ? `<div class="row" style="gap:8px;flex-wrap:nowrap">${iimg(p.buy, 'icon')}<div style="min-width:0"><b>Compra al revivir: ${esc(p.buy.name)}</b><div class="small">${p.swap ? 'Contra ' + esc(p.swap.vs) + ' (' + esc(p.swap.kda) + '). ' : ''}${goldLine(p.buy, p.gold)}</div></div></div>` : ''}`;
  return sec('dead', 'dead', 'Estás muerto', '', body, 'hot');
}

// ---------- Dibujo por momento (solo cambia lo que cambió) ----------
const SHOWN = {}; let ORDER = '';
function render() {
  renderHead();
  const ph = phase();
  let list = [];
  // Con la pantalla de carga activa, los jugadores salen allá (no aquí) para no saturar el overlay
  const scoutHere = O.settings && O.settings.loadingScreen === false;
  if (ph === 'seleccion') list = [secGoal(), secDraft(), secChamp(), secBuild(), secNotes()];
  else if (ph === 'carga') list = [secRival(), scoutHere ? secScout() : null, secGoal(), secChamp(), secNotes()];
  else if (ph === 'muerto') list = [secDead(), secFight(true), secTimers(), secGoal(), secNotes()];
  else if (ph === 'partida') list = [secBuyNow(), secGoal(), O.live.gameTime < 240 ? secRival() : null, secFight(), secBuild(), secSkill(), secTimers(), secNotes(), secQuick()];
  else list = [secChamp(), secTimers(), secQuick()];
  if (scoutHere && O.live && O.live.gameTime < 150 && O.scout && ph === 'partida') list.splice(2, 0, secScout());
  list = list.filter(Boolean);
  const body = $('#body');
  const order = list.map(s => s.key).join(',');
  if (order !== ORDER) { ORDER = order; body.innerHTML = list.map(s => s.html).join(''); list.forEach(s => { SHOWN[s.key] = s.html; }); bindSections(); }
  else for (const s of list) { if (SHOWN[s.key] !== s.html) { const old = body.querySelector(`[data-key="${s.key}"]`); if (old) { old.outerHTML = s.html; SHOWN[s.key] = s.html; bindSections(s.key); } } }
  $('#ovMode').textContent = O.live ? U.fmtTime(O.live.gameTime) + (ph === 'muerto' ? ' · muerto' : '') : PHASE_LABEL[ph];
  $('#ovMode').title = PHASE_LABEL[ph];
  renderMini(ph);
  applyLayout();
  tick();
  fitMini();
}
function bindSections(only) {
  if (!only || only === 'quick') { const n = $('#ovNote'); if (n) { n.value = O.note; let t; n.addEventListener('input', (e) => { O.note = e.target.value; clearTimeout(t); t = setTimeout(() => call('quicknote:set', e.target.value), 300); }); n.addEventListener('click', (e) => e.stopPropagation()); } }
  if (!only || only === 'champ') { const imp = $('#ovImp'); const b = O.build; if (imp && b) imp.onclick = async (e) => { e.stopPropagation(); imp.textContent = '…'; try { await call('import:runes', b); imp.textContent = '✓ Listo'; } catch (er) { imp.textContent = er.status === 'NO_SPACE' ? 'Sin espacio: usa la app' : '✕ ' + (er.message || '').slice(0, 30); } setTimeout(() => { imp.textContent = '⇩ Importar'; }, 3500); }; }
}
// Modo mini: siguiente objeto con su nombre y lo que falta, tu objetivo, tu rival y a quién priorizar.
// Los avisos salen DEBAJO (la ventana crece un momento), así nunca tapan la información.
function renderMini(ph) {
  const el = $('#mini'); if (!el) return;
  const on = (k) => ((O.settings && O.settings.overlayLayout || {}).sections || {})[k] !== false;
  let main = ''; const chips = [];
  if (ph === 'seleccion' && O.draft && on('draft')) {
    const b = O.draft.bans[0]; const p = O.draft.picks[0]; const row = [];
    if (b && !(O.cs.myBan && O.cs.myBan.done)) row.push(`<span class="mk-pick ban">${cimg(b.id, '')}<span><small>Banea</small><b>${esc(b.name)}</b></span></span>`);
    if (p && !(O.cs.myPick && O.cs.myPick.done)) row.push(`<span class="mk-pick">${cimg(p.id, '')}<span><small>${O.cs.turn === 'pick' ? '¡Tu turno! Elige' : 'Elige'}</small><b>${esc(p.name)}</b></span></span>`);
    if (row.length) main = `<div class="mk-main">${row.join('')}</div>`;
  } else if (O.live) {
    const m = me(); const p = buildProgress();
    if (p && p.buy && on('build')) {
      const cost = remainingCost(p.buy); const ok = p.gold != null && p.gold >= cost; const buyOn = ok && on('buy');
      main = `<div class="mk-main ${buyOn ? 'ok' : ''}">${iimg(p.buy)}<span class="mk-t"><small>${m && m.dead ? '<i id="miniDead">Muerto</i>' : p.swap ? 'Contra ' + esc(p.swap.vs) : buyOn ? 'Comprar ahora' : 'Siguiente objeto'}</small><b>${esc(p.buy.name)}</b></span><span class="mk-g ${ok ? 'ok' : ''}">${ok ? '¡Ya!' : `<small>faltan</small>${cost - (p.gold || 0)}`}</span></div>`;
    } else if (p && !p.buy && on('build')) main = '<div class="mk-main"><span class="mk-t"><small>Tu build</small><b>Completa ✓</b></span></div>';
    const g = O.live.goal || O.goal;
    if (g && on('goal')) { const pr = g.progress; const c = pr ? { good: 'ok', near: 'near', bad: 'bad' }[pr.state] || '' : ''; chips.push(`<span class="mk-c ${c}">🎯 ${esc(g.label)}: <b>${esc(pr && pr.value != null ? pr.text : 'aún es pronto')}</b></span>`); }
    const f = O.live.fight; const l = O.lane;
    if (l && l.opponent && on('rival') && O.live.gameTime < 840) chips.push(`<span class="mk-c lane ${l.verdict && l.verdict.k || ''}">${cimg(l.opponent.id, '')}${esc(l.opponent.name)}${l.record ? ` <b>${l.record.wins}-${l.record.games - l.record.wins}</b>` : ''}</span>`);
    if (f && f.focus && on('fight') && O.live.gameTime >= 840) chips.push(`<span class="mk-c">${cimg(f.focus.id, '')}Prioridad: <b>${esc(f.focus.name)}</b></span>`);
  } else if (O.build && on('champ')) main = `<div class="mk-main"><img src="${U.champImg(O.build.champion.image)}" alt=""><span class="mk-t"><small>${ph === 'carga' ? 'Cargando partida' : 'Build lista'}</small><b>${esc(O.build.champion.name)} · ${esc(O.build.archetypeName || '')}</b></span></div>`;
  el.innerHTML = main + (chips.length ? `<div class="mk-chips">${chips.join('')}</div>` : '') || '<div class="mk-idle">Esperando partida…</div>';
}
// El modo mini le dice a la ventana cuánto alto necesita
let miniT = null; let miniLast = 0;
function fitMini() {
  if (!document.body.classList.contains('mini')) { miniLast = 0; return; }
  clearTimeout(miniT);
  miniT = setTimeout(() => {
    const h = $('#head').offsetHeight + $('#mini').offsetHeight + ($('#ovRem') ? $('#ovRem').offsetHeight : 0) + 14;
    if (Math.abs(h - miniLast) > 1) { miniLast = h; call('overlay:miniHeight', h).catch(() => {}); }
  }, 30);
}
// Draft durante la selección
let draftT = null;
function refreshDraft() {
  clearTimeout(draftT);
  if (!O.cs) { O.draft = null; return; }
  draftT = setTimeout(async () => {
    const cs = O.cs; if (!cs) return;
    const role = cs.myRole || (O.settings && O.settings.role) || 'MIDDLE';
    const meC = cs.myChampion ? cs.myChampion.id : null;
    const allies = cs.myTeam.map(p => p.champion && p.champion.id).filter(Boolean);
    const enemies = cs.theirTeam.map(p => p.champion && p.champion.id).filter(Boolean);
    const bans = [...cs.bans.my, ...cs.bans.their].filter(Boolean).map(b => b.id);
    const pr = role === 'BOTTOM' ? 'UTILITY' : role === 'UTILITY' ? 'BOTTOM' : null;
    const pm = pr && cs.myTeam.find(p => !p.isMe && p.role === pr && p.champion);
    try { O.draft = await call('draft:suggest', { role, me: meC, partner: pm ? pm.champion.id : null, allies, enemies, bans }); } catch { O.draft = null; }
    render();
  }, 80);
}
const REM_ICON = { vision: '👁', objetivo: '⏱', oro: '💰', nivel: '★', item: '⚔' };
function showReminder(r) {
  let w = $('#ovRem'); if (!w) { $('#mini').insertAdjacentHTML('afterend', '<div id="ovRem"></div>'); w = $('#ovRem'); }
  const d = document.createElement('div'); d.className = 'ov-rem ' + r.kind; d.innerHTML = `${r.image ? `<img class="ri-img" src="${U.itemImg(r.image)}">` : `<span class="ri">${REM_ICON[r.kind] || '•'}</span>`}<span>${esc(r.text)}</span>`;
  w.appendChild(d); while (w.children.length > 2) w.firstChild.remove(); fitMini();
  if (r.sound && O.settings && O.settings.sound) U.beep('soon', (O.settings.volume || 0.5) * 0.6);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => { d.remove(); fitMini(); }, 400); }, 9000);
}
// Reloj: timers, siguiente objetivo arriba y cuenta de reaparición
function tick() {
  const now = Date.now();
  let soonest = null;
  for (const t of O.timers) {
    const left = (t.endsAt - now) / 1000;
    if (left > 0 && (!soonest || left < soonest.left)) soonest = { t, left };
    const n = document.querySelector(`.ov-timer[data-t="${t.id}"]`);
    if (n) { n.querySelector('.t').textContent = left > 0 ? U.fmtTime(left) : '¡Listo!'; n.querySelector('.b').style.width = Math.max(0, left / t.total * 100) + '%'; n.classList.toggle('soon', left > 0 && left <= 30); n.classList.toggle('done', left <= 0); }
    if (O.settings && O.settings.sound && O.overlay.visible) {
      if (left <= 30 && left > 29 && !O.alerted[t.id + 's']) { O.alerted[t.id + 's'] = 1; U.beep('soon', O.settings.volume); }
      if (left <= 0 && !O.alerted[t.id + 'd']) { O.alerted[t.id + 'd'] = 1; U.beep('done', O.settings.volume); }
    }
  }
  const nx = $('#ovNext'); const label = soonest ? `⏱ ${soonest.t.label.split(' · ')[0]} ${U.fmtTime(soonest.left)}` : '';
  if (nx) { nx.textContent = label; nx.classList.toggle('on', !!soonest); nx.classList.toggle('soon', !!soonest && soonest.left <= 45); }
  const rs = $('#ovRespawn'); if (rs && O.respawnEnd) rs.textContent = Math.max(0, Math.ceil((O.respawnEnd - now) / 1000)) + ' s';
  const md = $('#miniDead'); if (md && O.respawnEnd) md.textContent = 'Revives en ' + Math.max(0, Math.ceil((O.respawnEnd - now) / 1000)) + ' s';
}
init();
