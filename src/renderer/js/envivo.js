/* Tu partida actual (timers, Flash, peleas, jugadores) y notas */
// ------------------- En partida -------------------
// ---- Jugadores → Tu partida actual ----
// Lo que antes era la pestaña "En partida": aparece arriba de Jugadores mientras cargas o juegas.
function renderEnVivo() {
  const el = $('#v-envivo'); if (!el || !st.settings) return;
  const lg = st.liveGame; const active = !!(lg || st.scout);
  if (!active) {
    el.innerHTML = `<div class="card fade-in envivo-idle"><div class="row">${U.svg('live', 'width="22"')}<div style="flex:1"><b>Tu partida actual</b><div class="muted small">Cuando cargue tu partida, aquí verás el rango de los 10 jugadores, consejos contra tu rival de línea, a quién priorizar en peleas y los timers. Durante el juego, todo eso también está en el overlay.</div></div><button class="btn sm ghost" id="evTimers">${U.svg('timer', 'width="14"')} Timers manuales</button></div><div id="evManual" style="display:none;margin-top:14px">${timersCard()}</div></div>`;
    $('#evTimers').onclick = () => { const m = $('#evManual'); m.style.display = m.style.display ? '' : 'none'; };
    bindTimers(el); renderTimers();
    return;
  }
  el.innerHTML = `<div class="sect-title" style="margin-top:0"><h2>Tu partida actual</h2><span>${lg ? 'En vivo · ' + U.fmtTime(lg.gameTime) : 'Cargando…'} · también en el overlay</span></div>
  <div id="goalLive"></div>
  <div id="laneSlot"></div>
  <div id="fightSlot">${fightHtml()}</div><div id="scoutSlot" style="margin-bottom:${st.scout ? '16px' : '0'}">${scoutHtml(st.scout)}</div>
  <div class="grid g2" style="margin-bottom:16px">
    <div class="card fade-in">${timersCard()}</div>
    <div class="card fade-in"><h3>Hechizos rivales</h3><div class="muted small" style="margin-bottom:10px">Toca el hechizo cuando el rival lo use (Flash dura 5:00 base; menos si tiene botas de Ionia o Perspicacia cósmica).</div><div id="flash" class="col"></div></div>
  </div>
  <div class="sect-title"><h2>Buscar jugadores</h2><span>Por Riot ID</span></div>`;
  bindTimers(el); renderTimers(); renderFlash(); renderLane(); renderGoalLive();
}
function timersCard() {
  return `<div class="row between"><div><div class="eyebrow">Timers</div><h3 style="margin:0">Objetivos y enfriamientos</h3></div>
      <div class="row"><label class="row small muted" title="Inicia timers de Dragón/Barón/Inhibidor solos con los eventos oficiales de la partida"><span class="switch"><input type="checkbox" id="pAuto" ${st.settings.autoTimers ? 'checked' : ''}><span></span></span> Automáticos</label>
      <label class="row small muted"><span class="switch"><input type="checkbox" id="pSound" ${st.settings.sound ? 'checked' : ''}><span></span></span> Sonido</label>
      <button class="btn sm ghost danger" id="pClear">Limpiar</button></div></div>
    <div class="row" style="margin-top:12px">${PRESETS.map(([l, s, d], i) => `<button class="btn preset" data-preset="${i}"><span>${esc(l)}</span><small>${esc(d)}</small></button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input class="input" id="pLabel" placeholder="Nombre del timer" style="max-width:220px"><input class="input" id="pTime" placeholder="m:ss (ej. 4:30)" style="max-width:140px"><button class="btn gold" id="pAdd">${U.svg('plus', 'width="16"')} Agregar</button></div>
    <div class="timers" id="timers" style="margin-top:14px"></div>`;
}
function bindTimers(el) {
  $$('[data-preset]', el).forEach(b => b.onclick = () => {
    const [label, secs] = PRESETS[+b.dataset.preset];
    if (!secs) { $('#pLabel').value = label; $('#pTime').focus(); return; }
    call('timer:add', { label, seconds: secs, kind: 'objetivo' });
  });
  $('#pAdd').onclick = addCustomTimer;
  $('#pTime').addEventListener('keydown', (e) => { if (e.key === 'Enter') addCustomTimer(); });
  $('#pClear').onclick = () => call('timer:clear');
  $('#pAuto').onchange = (e) => call('settings:set', { autoTimers: e.target.checked });
  $('#pSound').onchange = (e) => call('settings:set', { sound: e.target.checked });
}

// ---- Consejos contra tu rival de línea ----
function laneHtml(l, opts = {}) {
  if (!l || !l.opponent) return '';
  const v = l.verdict || {};
  return `<div class="card fade-in lane-card ${opts.compact ? 'compact' : ''}">
    <div class="lane-head"><div class="lane-art art-fit" style="--art:url('${U.splash(l.opponent.id)}')"></div>
      <div class="lane-who">${l.me ? champIcon(l.me, 'sm') + '<span class="vs">VS</span>' : ''}${champIcon(l.opponent, 'sm')}<div style="min-width:0"><div class="eyebrow">Tu rival de línea${l.role ? ' · ' + esc(U.ROLE_NAMES[l.role] || '') : ''}</div><h3 style="margin:0">${esc(l.opponent.name)}</h3>${l.record ? `<div class="muted small">${esc(l.record.text)}</div>` : ''}</div></div></div>
    <div class="lane-verdict ${esc(v.k || 'even')}">${esc(v.t || '')}</div>
    <ul class="lane-tips">${(l.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
}
function renderLane() { const el = $('#laneSlot'); if (el) el.innerHTML = st.settings && st.settings.laneTips !== false ? laneHtml(st.lane) : ''; }

// ---- Objetivo de esta partida (en vivo) ----
const GOAL_STATE = { good: ['Vas cumpliendo', 'good'], near: ['Muy cerca', 'near'], bad: ['Aún no', 'bad'], wait: ['Aún es pronto', 'wait'] };
function goalChip(goal) {
  if (!goal) return '';
  const p = goal.progress; const s = p ? GOAL_STATE[p.state] || GOAL_STATE.wait : null;
  return `<div class="goal-chip ${s ? s[1] : ''}">${U.svg('target', 'width="18"')}<div style="flex:1;min-width:0"><div class="eyebrow">Objetivo de esta partida</div><b>${esc(goal.text)}</b><div class="muted small">${esc(goal.tip || '')}</div></div>${p ? `<div class="goal-prog"><b>${esc(p.text)}</b><small>${s[0]}</small></div>` : ''}</div>`;
}
function renderGoalLive() { const el = $('#goalLive'); if (!el) return; const g = st.liveGame && st.liveGame.goal; el.innerHTML = g ? goalChip(g) : ''; }

// ---- Campeones → Notas ----
function renderNotas() {
  const el = $('#v-notas'); if (!el || !st.settings) return;
  const role = st.draft.role;
  el.innerHTML = `<div class="card fade-in"><div class="row between"><div><div class="eyebrow">Salen solas en el overlay</div><h3 style="margin:0">Notas por matchup</h3></div></div>
    <div class="muted small" style="margin:6px 0 12px">Escribe lo que aprendiste contra un campeón. Cuando te toque ese rival (en selección o en partida), la nota aparece sola en el overlay.</div>
    <div class="row"><span class="muted small">Contra:</span><button class="btn sm" id="mnEnemy">${mnDraft.enemy ? champIcon(champByIdUI(mnDraft.enemy), 'xs') + ' ' + esc(champByIdUI(mnDraft.enemy).name) : 'Elegir rival'}</button>
      <span class="muted small">Jugando con (opcional):</span><button class="btn sm" id="mnMine">${mnDraft.mine ? champIcon(champByIdUI(mnDraft.mine), 'xs') + ' ' + esc(champByIdUI(mnDraft.mine).name) : 'Cualquier campeón'}</button></div>
    <div class="row" style="margin-top:10px"><input class="input" id="mnText" placeholder="Ej: no pelear nivel 2 · esperar a que gaste la E · comprar armadura pronto" style="flex:1"><button class="btn gold" id="mnAdd">${U.svg('plus', 'width="15"')} Guardar</button></div>
    <div id="mnList" class="grid g2" style="margin-top:14px"></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card fade-in"><h3>Nota rápida (se ve en el overlay)</h3><textarea class="input" id="quickNote" placeholder="Ej: Rival sin Flash · jungla empezó bot · ward en tribush">${esc(st.quickNote)}</textarea></div>
    <div class="card fade-in"><div class="row between"><h3 style="margin:0">Checklist · ${U.ROLE_NAMES[role]}</h3><button class="btn sm ghost" id="pResetChk">Reiniciar</button></div><div id="checklist" style="margin-top:10px"></div></div>
  </div>
  <div class="card fade-in" style="margin-top:16px"><div class="row between"><h3 style="margin:0">Notas guardadas</h3></div>
      <div class="row" style="margin:10px 0"><input class="input" id="nTitle" placeholder="Título (ej. Matchup Yasuo)" style="flex:1"><button class="btn" id="nAdd">${U.svg('plus', 'width="16"')} Guardar</button></div>
      <textarea class="input" id="nText" placeholder="Contenido de la nota" style="min-height:70px"></textarea>
      <div id="notesList" class="col" style="margin-top:12px"></div></div>`;
  let qn; $('#quickNote').addEventListener('input', (e) => { clearTimeout(qn); qn = setTimeout(() => call('quicknote:set', e.target.value), 300); });
  $('#nAdd').onclick = async () => { const t = $('#nTitle').value.trim(); const x = $('#nText').value.trim(); if (!t && !x) return; st.notes.unshift({ id: Date.now(), title: t || 'Nota', text: x, date: Date.now() }); await call('notes:save', st.notes); $('#nTitle').value = ''; $('#nText').value = ''; renderNotes(); U.toast('Nota guardada.'); };
  $('#pResetChk').onclick = () => { st.checks[role] = {}; saveChecks(); renderChecklist(); };
  $('#mnEnemy').onclick = () => openPicker('Campeón rival', (id) => { mnDraft.enemy = id; renderNotas(); }, null, true);
  $('#mnMine').onclick = () => openPicker('Tu campeón (opcional)', (id) => { mnDraft.mine = id; renderNotas(); }, null, true);
  $('#mnAdd').onclick = async () => {
    const text = $('#mnText').value.trim();
    if (!mnDraft.enemy || !text) { U.toast('Elige el rival y escribe la nota.', 'err'); return; }
    st.mnotes = [{ id: Date.now(), enemy: mnDraft.enemy, mine: mnDraft.mine || null, text, date: Date.now() }, ...st.mnotes];
    await call('mnotes:save', st.mnotes); $('#mnText').value = ''; renderMnotes(); U.toast('Nota de matchup guardada.');
  };
  renderChecklist(); renderNotes(); renderMnotes();
}
function addCustomTimer() {
  const label = $('#pLabel').value.trim() || 'Timer';
  const t = $('#pTime').value.trim();
  let secs = 0;
  if (/^\d+:\d{1,2}$/.test(t)) { const [m, s] = t.split(':').map(Number); secs = m * 60 + s; } else if (/^\d+$/.test(t)) secs = Number(t) * 60;
  if (!secs) { U.toast('Escribe el tiempo como m:ss (ej. 4:30) o minutos.', 'err'); return; }
  call('timer:add', { label, seconds: secs, kind: 'manual' }); $('#pLabel').value = ''; $('#pTime').value = '';
}
function renderTimers() {
  const el = $('#timers'); if (!el) return;
  if (!st.timers.length) { el.innerHTML = `<div class="muted small" style="grid-column:1/-1">Sin timers activos. Usa los botones de arriba o activa los automáticos para que Dragón y Barón se cuenten solos al morir.</div>`; return; }
  el.innerHTML = st.timers.map(t => `<div class="timer" data-t="${t.id}"><button class="btn sm ghost x" data-del="${t.id}">${U.svg('x', 'width="12"')}</button><div class="lbl">${esc(t.label)}</div><div class="t">--:--</div><div class="small muted">${t.auto ? 'automático' : t.kind}</div><div class="bar"></div></div>`).join('');
  $$('[data-del]', el).forEach(b => b.onclick = () => call('timer:remove', +b.dataset.del));
  tickTimers();
}
const alerted = {};
function tickTimers() {
  const now = Date.now();
  for (const t of st.timers) {
    const left = (t.endsAt - now) / 1000;
    const node = document.querySelector(`.timer[data-t="${t.id}"]`);
    if (node) {
      node.querySelector('.t').textContent = left > 0 ? U.fmtTime(left) : '¡Listo!';
      node.querySelector('.bar').style.width = Math.max(0, Math.min(100, left / t.total * 100)) + '%';
      node.classList.toggle('soon', left > 0 && left <= 30);
      node.classList.toggle('done', left <= 0);
    }
    if (st.settings && st.settings.sound && !st.overlay.visible) {
      if (left <= 30 && left > 29 && !alerted[t.id + 's']) { alerted[t.id + 's'] = 1; U.beep('soon', st.settings.volume); }
      if (left <= 0 && !alerted[t.id + 'd']) { alerted[t.id + 'd'] = 1; U.beep('done', st.settings.volume); }
    }
  }
  $$('.spell-btn[data-end]').forEach(b => { const left = (+b.dataset.end - now) / 1000; const cd = b.querySelector('.cd'); if (left > 0) cd.textContent = U.fmtTime(left); else { cd.remove(); b.removeAttribute('data-end'); } });
}
function renderFlash() {
  const el = $('#flash'); if (!el) return;
  const lg = st.liveGame;
  let enemies = lg ? lg.players.filter(p => !p.ally) : [];
  if (!enemies.length && st.draft.enemies.some(Boolean) && U.dd && U.dd.spells.SummonerFlash) {
    const f = U.dd.spells.SummonerFlash;
    enemies = st.draft.enemies.filter(Boolean).map(id => { const c = champByIdUI(id); return { champion: c, riotId: 'Del draft', spells: [{ id: f.id, name: f.name, image: f.image, cooldown: f.cooldown }] }; });
  }
  if (!enemies.length) { el.innerHTML = '<div class="muted small">Se llenará al iniciar la partida (o usa los timers de arriba manualmente).</div>'; return; }
  el.innerHTML = enemies.map((p, i) => `<div class="flash-row">${champIcon(p.champion, 'sm')}<div style="flex:1;min-width:0"><b class="ellipsis" style="display:block">${esc(p.champion ? p.champion.name : '?')}</b><span class="muted small ellipsis" style="display:block">${esc(p.riotId || '')}</span></div>
    ${(p.spells || []).filter(Boolean).map((s, j) => `<button class="spell-btn" data-sp="${i}-${j}" title="${esc(s.name)} (${s.cooldown}s)"><img src="${U.spellImg(s.image)}"></button>`).join('')}</div>`).join('');
  $$('[data-sp]', el).forEach(b => b.onclick = () => {
    const [i, j] = b.dataset.sp.split('-').map(Number); const p = enemies[i]; const s = p.spells.filter(Boolean)[j];
    call('timer:add', { label: (p.champion ? p.champion.name : 'Rival') + ' · ' + s.name, seconds: s.cooldown, kind: 'hechizo' });
    b.dataset.end = Date.now() + s.cooldown * 1000; if (!b.querySelector('.cd')) b.insertAdjacentHTML('beforeend', '<span class="cd"></span>');
  });
}
const mnDraft = { enemy: null, mine: null };
function renderMnotes() {
  const el = $('#mnList'); if (!el) return;
  el.innerHTML = (st.mnotes || []).map(n => { const e = champByIdUI(n.enemy); const m = champByIdUI(n.mine); return `<div class="flash-row" style="align-items:flex-start">${champIcon(e, 'sm')}<div style="flex:1;min-width:0"><b>Contra ${esc(e ? e.name : n.enemy)}</b>${m ? `<span class="muted small"> · con ${esc(m.name)}</span>` : ''}<div class="muted small" style="white-space:pre-wrap;margin-top:4px">${esc(n.text)}</div></div><button class="btn sm ghost danger" data-mnd="${n.id}">${U.svg('trash', 'width="13"')}</button></div>`; }).join('') || '<div class="muted small">Aún no hay notas de matchup.</div>';
  $$('[data-mnd]', el).forEach(b => b.onclick = async () => { st.mnotes = st.mnotes.filter(n => String(n.id) !== b.dataset.mnd); await call('mnotes:save', st.mnotes); renderMnotes(); });
}
function saveChecks() { localStorage.setItem('checks', JSON.stringify(st.checks)); }
function renderChecklist() {
  const el = $('#checklist'); if (!el) return; const role = st.draft.role; const done = st.checks[role] || {};
  el.innerHTML = CHECKLIST[role].map((c, i) => `<label class="check ${done[i] ? 'done' : ''}"><input type="checkbox" data-c="${i}" ${done[i] ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('');
  $$('[data-c]', el).forEach(c => c.onchange = () => { st.checks[role] = st.checks[role] || {}; st.checks[role][c.dataset.c] = c.checked; saveChecks(); c.closest('.check').classList.toggle('done', c.checked); });
}
function renderNotes() {
  const el = $('#notesList'); if (!el) return;
  el.innerHTML = st.notes.map(n => `<div class="flash-row" style="align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(n.title)}</b><div class="muted small" style="white-space:pre-wrap;margin-top:4px">${esc(n.text)}</div></div><button class="btn sm ghost" data-ql="${n.id}" title="Usar como nota rápida">${U.svg('send', 'width="13"')}</button><button class="btn sm ghost danger" data-nd="${n.id}">${U.svg('trash', 'width="13"')}</button></div>`).join('') || '<div class="muted small">Aún no hay notas.</div>';
  $$('[data-nd]', el).forEach(b => b.onclick = async () => { st.notes = st.notes.filter(n => String(n.id) !== b.dataset.nd); await call('notes:save', st.notes); renderNotes(); });
  $$('[data-ql]', el).forEach(b => b.onclick = async () => { const n = st.notes.find(x => String(x.id) === b.dataset.ql); st.quickNote = n.title + (n.text ? ': ' + n.text : ''); $('#quickNote').value = st.quickNote; await call('quicknote:set', st.quickNote); U.toast('Nota enviada al overlay.'); });
}
