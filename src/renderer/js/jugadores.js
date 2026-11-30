/* Jugadores */
// ------------------- Jugadores -------------------
function renderJugadores() {
  const el = $('#v-jugadores'); if (!el) return;
  el.innerHTML = `
  <div class="card fade-in">
    <div class="eyebrow">Scouting</div><h2>Buscar jugador por Riot ID</h2>
    <div class="row"><input class="input" id="jQ" placeholder="nombre#tag (ej. Faker#KR1)" style="flex:1;min-width:220px"><button class="btn gold" id="jGo">${U.svg('search', 'width="16"')} Buscar</button><button class="btn teal" id="jLive">${U.svg('live', 'width="16"')} Partida en vivo</button></div>
    <div class="row" style="margin-top:10px">${st.recent.map(r => `<button class="chip" data-recent="${esc(r)}">${esc(r)}</button>`).join('')}</div>
    <div class="muted small" style="margin-top:10px;line-height:1.5">Sin API key, la búsqueda usa el cliente de LoL abierto (como Porofessor/Blitz). Con una API key en Ajustes puedes buscar aunque el cliente esté cerrado.</div>
  </div>
  <div id="jLiveOut"></div>
  <div id="jOut" style="margin-top:16px"></div>`;
  const q = $('#jQ');
  $('#jGo').onclick = () => lookup(q.value.trim());
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup(q.value.trim()); });
  $$('[data-recent]', el).forEach(b => b.onclick = () => { q.value = b.dataset.recent; lookup(b.dataset.recent); });
  $('#jLive').onclick = loadLive;
  if (st.player) paintPlayer(st.player);
  if (st.live) paintLive(st.live);
}
async function lookup(riotId, puuid) {
  if (!riotId && !puuid) return;
  const out = $('#jOut'); out.innerHTML = '<div class="row"><span class="loader"></span><span class="muted">Buscando ' + esc(riotId || '') + '…</span></div><div class="skeleton" style="height:140px;margin-top:12px"></div>';
  try {
    const p = await call('player:lookup', { riotId, puuid });
    st.player = p;
    if (p.riotId) { st.recent = [p.riotId, ...st.recent.filter(r => r !== p.riotId)].slice(0, 8); localStorage.setItem('recentPlayers', JSON.stringify(st.recent)); }
    paintPlayer(p);
  } catch (e) { out.innerHTML = `<div class="banner err">${U.svg('warn')}<div>${esc(e.message)}</div></div>`; }
}
function paintPlayer(p) { const out = $('#jOut'); out.innerHTML = profileBlock(p, { max: 10, scout: true }); bindMatches(out); out.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
async function loadLive() {
  const out = $('#jLiveOut'); out.innerHTML = '<div class="skeleton" style="height:120px;margin-top:16px"></div>';
  try { st.live = await call('live:teams'); paintLive(st.live); }
  catch (e) { out.innerHTML = `<div class="banner err" style="margin-top:16px">${U.svg('warn')}<div>${esc(e.message)}</div></div>`; }
}
function paintLive(L) {
  const out = $('#jLiveOut'); if (!out) return;
  if (L.state === 'ninguna') { out.innerHTML = `<div class="banner info" style="margin-top:16px">${U.svg('info')}<div>${esc(L.message)}</div></div>`; return; }
  const team = (list, title, cls) => `<div class="team ${cls}"><div class="eyebrow">${title}</div>${list.map((p, i) => `<div class="slot ${p.isMe ? 'me' : ''}" data-lp="${cls}-${i}">${champIcon(p.champion, 'sm')}<div style="min-width:0;flex:1"><div class="name">${esc(p.champion ? p.champion.name : 'Eligiendo…')}</div><div class="muted small ellipsis">${esc(p.riotId || 'Oculto en selección')}</div></div>${p.position ? `<span class="tag">${esc(U.ROLE_NAMES[p.position] || p.position)}</span>` : ''}${p.kda ? `<span class="small muted">${esc(p.kda)}</span>` : ''}</div>`).join('')}</div>`;
  out.innerHTML = `<div class="card fade-in" style="margin-top:16px"><div class="row between"><h3 style="margin:0">${L.state === 'seleccion' ? 'Selección de campeones' : 'Partida en vivo'}</h3><button class="btn sm" id="jLiveR">${U.svg('refresh', 'width="14"')} Actualizar</button></div>
    <div class="draft-board" style="margin-top:12px">${team(L.allies, 'Tu equipo', 'ally')}<div class="vs">VS</div>${team(L.enemies, 'Rivales', 'enemy')}</div>
    <div class="row" style="margin-top:12px"><span class="muted small">Bans tu equipo:</span>${(L.bans.my || []).map(c => champIcon(c, 'xs banned')).join('') || '<span class="muted small">—</span>'}<span class="muted small" style="margin-left:14px">Bans rivales:</span>${(L.bans.their || []).map(c => champIcon(c, 'xs banned')).join('') || '<span class="muted small">—</span>'}</div>
    <div class="muted small" style="margin-top:8px">Toca a un jugador para ver su perfil completo.${L.state === 'seleccion' ? ' En selección, Riot oculta los nombres de los rivales hasta que empieza la partida.' : ''}</div></div>`;
  $('#jLiveR').onclick = loadLive;
  const lists = { ally: L.allies, enemy: L.enemies };
  $$('[data-lp]', out).forEach(s => s.onclick = () => { const [c, i] = s.dataset.lp.split('-'); const p = lists[c][+i]; if (p.riotId || p.puuid) { $('#jQ').value = p.riotId || ''; lookup(p.riotId, p.puuid); } else U.toast('Riot oculta el nombre de este jugador hasta que empiece la partida.'); });
}

