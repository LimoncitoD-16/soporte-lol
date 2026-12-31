/* Draft (selección de campeones) */
// ------------------- Draft -------------------
function syncDraftFromClient() {
  const cs = st.champSelect; if (!cs) return;
  const mine = cs.myTeam.find(p => p.isMe);
  if (mine && mine.role && ROLES.includes(mine.role)) st.draft.role = mine.role;
  st.draft.me = mine && mine.champion ? mine.champion.id : null;  // sin hover = aún no eliges
  const allies = cs.myTeam.filter(p => !p.isMe).map(p => p.champion ? p.champion.id : null);
  st.draft.allies = [0, 1, 2, 3].map(i => allies[i] || null);
  st.draft.enemies = [0, 1, 2, 3, 4].map(i => (cs.theirTeam[i] && cs.theirTeam[i].champion) ? cs.theirTeam[i].champion.id : null);
  st.draft.bans = [...cs.bans.my, ...cs.bans.their].filter(Boolean).map(b => b.id);
  const sig = JSON.stringify([st.draft.role, st.draft.me, st.draft.allies, st.draft.enemies, st.draft.bans]);
  if (sig === st.draft._sig) { if (st.draft.result) paintDraft(st.draft.result); return; }
  st.draft._sig = sig;
  if (current === 'draft') renderDraft();
  runDraft();
}
const VERDICT = { mejor: ['Mejor opción', 'v-best'], muy: ['Muy recomendado', 'v-good'], buena: ['Buena opción', 'v-ok'], situacional: ['Situacional', 'v-meh'] };
const PRIO = { alta: ['Prioridad alta', 'p-high'], media: ['Prioridad media', 'p-mid'], opcional: ['Opcional', 'p-low'] };
const LANE_V = { ventaja: ['Ganas la línea', 'lv-win'], parejo: ['Línea pareja', 'lv-even'], desventaja: ['Línea difícil', 'lv-lose'] };
function renderDraft() {
  const el = $('#v-draft'); if (!el) return;
  const D = st.draft; D.filter = D.filter || 'todas';
  const cs = st.champSelect;
  el.innerHTML = `
  <div class="card fade-in now-card" id="dNow"><div class="skeleton" style="height:90px"></div></div>
  <div class="card fade-in" style="margin-top:14px;padding:14px 18px">
    <div class="row between">
      <div class="row"><span class="muted small">Tu rol:</span><div class="chips">${ROLES.map(r => `<button class="chip sm ${D.role === r ? 'on' : ''}" data-role="${r}">${U.ROLE_ICON[r]} ${U.ROLE_NAMES[r]}</button>`).join('')}</div></div>
      <label class="row small muted" title="Llena todo automáticamente desde el cliente de LoL"><span class="switch"><input type="checkbox" id="dSync" ${D.sync ? 'checked' : ''}><span></span></span> Usar datos del cliente</label>
    </div>
    <div id="dNeeds"></div>
  </div>
  <div class="grid g2 draft-cols" style="margin-top:14px">
    <div class="card"><div class="row between"><div><div class="eyebrow">1 · Bans</div><h3 style="margin:0">A quién banear</h3></div><span class="muted small" id="dProtect"></span></div>
      <div id="dBans" class="col" style="margin-top:12px"><div class="skeleton"></div><div class="skeleton"></div></div></div>
    <div class="card"><div class="row between"><div><div class="eyebrow">2 · Picks</div><h3 style="margin:0">Qué elegir</h3></div>
      <div class="chips">${[['todas', 'Todos'], ['mios', 'Mis campeones'], ['counter', 'Counters']].map(([k, t]) => `<button class="chip sm ${D.filter === k ? 'on' : ''}" data-filter="${k}">${t}</button>`).join('')}</div></div>
      <div id="dPicks" class="col" style="margin-top:12px"><div class="skeleton"></div><div class="skeleton"></div></div></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card" id="dBot" style="${['BOTTOM', 'UTILITY'].includes(D.role) ? '' : 'display:none'}"></div>
    <div class="card" id="dSpells"></div>
  </div>
  <details class="card fade-in" style="margin-top:14px" ${cs || D.enemies.some(Boolean) ? '' : 'open'}>
    <summary class="row between" style="cursor:pointer"><b>Equipos y bans ${cs ? '<span class="tag teal">En vivo desde el cliente</span>' : '<span class="muted small">(toca un espacio para llenarlo a mano)</span>'}</b><span class="muted small" id="dComp"></span></summary>
    <div style="margin-top:10px">${favRow(D.role, 'draft')}</div>
    <div class="draft-board" style="margin-top:12px">
      <div class="team ally">
        <div class="slot me" data-slot="me">${champIcon(champByIdUI(D.me), 'sm')}<div class="name">${D.me ? esc(champByIdUI(D.me).name) : 'Tú (opcional)'}</div><span class="tag" style="margin-left:auto">${U.ROLE_NAMES[D.role]}</span></div>
        ${D.allies.map((id, i) => `<div class="slot" data-slot="a${i}">${champIcon(champByIdUI(id), 'sm')}<div class="name">${id ? esc(champByIdUI(id).name) : '<span class="muted">Aliado ' + (i + 1) + '</span>'}</div></div>`).join('')}
      </div>
      <div class="vs">VS</div>
      <div class="team enemy">
        ${D.enemies.map((id, i) => `<div class="slot" data-slot="e${i}">${champIcon(champByIdUI(id), 'sm')}<div class="name">${id ? esc(champByIdUI(id).name) : '<span class="muted">Rival ' + (i + 1) + '</span>'}</div></div>`).join('')}
      </div>
    </div>
    <div class="row" style="margin-top:14px"><span class="muted small">Baneados:</span>${D.bans.map((id, i) => `<span data-ban="${i}" style="cursor:pointer" title="Quitar">${champIcon(champByIdUI(id), 'xs banned')}</span>`).join('')}<button class="btn sm" id="dAddBan">${U.svg('plus', 'width="14"')} Agregar ban</button><span class="spacer"></span><button class="btn sm ghost danger" id="dClear">Limpiar todo</button></div>
    <div class="muted small" style="margin-top:12px;line-height:1.55">Cómo se decide: los counters de tu campeón (matchups clásicos de la comunidad), contra quién has perdido, los bans más populares de tu rol, lo que le falta a tu equipo (AD/AP, tanque, iniciación), lo que tú juegas y Mis campeones. Riot no publica winrates oficiales, así que tómalo como guía.</div>
  </details>`;
  $('#dSync').onchange = (e) => { D.sync = e.target.checked; if (D.sync) syncDraftFromClient(); };
  bindFavRow(el, D.role, (id) => { if (id) openBuild(id); else { renderDraft(); runDraft(); } });
  $$('[data-role]', el).forEach(b => b.onclick = () => { D.role = b.dataset.role; call('settings:set', { role: D.role }); renderDraft(); runDraft(); });
  $$('[data-filter]', el).forEach(b => b.onclick = () => { D.filter = b.dataset.filter; $$('[data-filter]', el).forEach(x => x.classList.toggle('on', x === b)); if (D.result) paintDraft(D.result); });
  $$('[data-slot]', el).forEach(s => s.onclick = () => {
    const k = s.dataset.slot;
    const set = (id) => { if (k === 'me') D.me = id; else if (k[0] === 'a') D.allies[+k.slice(1)] = id; else D.enemies[+k.slice(1)] = id; D.sync = false; renderDraft(); runDraft(); };
    openPicker(k === 'me' ? 'Tu campeón' : k[0] === 'a' ? 'Campeón aliado' : 'Campeón rival', set, k === 'me' ? D.role : null);
  });
  $$('[data-ban]', el).forEach(b => b.onclick = () => { D.bans.splice(+b.dataset.ban, 1); renderDraft(); runDraft(); });
  $('#dAddBan').onclick = () => openPicker('Campeón baneado', (id) => { if (id && !D.bans.includes(id)) D.bans.push(id); renderDraft(); runDraft(); }, null, false);
  $('#dClear').onclick = () => { Object.assign(D, { me: null, allies: [null, null, null, null], enemies: [null, null, null, null, null], bans: [], sync: false }); renderDraft(); runDraft(); };
  if (D.result) paintDraft(D.result); else paintNow(null);
}
function homeDraftHint() {
  const r = st.draft.result; const cs = st.champSelect; if (!r || !cs) return '';
  const ban = r.bans[0]; const pick = r.picks[0];
  const parts = [];
  if (ban && !(cs.myBan && cs.myBan.done)) parts.push(`<span class="row">${champIcon(champByIdUI(ban.id), 'xs banned')}<span>Banea a <b>${esc(ban.name)}</b></span></span>`);
  if (pick && !(cs.myPick && cs.myPick.done)) parts.push(`<span class="row">${champIcon(champByIdUI(pick.id), 'xs')}<span>Elige a <b>${esc(pick.name)}</b></span></span>`);
  return parts.length ? `<div class="row small" style="margin-top:12px;gap:18px">${cs.turn ? '<span class="vpill v-best">¡Es tu turno!</span>' : ''}${parts.join('')}</div>` : '';
}
function openBuild(id) { st.build.champ = id; st.build.role = st.draft.role; st.build.style = null; go('builds'); loadBuild(); }
let draftTimer = null;
function runDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(async () => {
    if (!U.dd || !U.dd.version) return;
    const D = st.draft;
    try {
      const allies = [D.me, ...D.allies].filter(Boolean);
      const pr = D.role === 'BOTTOM' ? 'UTILITY' : D.role === 'UTILITY' ? 'BOTTOM' : null;
      const pm = pr && st.champSelect && st.champSelect.myTeam.find(p => !p.isMe && p.role === pr && p.champion);
      const r = await call('draft:suggest', { role: D.role, me: D.me, partner: pm ? pm.champion.id : null, allies, enemies: D.enemies.filter(Boolean), bans: D.bans });
      D.result = r; paintDraft(r); renderHome();
    } catch (e) { const p = $('#dPicks'); if (p) p.innerHTML = `<div class="banner err">${esc(e.message)}</div>`; }
  }, 60);
}
async function csHover(type, id, btn) {
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  try { const msg = await call('cs:hover', { type, champ: id }); U.toast(esc(msg)); }
  catch (e) { U.toast(esc(e.message), 'err'); }
  if (btn) { btn.disabled = false; btn.innerHTML = old; }
}
function inCS() { return !!st.champSelect; }
// Tarjeta "Ahora": una sola instrucción clara según el momento de la selección
// Sinergia ADC + support siempre a la vista en la tarjeta "Ahora"
// Lo mejor de TU pool: contra tu línea, contra su equipo y para ambas
function poolPicksHtml(pp) {
  if (!pp || !(pp.vsLane || pp.vsTeam || pp.both)) return '';
  const cell = (label, icon, x) => x ? `<button class="pp-cell" data-bpk="${x.id}" title="${esc(x.mine)}"><div class="eyebrow">${U.svg(icon, 'width="12"')} ${label}</div><div class="row" style="gap:8px;flex-wrap:nowrap">${champIcon(champByIdUI(x.id), 'sm')}<div style="min-width:0"><b>${esc(x.name)}</b><small>${esc(x.why)}</small></div></div></button>` : `<div class="pp-cell empty"><div class="eyebrow">${label}</div><small class="muted">${label.includes('línea') ? 'Aún no se ve tu rival' : 'Aún no hay rivales'}</small></div>`;
  return `<div class="pp"><div class="pp-h"><b>De tu pool</b><span class="muted small">${pp.size} campeones que juegas${pp.lane ? ' · tu rival: ' + esc(pp.lane.name) : ''}</span></div>
    <div class="pp-grid">${cell('Contra tu línea', 'sword', pp.vsLane)}${cell('Contra su equipo', 'users', pp.vsTeam)}${cell('Lo mejor de ambos', 'spark', pp.both)}</div></div>`;
}
function botLine(r) {
  const b = r && r.bot; if (!b) return '';
  const other = b.role === 'BOTTOM' ? 'support' : 'ADC';
  const ci = (id) => champIcon(champByIdUI(id), 'xs');
  const chips = (list, attr) => list.slice(0, 3).map(x => `<button class="alt" ${attr}="${x.id}" title="${esc(x.reason)}">${ci(x.id)}${esc(x.name)}</button>`).join('');
  if (b.partner && b.current) return `<div class="syn ${b.current.score >= 2 ? 'good' : b.current.score <= 0 ? 'bad' : ''}">${ci(b.partner.id)}<div><b>Tu dupla: ${esc(b.current.me)} + ${esc(b.partner.name)}</b><div class="small">${esc(b.current.reason || 'Combinación normal, sin sinergia especial.')}</div></div></div>`;
  if (b.partner && b.best && b.best.length) return `<div class="syn good">${ci(b.partner.id)}<div style="min-width:0"><b>Tu ${other} eligió a ${esc(b.partner.name)}. Tus 3 mejores opciones:</b><div class="row small" style="gap:6px;margin-top:4px">${chips(b.best, 'data-bpk')}</div><div class="small muted" style="margin-top:3px">${esc(b.best[0].name)}: ${esc(b.best[0].reason)}</div></div></div>`;
  if (b.me && b.forPartner && b.forPartner.length) return `<div class="syn good">${ci(b.me.id)}<div style="min-width:0"><b>Con tu ${esc(b.me.name)}, dile a tu ${other} que elija:</b><div class="row small" style="gap:6px;margin-top:4px">${b.forPartner.map(x => `<span class="alt" title="${esc(x.reason)}">${ci(x.id)}${esc(x.name)}</span>`).join('')}<button class="btn sm ghost" data-copysyn>${U.svg('copy', 'width="13"')} Copiar para el chat</button></div><div class="small muted" style="margin-top:3px">${esc(b.forPartner[0].name)}: ${esc(b.forPartner[0].reason)}</div></div></div>`;
  if (!b.partner && b.duos && b.duos.length) return `<div class="syn">${U.svg('users', 'width="18"')}<div style="min-width:0"><b>Tu ${other} aún no elige. 3 duplas fuertes:</b><div class="row small" style="gap:6px;margin-top:4px">${b.duos.slice(0, 3).map(d => `<button class="alt" data-bpk="${b.role === 'BOTTOM' ? d.adc.id : d.sup.id}" title="${esc(d.reason)}">${ci(d.adc.id)}${ci(d.sup.id)}${esc(d.adc.name + ' + ' + d.sup.name)}</button>`).join('')}</div></div></div>`;
  return '';
}
// Texto listo para pegar en el chat de la selección
function synChatText(b) {
  const other = b.role === 'BOTTOM' ? 'supp' : 'adc';
  return `${other}, con mi ${b.me.name} van muy bien: ${b.forPartner.map(x => x.name).join(', ')}`;
}
function copySyn(r, btn) {
  const b = r && r.bot; if (!b || !b.forPartner) return;
  const t = synChatText(b);
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => U.toast('Copiado: "' + esc(t) + '". Pégalo en el chat con Ctrl+V.')).catch(() => U.toast(esc(t)));
}
function paintNow(r) {
  const el = $('#dNow'); if (!el) return;
  const cs = st.champSelect; const D = st.draft;
  const ban = r && r.bans[0]; const pick = r && r.picks.find(p => !(cs && cs.myPick && cs.myPick.done));
  const bigChamp = (x, kind) => {
    const c = champByIdUI(x.id); if (!c) return '';
    const label = kind === 'ban' ? PRIO[x.priority] : VERDICT[x.verdict];
    const alts = (kind === 'ban' ? r.bans : r.picks).slice(1, 4);
    return `<div class="now-main">${champIcon(c, 'lg' + (kind === 'ban' ? ' banned-soft' : ''))}
      <div style="min-width:0;flex:1"><div class="row"><b class="now-name">${esc(x.name)}</b><span class="vpill ${label[1]}">${label[0]}</span></div>
      <div class="now-why">${esc(x.headline || (x.why || [])[0] || '')}</div>
      ${alts.length ? `<div class="row small muted" style="margin-top:6px">Otras opciones: ${alts.map(a => `<button class="alt" data-alt="${a.id}" data-kind="${kind}" title="${esc(a.headline || '')}">${champIcon(champByIdUI(a.id), 'xs')}${esc(a.name)}</button>`).join('')}</div>` : ''}</div>
      <div class="col" style="gap:6px;align-items:stretch">${cs ? `<button class="btn gold" data-now="${kind}" data-id="${x.id}">${kind === 'ban' ? 'Marcar ban en LoL' : cs.phase === 'PLANNING' ? 'Declarar en LoL' : 'Marcar en LoL'}</button>` : ''}${kind === 'pick' ? `<button class="btn sm" data-nbuild="${x.id}">Ver build</button>` : ''}</div></div>`;
  };
  let eyebrow, title, body = '';
  if (!r) { el.innerHTML = '<div class="eyebrow">Ahora</div><h2 style="margin:0">Calculando recomendaciones…</h2>'; return; }
  if (cs && cs.myPick && cs.myPick.done && cs.myChampion) {
    eyebrow = 'Listo'; title = 'Elegiste a ' + esc(cs.myChampion.name);
    body = `<div class="row" style="margin-top:8px">${champIcon(champByIdUI(cs.myChampion.id), 'lg')}<div class="muted" style="flex:1">${r.lane ? 'Tu rival de línea: <b>' + esc(r.lane.name) + '</b>. ' : ''}Revisa la build y las runas; puedes importarlas al cliente con un clic.</div><button class="btn gold" data-nbuild="${cs.myChampion.id}">Ver build y runas</button></div><div id="dLane"></div>`;
    if (r.lane && r.lane.id && st.settings.laneTips !== false) { const key = cs.myChampion.id + ':' + r.lane.id; if (st._dLaneKey !== key) { st._dLaneKey = key; st._dLane = null; call('coach:lane', { me: cs.myChampion.id, opp: r.lane.id }).then(l => { st._dLane = l; const d = $('#dLane'); if (d) d.innerHTML = laneHtml(l, { compact: true }); }).catch(() => {}); } }
  } else if (cs && cs.turn === 'ban' && ban) { eyebrow = '¡Es tu turno!'; title = 'Banea a…'; body = bigChamp(ban, 'ban'); }
  else if (cs && cs.turn === 'pick' && pick) { eyebrow = '¡Es tu turno!'; title = 'Elige a…'; body = bigChamp(pick, 'pick'); }
  else if (cs && cs.phase === 'PLANNING' && pick) { eyebrow = 'Fase de declaración'; title = 'Declara tu campeón'; body = bigChamp(pick, 'pick'); }
  else if (cs) {
    eyebrow = 'Selección en curso'; title = cs.myBan && !cs.myBan.done ? 'Esperando tu turno de banear' : 'Esperando tu turno de elegir';
    body = `<div class="now-split">${ban && !(cs.myBan && cs.myBan.done) ? `<div><div class="muted small">Cuando te toque banear</div>${bigChamp(ban, 'ban')}</div>` : ''}${pick ? `<div><div class="muted small">Cuando te toque elegir</div>${bigChamp(pick, 'pick')}</div>` : ''}</div>`;
  } else {
    eyebrow = 'Resumen rápido'; title = 'Lo más recomendado para ' + esc(U.ROLE_NAMES[D.role]);
    body = `<div class="now-split">${ban ? `<div><div class="muted small">Ban</div>${bigChamp(ban, 'ban')}</div>` : ''}${pick ? `<div><div class="muted small">Pick</div>${bigChamp(pick, 'pick')}</div>` : ''}</div>
      <div class="muted small" style="margin-top:8px">Cuando entres a la selección de campeones esto se actualiza solo y te dice qué hacer en cada turno.</div>`;
  }
  const warn = cs && cs.poolWarn && cs.myChampion && !(cs.myPick && cs.myPick.done) ? `<div class="banner warn pool-warn">${U.svg('warn')}<div style="flex:1"><b>Ojo con ${esc(cs.myChampion.name)}:</b> llevas ${cs.poolWarn.wins}-${cs.poolWarn.games - cs.poolWarn.wins} con él (${Math.round(cs.poolWarn.wr * 100)}%).${cs.poolWarn.alts.length ? ' De tu pool te va mejor: ' + cs.poolWarn.alts.map(a => `<button class="alt" data-alt="${a.id}" data-kind="pick">${champIcon(a, 'xs')}${esc(a.name)}</button>`).join('') : ''}</div></div>` : '';
  const goal = cs && cs.goal ? goalChip(cs.goal) : '';
  const pp = !(cs && cs.myPick && cs.myPick.done) ? poolPicksHtml(r.poolPicks) : '';
  el.innerHTML = `<div class="eyebrow">${eyebrow}</div><h2 style="margin:0 0 6px">${title}</h2>${warn}${body}${pp}${botLine(r)}${goal ? '<div style="margin-top:12px">' + goal + '</div>' : ''}`;
  if (st._dLane && cs && cs.myPick && cs.myPick.done) { const d = $('#dLane'); if (d) d.innerHTML = laneHtml(st._dLane, { compact: true }); }
  $$('[data-bpk]', el).forEach(b => b.onclick = () => { if (inCS()) csHover('pick', b.dataset.bpk, b); else openBuild(b.dataset.bpk); });
  $$('[data-copysyn]', el).forEach(b => b.onclick = () => copySyn(r, b));
  $$('[data-now]', el).forEach(b => b.onclick = () => csHover(b.dataset.now, b.dataset.id, b));
  $$('[data-nbuild]', el).forEach(b => b.onclick = () => openBuild(b.dataset.nbuild));
  $$('[data-alt]', el).forEach(b => b.onclick = () => { if (inCS()) csHover(b.dataset.kind, b.dataset.alt, null); else if (b.dataset.kind === 'pick') openBuild(b.dataset.alt); });
}
const SPELL_PRESETS = {
  TOP: ['SummonerTeleport', 'SummonerDot', 'SummonerHaste', 'SummonerExhaust'],
  JUNGLE: ['SummonerSmite'],
  MIDDLE: ['SummonerDot', 'SummonerTeleport', 'SummonerBarrier', 'SummonerBoost'],
  BOTTOM: ['SummonerHeal', 'SummonerBarrier', 'SummonerBoost', 'SummonerHaste'],
  UTILITY: ['SummonerDot', 'SummonerExhaust', 'SummonerHeal', 'SummonerBarrier']
};
const SPELL_WHY = { SummonerTeleport: 'volver rápido a la línea', SummonerDot: 'matar antes y cortar curas', SummonerHaste: 'correr y perseguir', SummonerExhaust: 'frenar a un asesino', SummonerSmite: 'obligatorio en jungla', SummonerBarrier: 'sobrevivir a una ráfaga', SummonerBoost: 'quitarte el control', SummonerHeal: 'curarte a ti y a tu pareja' };
let spellPick = [];
function paintSpells() {
  const el = $('#dSpells'); if (!el || !U.dd) return;
  const cs = st.champSelect; const D = st.draft; const sp = U.dd.spells || {};
  const ob = st.overlayBuild && cs && cs.myChampion && st.overlayBuild.champion.id === cs.myChampion.id ? st.overlayBuild : null;
  const img = (id, cls = '') => sp[id] ? `<img class="icon ${cls}" src="${U.spellImg(sp[id].image)}" alt="">` : '';
  const nm = (id) => sp[id] ? sp[id].name : id;
  const presets = (SPELL_PRESETS[D.role] || SPELL_PRESETS.MIDDLE).filter(id => sp[id]);
  const all = Object.values(sp).filter(x => (x.modes || []).includes('CLASSIC')).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  el.innerHTML = `<div class="eyebrow">Hechizos de invocador</div><h3 style="margin:0">Ponlos con un clic</h3>
    ${cs ? '' : '<div class="muted small" style="margin-top:4px">Los botones funcionan durante la selección de campeones.</div>'}
    ${ob ? `<div class="spell-row rec" style="margin-top:10px">${ob.spells.map(x => img(x.id)).join('')}<div style="flex:1;min-width:0"><b>Recomendado para ${esc(ob.champion.name)}</b><div class="muted small">${ob.spells.map(x => esc(x.name)).join(' + ')}</div></div><button class="btn sm gold" data-sp="${ob.spells[0].id},${ob.spells[1].id}" ${cs ? '' : 'disabled'}>Poner</button></div>` : ''}
    <div class="col" style="gap:6px;margin-top:10px">${presets.map(id => `<div class="spell-row">${img('SummonerFlash')}${img(id)}<div style="flex:1;min-width:0"><b>Destello + ${esc(nm(id))}</b><div class="muted small">Para ${esc(SPELL_WHY[id] || '')}</div></div><button class="btn sm" data-sp="SummonerFlash,${id}" ${cs ? '' : 'disabled'}>Poner</button></div>`).join('')}</div>
    <details style="margin-top:10px"><summary class="small" style="cursor:pointer;color:var(--gold)">Elegir otros dos hechizos…</summary>
      <div class="spell-grid" style="margin-top:8px">${all.map(x => `<button class="spell-btn ${spellPick.includes(x.id) ? 'on' : ''}" data-spg="${x.id}" title="${esc(x.name)}">${img(x.id)}<span>${esc(x.name)}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><span class="muted small">${spellPick.length ? 'Elegidos: ' + spellPick.map(nm).map(esc).join(' + ') : 'Toca dos hechizos'}</span><span class="spacer"></span><button class="btn sm gold" id="spCustom" ${spellPick.length === 2 && cs ? '' : 'disabled'}>Poner estos</button></div></details>
    <div class="muted small" style="margin-top:8px">Destello se queda en la tecla donde ya lo tienes (D o F).</div>`;
  $$('[data-sp]', el).forEach(b => b.onclick = () => { const [a, c] = b.dataset.sp.split(','); applySpells(a, c, b); });
  $$('[data-spg]', el).forEach(b => b.onclick = () => { const id = b.dataset.spg; spellPick = spellPick.includes(id) ? spellPick.filter(x => x !== id) : [...spellPick, id].slice(-2); const open = el.querySelector('details').open; paintSpells(); el.querySelector('details').open = open || true; });
  const cb = $('#spCustom'); if (cb) cb.onclick = () => applySpells(spellPick[0], spellPick[1], cb);
}
async function applySpells(a, b, btn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = '…';
  try { U.toast(esc(await call('spells:set', { a, b }))); btn.textContent = '✓'; } catch (e) { U.toast(esc(e.message), 'err'); btn.textContent = old; }
  setTimeout(() => { btn.disabled = false; btn.textContent = old; }, 2000);
}
function paintBot(r) {
  const el = $('#dBot'); if (!el) return;
  const b = r.bot; if (!b) { el.style.display = 'none'; return; }
  el.style.display = '';
  const cs = st.champSelect; const canPick = cs && !(cs.myPick && cs.myPick.done) && (cs.turn === 'pick' || cs.phase === 'PLANNING');
  const ci = (id) => champIcon(champByIdUI(id), 'sm');
  const mine = b.role === 'BOTTOM' ? 'ADC' : 'support'; const other = b.role === 'BOTTOM' ? 'support' : 'ADC';
  let html = `<div class="eyebrow">Sinergia de línea inferior</div>`;
  const row = (x, pickable) => `<div class="spell-row">${ci(x.id)}<div style="flex:1;min-width:0"><b>${esc(x.name)}</b>${x.classic ? ' <span class="vpill v-best">Pareja clásica</span>' : ''}<div class="muted small">${esc(x.reason)}</div></div>${pickable && canPick ? `<button class="btn sm teal" data-bpick="${x.id}">Elegir</button>` : ''}<button class="btn sm" data-bbuild="${x.id}">Build</button></div>`;
  if (b.partner) {
    html += `<h3 style="margin:0">Tu ${other}: ${esc(b.partner.name)}</h3>`;
    if (b.current) html += `<div class="banner ${b.current.score >= 2 ? 'info' : ''}" style="margin-top:8px">${U.svg(b.current.score >= 2 ? 'check' : 'info')}<div><b>${esc(b.current.me)} + ${esc(b.partner.name)}:</b> ${esc(b.current.reason || 'combinación normal, sin sinergia especial')}</div></div>`;
    html += `<div class="muted small" style="margin:8px 0 6px">Los 3 ${b.role === 'BOTTOM' ? 'ADCs' : 'supports'} que mejor combinan con ${esc(b.partner.name)}:</div>` + (b.best || []).slice(0, 3).map(x => row(x, true)).join('');
  } else {
    if (b.me && b.forPartner && b.forPartner.length) {
      html += `<h3 style="margin:0">Opciones para tu ${other}</h3><div class="row between" style="margin:6px 0 8px"><div class="muted small">Con tu ${esc(b.me.name)}, estos 3 combinan mejor. Díselos a tu ${other}:</div><button class="btn sm" data-copysyn>${U.svg('copy', 'width="13"')} Copiar para el chat</button></div>`;
      html += b.forPartner.slice(0, 3).map(x => row(x, false)).join('');
      html += `<div class="muted small" style="margin:12px 0 6px">Si aún no fijas tu campeón, otras 3 duplas fuertes libres:</div>`;
    } else html += `<h3 style="margin:0">Tu ${other} aún no elige</h3><div class="muted small" style="margin:6px 0 8px">Cuando alguno de los dos elija, aquí verás las 3 mejores parejas para ese campeón. Mientras, 3 duplas fuertes que siguen libres:</div>`;
    html += (b.duos || []).slice(0, 3).map(d => `<div class="spell-row">${ci(d.adc.id)}${ci(d.sup.id)}<div style="flex:1;min-width:0"><b>${esc(d.adc.name)} + ${esc(d.sup.name)}</b><div class="muted small">${esc(d.reason)}</div></div>${canPick ? `<button class="btn sm teal" data-bpick="${b.role === 'BOTTOM' ? d.adc.id : d.sup.id}">Elegir ${esc(b.role === 'BOTTOM' ? d.adc.name : d.sup.name)}</button>` : ''}</div>`).join('');
  }
  el.innerHTML = html;
  $$('[data-bpick]', el).forEach(x => x.onclick = () => csHover('pick', x.dataset.bpick, x));
  $$('[data-bbuild]', el).forEach(x => x.onclick = () => openBuild(x.dataset.bbuild));
  $$('[data-copysyn]', el).forEach(x => x.onclick = () => copySyn(r, x));
}
// ---- Pantalla de carga: rango, fortalezas y debilidades de los 10 jugadores ----
function scoutRank(p) {
  if (p.hidden) return '<span class="muted small">Oculto</span>';
  if (p.loading && !('rank' in p)) return '<span class="muted small">Revisando…</span>';
  const r = p.rank; if (!r) return '<span class="tag">Sin rango</span>';
  const wr = r.losses || p.isMe ? (r.wins + r.losses ? Math.round(r.wins / (r.wins + r.losses) * 100) + '%' : '') : r.wins + ' victorias';
  return `<span class="rk" style="--c:${U.TIER_COLOR[r.tier] || '#c8aa6e'}">${esc(U.TIER_ES[r.tier] || r.tier)} ${esc(r.division || '')}</span><span class="muted small">${r.lp} LP${wr ? ' · ' + wr : ''}${p.rankQueue === 'Flex' ? ' (Flex)' : ''}</span>`;
}
function scoutCard(p, enemy) {
  const c = p.champion;
  const tagHtml = (p.tags || []).map(t => `<span class="stag ${t.k}">${esc(t.t)}</span>`).join('');
  const cw = p.champGames ? `${p.champGames} partida(s) recientes con ${esc(c ? c.name : 'su campeón')}${p.champWr != null ? ' · ' + Math.round(p.champWr * 100) + '% ganadas' : ''}` : '';
  return `<div class="scard ${p.isMe ? 'me' : ''}">
    <div class="row" style="flex-wrap:nowrap">${champIcon(c ? champByIdUI(c.id) : null, 'sm')}<div style="min-width:0;flex:1"><div class="row between" style="flex-wrap:nowrap"><b class="ellipsis">${esc(p.riotId || (c ? c.name : '—'))}${p.isMe ? ' (tú)' : ''}</b>${p.position ? `<span class="tag">${esc(U.ROLE_NAMES[p.position] || p.position)}</span>` : ''}</div><div class="row" style="gap:6px">${scoutRank(p)}</div></div></div>
    ${p.loading || p.hidden ? '' : `${tagHtml ? `<div class="row" style="gap:4px;margin-top:6px">${tagHtml}</div>` : ''}
    ${cw ? `<div class="muted small" style="margin-top:5px">${cw}</div>` : ''}
    ${p.private ? '<div class="muted small" style="margin-top:5px">Sin historial reciente visible.</div>' : `<ul class="pc">${(p.strengths || []).slice(0, 2).map(x => `<li class="pro">${esc(x)}</li>`).join('')}${(p.weaknesses || []).slice(0, 2).map(x => `<li class="con">${esc(x)}</li>`).join('')}</ul>`}
    ${enemy && p.exploit && p.exploit[0] ? `<div class="exploit small">Cómo aprovecharlo: ${esc(p.exploit[0]).replace(/\{champ:(\d+)\}/g, (m, k) => { const x = champByKeyUI(k); return x ? x.name : 'su campeón'; })}</div>` : ''}`}
  </div>`;
}
function scoutHtml(sc) {
  if (!sc) return '';
  const done = [...sc.allies, ...sc.enemies].filter(p => !p.loading).length;
  return `<div class="card fade-in scout" id="scoutCard"><div class="row between"><div><div class="eyebrow">Pantalla de carga</div><h2 style="margin:0">Tus aliados y rivales</h2></div><span class="muted small">${sc.status === 'listo' ? 'Listo' : 'Revisando ' + done + '/10…'} · según sus últimas partidas</span></div>
    <div class="grid g2" style="margin-top:12px;align-items:start"><div><div class="eyebrow" style="color:var(--teal,#0ac8b9)">Aliados</div><div class="col" style="gap:8px">${sc.allies.map(p => scoutCard(p, false)).join('')}</div></div>
    <div><div class="eyebrow" style="color:var(--loss)">Rivales</div><div class="col" style="gap:8px">${sc.enemies.map(p => scoutCard(p, true)).join('')}</div></div></div></div>`;
}
function fightHtml() {
  const f = st.liveGame && st.liveGame.fight; if (!f || !f.focus) return '';
  const ci = (id) => champIcon(champByIdUI(id), 'sm');
  return `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">Peleas en equipo</div><h2 style="margin:0">A quién atacar y qué comprar</h2></div><span class="muted small">${esc(f.summary)} · se actualiza con el marcador</span></div>
    <div class="grid g2" style="margin-top:12px;align-items:start">
      <div class="col" style="gap:8px">
        <div class="spell-row rec">${ci(f.focus.id)}<div style="min-width:0;flex:1"><b>Prioridad: ${esc(f.focus.name)}</b><div class="muted small">${esc(f.focus.why)}</div></div></div>
        ${f.protect ? `<div class="spell-row">${ci(f.protect.id)}<div style="min-width:0;flex:1"><b>Protege a ${esc(f.protect.name)}</b><div class="muted small">${esc(f.protect.why)}</div></div></div>` : ''}
        ${f.tip ? `<div class="muted small" style="line-height:1.5">💡 ${esc(f.tip)}</div>` : ''}
        <div class="muted small" style="margin-top:4px">Los más peligrosos ahora:</div>
        ${f.threats.map(t => `<div class="row small" style="gap:8px">${champIcon(champByIdUI(t.id), 'xs')}<b>${esc(t.name)}</b><span class="muted">${esc(t.kda)} · nivel ${t.level} · ${(t.gold / 1000).toFixed(1)}k en ítems</span>${t.fed ? '<span class="stag bad">Va fed</span>' : t.behind ? '<span class="stag good">Va atrás</span>' : ''}</div>`).join('')}
      </div>
      <div class="col" style="gap:8px">${f.items.length ? f.items.map(x => `<div class="spell-row" style="align-items:flex-start">${ci(x.vsId)}<div style="min-width:0;flex:1"><b>Contra ${esc(x.vs)}</b> <span class="muted small">(${esc(x.kda)})</span><div class="muted small">${esc(x.why)}</div><div class="row" style="gap:6px;margin-top:6px">${x.items.map(i => `<span class="row small" style="gap:4px"><img class="icon xs" src="${U.itemImg(i.image)}" style="width:24px;height:24px;border-radius:5px">${esc(i.name)}</span>`).join('')}</div></div></div>`).join('') : '<div class="muted small">Sin compras urgentes: sigue tu build.</div>'}</div>
    </div></div>`;
}
function renderFight() { const el = $('#fightSlot'); if (el) el.innerHTML = fightHtml(); }
function renderScout() { const el = $('#scoutSlot'); if (el) el.innerHTML = scoutHtml(st.scout); }
function paintDraft(r) {
  const p = $('#dPicks'); const b = $('#dBans'); if (!p) return;
  const D = st.draft; const cs = st.champSelect;
  $('#dComp').textContent = r.comp.join(' · ');
  const nd = $('#dNeeds'); if (nd) nd.innerHTML = r.needs && r.needs.length ? `<div class="needs">A tu equipo le falta: ${r.needs.map(n => `<span class="need">${esc(n)}</span>`).join('')}</div>` : '';
  const pr = $('#dProtect'); if (pr) pr.textContent = r.protect && r.protect.length ? 'Protegiendo a: ' + r.protect.map(x => x.name).join(', ') : '';
  paintNow(r); paintBot(r); paintSpells();
  let list = r.picks;
  if (D.filter === 'mios') list = list.filter(x => x.fav || (x.tags || []).includes('Tu pool'));
  if (D.filter === 'counter') list = list.filter(x => x.vsLane && x.vsLane.verdict === 'ventaja');
  const canPick = cs && !(cs.myPick && cs.myPick.done) && (cs.turn === 'pick' || cs.phase === 'PLANNING');
  p.innerHTML = list.slice(0, 8).map((x, i) => {
    const v = VERDICT[x.verdict] || VERDICT.buena; const lv = x.vsLane && LANE_V[x.vsLane.verdict];
    return `<div class="dcard fade-in ${x.verdict === 'mejor' ? 'best' : ''}" style="animation-delay:${i * 0.03}s">
      ${champIcon(champByIdUI(x.id))}
      <div style="flex:1;min-width:0">
        <div class="row between" style="flex-wrap:nowrap"><div class="row" style="min-width:0"><b class="ellipsis">${esc(x.name)}</b><span class="vpill ${v[1]}">${v[0]}</span></div>
          <div class="row" style="flex-wrap:nowrap"><button class="btn sm star ${isFav(x.id, D.role) ? 'on' : ''}" data-star="${x.id}" title="Agregar a Mis campeones">★</button>${canPick ? `<button class="btn sm teal" data-hpick="${x.id}" title="Marcarlo en el cliente">Elegir</button>` : ''}<button class="btn sm" data-build="${x.id}">Build</button></div></div>
        <div class="row small" style="margin-top:4px">${lv ? `<span class="lv ${lv[1]}">vs ${esc(x.vsLane.name)}: ${lv[0]}</span>` : ''}${(x.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}<span class="tag ${x.dmg === 'AP' ? 'teal' : ''}">${x.dmg}</span></div>
        <ul class="pc">${x.pros.slice(0, 2).map(w => `<li class="pro">${esc(w)}</li>`).join('')}${(x.cons || []).slice(0, 1).map(w => `<li class="con">${esc(w)}</li>`).join('')}</ul>
      </div></div>`;
  }).join('') || `<div class="muted small">${D.filter === 'mios' ? 'Marca campeones con ★ para verlos aquí.' : D.filter === 'counter' ? 'Agrega a tu rival de línea para ver sus counters.' : 'Sin sugerencias.'}</div>`;
  const canBan = cs && cs.myBan && !cs.myBan.done;
  b.innerHTML = r.bans.slice(0, 5).map((x, i) => {
    const pr = PRIO[x.priority] || PRIO.media;
    return `<div class="dcard fade-in" style="animation-delay:${i * 0.03}s">${champIcon(champByIdUI(x.id), 'banned-soft')}
      <div style="flex:1;min-width:0">
        <div class="row between" style="flex-wrap:nowrap"><div class="row" style="min-width:0"><b class="ellipsis">${esc(x.name)}</b><span class="vpill ${pr[1]}">${pr[0]}</span></div>${canBan ? `<button class="btn sm danger" data-hban="${x.id}">Banear</button>` : ''}</div>
        <div class="now-why small" style="margin-top:3px">${esc(x.headline)}</div>
        <div class="row small" style="margin-top:4px">${(x.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}${x.why[1] ? `<span class="muted">${esc(x.why[1])}</span>` : ''}</div>
      </div></div>`;
  }).join('') || '<div class="muted small">Elige tu rol (y tu campeón si ya lo sabes) para afinar los bans.</div>';
  $$('[data-star]', p).forEach(btn => btn.onclick = async () => { await toggleFav(btn.dataset.star, D.role); renderDraft(); runDraft(); });
  $$('[data-build]', p).forEach(btn => btn.onclick = () => openBuild(btn.dataset.build));
  $$('[data-hpick]', p).forEach(btn => btn.onclick = () => csHover('pick', btn.dataset.hpick, btn));
  $$('[data-hban]', b).forEach(btn => btn.onclick = () => csHover('ban', btn.dataset.hban, btn));
}

