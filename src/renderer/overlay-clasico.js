/* Overlay compacto encima del juego */
const { $, esc, call } = U;
const O = { build: null, timers: [], note: '', settings: null, overlay: {}, lcu: {}, live: null, alerted: {} };

async function init() {
  const d = await call('app:init');
  U.dd = d.dd; O.build = d.overlayBuild; O.timers = d.timers; O.note = d.quickNote || ''; O.settings = d.settings; O.overlay = d.overlay; O.lcu = d.lcu; O.live = d.liveGame; document.body.classList.toggle('perf', !!d.perf); O.notes = d.activeNotes || []; O.scout = d.scout;
  window.lol.on('dd', (dd) => { U.dd = dd; render(); });
  window.lol.on('overlayBuild', (b) => { O.build = b; render(); });
  window.lol.on('timers', (t) => { O.timers = t; renderTimers(); });
  window.lol.on('quickNote', (q) => { O.note = q; const n = $('#ovNote'); if (n && document.activeElement !== n) n.value = q; });
  window.lol.on('settings', (s) => { O.settings = s; renderHead(); applyLayout(); });
  window.lol.on('overlayLayout', (l) => { if (O.settings) O.settings.overlayLayout = l; applyLayout(); });
  window.lol.on('perf', (on) => document.body.classList.toggle('perf', !!on));
  window.lol.on('overlayState', (o) => { O.overlay = o; renderHead(); });
  window.lol.on('liveGame', (lg) => { O.live = lg; paintScout(); paintFight(); $('#ovMode').textContent = lg ? 'En partida · ' + U.fmtTime(lg.gameTime) : 'Overlay'; renderSkill(); });
  window.lol.on('activeNotes', (n) => { O.notes = n || []; renderNotes(); });
  window.lol.on('reminder', (r) => showReminder(r));
  window.lol.on('champSelect', (cs) => { O.cs = cs; refreshDraft(); });
  window.lol.on('scout', (sc) => { O.scout = sc; paintScout(); });
  window.lol.on('shortcutPressed', ({ name }) => { if (name === 'toggleClickThrough') showReminder({ kind: 'nivel', text: O.overlay.clickThrough ? 'Clics a través: ACTIVADOS (el mouse pasa al juego)' : 'Clics a través: desactivados (puedes usar el panel)' }); });
  window.lol.on('overlayShown', () => { const p = $('#panel'); p.classList.remove('again'); void p.offsetWidth; p.classList.add('again'); });
  $('#ovHide').onclick = () => call('overlay:hide');
  const sz = $('#ovSize'); if (sz) sz.onclick = () => { const order = ['compacto', 'normal', 'grande']; const cur = ((O.settings.overlayLayout || {}).size) || 'normal'; call('settings:set', { overlayLayout: { size: order[(order.indexOf(cur) + 1) % 3] } }); };
  $('#ovClick').onclick = () => call('overlay:clickthrough');
  document.body.insertAdjacentHTML('beforeend', '<div class="ct-badge" id="ctBadge"></div>');
  O.cs = d.champSelect; render(); refreshDraft();
  setInterval(tick, 250);
}

function applyLayout() {
  const secs = ((O.settings && O.settings.overlayLayout) || {}).sections || {};
  document.querySelectorAll('[data-sec]').forEach(el => el.classList.toggle('sec-off', secs[el.dataset.sec] === false));
}
function renderHead() {
  const ct = O.overlay.clickThrough;
  document.body.classList.toggle('ct', !!ct);
  const k = (O.settings.shortcuts.toggleClickThrough || '').replace('Control', 'Ctrl');
  $('#ovClick').textContent = ct ? 'Clics: a través' : 'Clics: panel';
  $('#ovClick').classList.toggle('on', !!ct);
  $('#ctBadge').textContent = 'Clics a través activos · ' + k + ' para editar';
}

function render() {
  renderHead();
  const b = O.build;
  const body = $('#body');
  const champSec = b ? `
    <div class="ov-sec" data-sec="champ"><div class="ov-champ"><div class="champ"><img src="${U.champImg(b.champion.image)}"></div>
      <div style="min-width:0"><b style="font-size:14px">${esc(b.champion.name)}</b><div class="muted small">${esc(b.roleName)} · ${esc(b.archetypeName)}</div></div>
      <span class="spacer"></span>${b.spells.map(s => `<img class="icon sm" title="${esc(s.name)}" src="${U.spellImg(s.image)}">`).join('')}</div></div>
    <div class="ov-sec" data-sec="runes"><div class="row between"><h4 style="margin:0">Runas</h4><button class="ov-btn" id="ovImp" title="Importar runas al cliente">⇩ Importar</button></div><div class="ov-runes" style="margin-top:7px">
      <img class="k" title="${esc(b.runes.keystone.name)}" src="${U.runeImg(b.runes.keystone.icon)}">
      ${b.runes.primary.map(r => `<img title="${esc(r.name)}" src="${U.runeImg(r.icon)}">`).join('')}<span class="sep"></span>
      ${b.runes.secondary.map(r => `<img title="${esc(r.name)}" src="${U.runeImg(r.icon)}">`).join('')}</div>
      <div class="muted small" style="margin-top:5px">${esc(b.runes.keystone.name)} · ${esc(b.runes.secondaryTree.name)}</div></div>
    <div class="ov-sec" data-sec="build"><h4>Build</h4><div class="ov-items">${b.start.map(i => `<img title="${esc(i.name)}" src="${U.itemImg(i.image)}" style="opacity:.75">`).join('')}<span style="width:6px"></span>${b.core.map(i => `<img title="${esc(i.name)}" src="${U.itemImg(i.image)}">`).join('')}</div>
      ${b.situational[0] ? `<div class="muted small" style="margin:6px 0 4px">${esc(b.situational[0].why)}</div><div class="ov-items">${b.situational[0].items.map(i => `<img title="${esc(i.name)}" src="${U.itemImg(i.image)}">`).join('')}</div>` : ''}</div>`
    : `<div class="ov-sec" data-sec="champ"><h4>Campeón</h4><div class="muted small">Se llena solo al elegir campeón en el cliente, o desde "Builds y runas → Enviar al overlay".</div></div>`;
  body.innerHTML = `<div class="ov-sec" data-sec="scout" id="ovScout" style="display:none"></div><div class="ov-sec" data-sec="draft" id="ovDraft" style="display:none"></div><div class="ov-sec" data-sec="fight" id="ovFight" style="display:none"></div>` + champSec + `
    <div class="ov-sec ov-mnotes" data-sec="notes" id="ovNotes" style="display:none"></div>
    <div class="ov-sec" data-sec="skill" id="ovSkill" style="display:none"></div>
    <div class="ov-sec" data-sec="timers"><h4>Timers</h4><div id="ovTimers"></div></div>
    <div class="ov-sec" data-sec="quick"><h4>Nota rápida</h4><textarea class="ov-note" id="ovNote" placeholder="Escribe una nota…">${esc(O.note)}</textarea></div>`;
  const imp = $('#ovImp'); if (imp) imp.onclick = async () => { imp.textContent = '…'; try { await call('import:runes', b); imp.textContent = '✓ Listo'; } catch (e) { imp.textContent = e.status === 'NO_SPACE' ? 'Sin espacio: usa la app' : '✕ ' + (e.message || '').slice(0, 30); } setTimeout(() => { imp.textContent = '⇩ Importar'; }, 3500); };
  let t; $('#ovNote').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => call('quicknote:set', e.target.value), 300); });
  renderTimers(); renderSkill(); renderNotes(); paintOvDraft(); paintScout(); paintFight(); applyLayout();
}
// Draft en el overlay: qué banear / elegir durante la selección de campeones
let draftT = null;
function refreshDraft() {
  clearTimeout(draftT);
  if (!O.cs) { O.draft = null; paintOvDraft(); return; }
  draftT = setTimeout(async () => {
    const cs = O.cs; if (!cs) return;
    const role = cs.myRole || (O.settings && O.settings.role) || 'MIDDLE';
    const me = cs.myChampion ? cs.myChampion.id : null;
    const allies = cs.myTeam.map(p => p.champion && p.champion.id).filter(Boolean);
    const enemies = cs.theirTeam.map(p => p.champion && p.champion.id).filter(Boolean);
    const bans = [...cs.bans.my, ...cs.bans.their].filter(Boolean).map(b => b.id);
    try { O.draft = await call('draft:suggest', { role, me, allies, enemies, bans }); } catch { O.draft = null; }
    paintOvDraft();
  }, 300);
}
function paintOvDraft() {
  const el = $('#ovDraft'); if (!el) return;
  const cs = O.cs; const r = O.draft;
  if (!cs || !r) { el.style.display = 'none'; return; }
  const champ = (id) => U.dd && U.dd.champs.find(c => c.id === id);
  const line = (x, kind) => { const c = champ(x.id); return c ? `<div class="ov-dl ${kind}">${`<img class="icon sm" src="${U.champImg(c.image)}">`}<div style="min-width:0"><b>${kind === 'ban' ? 'Banea a ' : 'Elige a '}${esc(x.name)}</b><div class="muted small">${esc(x.headline || '')}</div></div></div>` : ''; };
  const parts = [];
  if (r.bans[0] && !(cs.myBan && cs.myBan.done)) parts.push(line(r.bans[0], 'ban'));
  if (r.picks[0] && !(cs.myPick && cs.myPick.done)) parts.push(line(r.picks[0], 'pick'));
  if (!parts.length) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.innerHTML = `<h4>${cs.turn ? '<span class="ov-turn">¡Tu turno!</span>' : 'Selección de campeones'}</h4>${parts.join('')}`;
}
// Pantalla de carga: rango y lo más importante de cada jugador (se oculta a los 3 min de partida)
const TIER_S = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'GM', CHALLENGER: 'Retador' };
function paintScout() {
  const el = $('#ovScout'); if (!el) return;
  const sc = O.scout;
  if (!sc || (O.live && O.live.gameTime > 180)) { el.style.display = 'none'; return; }
  el.style.display = '';
  const champ = (c) => c && U.dd ? U.dd.champs.find(x => x.id === c.id) : null;
  const rank = (p) => p.loading ? '…' : p.hidden ? 'Oculto' : p.rank ? `<b style="color:${(U.TIER_COLOR || {})[p.rank.tier] || '#c8aa6e'}">${TIER_S[p.rank.tier] || p.rank.tier} ${p.rank.division || ''}</b>` : 'Sin rango';
  const note = (p, enemy) => { if (p.loading || p.hidden) return ''; const t = (p.tags || [])[0]; const w = enemy ? (p.weaknesses || [])[0] : (p.strengths || [])[0]; return esc(t ? t.t : w || ''); };
  const row = (p, enemy) => { const c = champ(p.champion); return `<div class="ov-sc">${c ? `<img class="icon sm" src="${U.champImg(c.image)}">` : '<span class="icon sm"></span>'}<div style="min-width:0;flex:1"><div class="row between" style="flex-wrap:nowrap"><span class="ellipsis small">${esc(c ? c.name : '—')}${p.isMe ? ' (tú)' : ''}</span><span class="small">${rank(p)}</span></div>${note(p, enemy) ? `<div class="muted small ellipsis">${note(p, enemy)}</div>` : ''}</div></div>`; };
  el.innerHTML = `<h4>Rivales</h4>${sc.enemies.map(p => row(p, true)).join('')}<h4 style="margin-top:8px">Aliados</h4>${sc.allies.map(p => row(p, false)).join('')}`;
}
// Peleas: a quién atacar, a quién proteger y qué comprar contra el que va fed
function paintFight() {
  const el = $('#ovFight'); if (!el) return;
  const f = O.live && O.live.fight;
  if (!f || !f.focus) { el.style.display = 'none'; return; }
  el.style.display = '';
  const champ = (id) => U.dd && U.dd.champs.find(c => c.id === id);
  const ic = (id) => { const c = champ(id); return c ? `<img class="icon sm" src="${U.champImg(c.image)}">` : ''; };
  const it = f.items && f.items[0];
  el.innerHTML = `<h4>Peleas en equipo</h4>
    <div class="ov-dl">${ic(f.focus.id)}<div style="min-width:0"><b>Prioridad: ${esc(f.focus.name)}</b><div class="muted small">${esc(f.focus.why)}</div></div></div>
    ${f.protect ? `<div class="ov-dl">${ic(f.protect.id)}<div style="min-width:0"><b>Protege a ${esc(f.protect.name)}</b><div class="muted small">${esc(f.protect.why)}</div></div></div>` : ''}
    ${it ? `<div class="ov-buy"><div class="small"><b>Compra contra ${esc(it.vs)}</b> <span class="muted">(${esc(it.kda)})</span></div><div class="row" style="gap:5px;margin-top:4px">${it.items.map(i => `<img class="icon sm" title="${esc(i.name)}" src="${U.itemImg(i.image)}">`).join('')}<span class="muted small ellipsis">${esc(it.items[0].name)}</span></div></div>` : ''}`;
}
function renderNotes() {
  const el = $('#ovNotes'); if (!el) return;
  if (!O.notes || !O.notes.length) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.innerHTML = '<h4>Tus notas de matchup</h4>' + O.notes.map(n => { const c = U.dd && U.dd.champs.find(x => x.id === n.enemy); return `<div class="row" style="align-items:flex-start;flex-wrap:nowrap;margin-bottom:6px">${c ? `<img class="icon sm" src="${U.champImg(c.image)}">` : ''}<div style="min-width:0"><b class="small">Contra ${esc(c ? c.name : n.enemy)}</b><div class="muted small">${esc(n.text)}</div></div></div>`; }).join('');
}
const REM_ICON = { vision: '👁', objetivo: '⏱', oro: '💰', nivel: '★', item: '⚔' };
function showReminder(r) {
  let w = $('#ovRem'); if (!w) { document.querySelector('.panel').insertAdjacentHTML('afterbegin', '<div id="ovRem"></div>'); w = $('#ovRem'); }
  const d = document.createElement('div'); d.className = 'ov-rem ' + r.kind; d.innerHTML = `${r.image ? `<img class="ri-img" src="${U.itemImg(r.image)}">` : `<span class="ri">${REM_ICON[r.kind] || '•'}</span>`}<span>${esc(r.text)}</span>`;
  w.appendChild(d);
  if (r.sound && O.settings && O.settings.sound) U.beep('soon', (O.settings.volume || 0.5) * 0.6);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 9000);
}
function renderSkill() {
  const el = $('#ovSkill'); if (!el) return;
  const ns = O.live && O.live.nextSkill;
  if (!ns) { el.style.display = 'none'; return; }
  el.style.display = '';
  const cap = (k) => `<kbd class="cap cap-${k}">${k}</kbd>`;
  el.innerHTML = `<h4>Habilidades</h4>${ns.next ? `<div class="row"><span class="muted small">Sube ahora:</span>${cap(ns.next.key)}<span class="muted small">${esc(ns.next.why)}</span></div>` : '<div class="muted small">Sin puntos por asignar.</div>'}
    <div class="row" style="margin-top:6px"><span class="muted small">Orden:</span>${ns.max.map(cap).join('<span class="arrow2">›</span>')}</div>
    ${ns.notes && ns.notes[0] ? `<div class="muted small" style="margin-top:6px">${esc(ns.notes[0])}</div>` : ''}
    ${ns.easy ? `<div class="muted small" style="margin-top:6px">Combo: ${esc(ns.easy)}</div>` : ''}`;
}
function renderTimers() {
  const el = $('#ovTimers'); if (!el) return;
  el.innerHTML = O.timers.length ? O.timers.map(t => `<div class="ov-timer" data-t="${t.id}"><span class="ellipsis">${esc(t.label)}</span><span class="t">--:--</span><div class="b"></div></div>`).join('') : '<div class="muted small">Sin timers. Dragón y Barón se cuentan solos al morir.</div>';
  tick();
}
function tick() {
  const now = Date.now();
  for (const t of O.timers) {
    const left = (t.endsAt - now) / 1000;
    const n = document.querySelector(`.ov-timer[data-t="${t.id}"]`);
    if (n) { n.querySelector('.t').textContent = left > 0 ? U.fmtTime(left) : '¡Listo!'; n.querySelector('.b').style.width = Math.max(0, left / t.total * 100) + '%'; n.classList.toggle('soon', left > 0 && left <= 30); n.classList.toggle('done', left <= 0); }
    if (O.settings && O.settings.sound && O.overlay.visible) {
      if (left <= 30 && left > 29 && !O.alerted[t.id + 's']) { O.alerted[t.id + 's'] = 1; U.beep('soon', O.settings.volume); }
      if (left <= 0 && !O.alerted[t.id + 'd']) { O.alerted[t.id + 'd'] = 1; U.beep('done', O.settings.volume); }
    }
  }
}
init();
