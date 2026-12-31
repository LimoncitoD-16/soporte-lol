/* Inicio */
// ------------------- Inicio -------------------
// Tu campeón principal: el que más juegas según tu historial; si aún no hay partidas,
// tu primer campeón de "Mis campeones" o el de más maestría. Si no hay nada, ninguno.
function mainChamp() {
  const top = st.stats && st.stats.champs && st.stats.champs.filter(c => c.games >= 2).sort((a, b) => b.games - a.games || b.wr - a.wr)[0];
  if (top) { const c = champByKeyUI(top.key); if (c) return c.id; }
  const favs = st.settings && st.settings.favorites || {};
  const f = (favs[st.draft.role] || [])[0] || Object.values(favs).flat()[0];
  if (f) return f;
  const m = st.profile && st.profile.mastery && st.profile.mastery[0];
  return m && m.champion ? m.champion.id : null;
}
function statRoleOf(id) { const c = champByIdUI(id); const r = c && st.stats && st.stats.champs.find(x => x.key === c.key); return r && r.role || null; }
function favRoleOf(id) { const favs = (st.settings && st.settings.favorites) || {}; return Object.keys(favs).find(r => (favs[r] || []).includes(id)) || null; }
function homeStatus() {
  const l = st.lcu; const dd = U.dd || {};
  const row = (on, name, txt) => `<div class="st-row"><span class="dot ${on}"></span><b>${name}</b><span class="muted">${txt}</span></div>`;
  return `<div class="home-status">${row(l.connected ? 'on' : '', 'Cliente', l.connected ? esc(l.me.gameName + '#' + l.me.tagLine) : 'Ábrelo e inicia sesión')}
    ${row(st.liveGame ? 'on' : 'mid', 'Partida', st.liveGame ? 'En vivo · ' + U.fmtTime(st.liveGame.gameTime) : 'Se detecta sola')}
    ${row(dd.version ? 'on' : 'mid', 'Datos', dd.version ? 'Parche ' + esc(dd.version) + ' · ' + dd.champions + ' campeones' : esc(dd.error || 'Cargando…'))}
    ${!l.connected ? '<button class="btn sm" id="hRetry" style="margin-top:8px;width:100%">' + U.svg('refresh', 'width="14"') + ' Reintentar conexión</button>' : ''}</div>`;
}
function renderHome() {
  const el = $('#v-inicio'); if (!el || !st.settings) return;
  const s = st.settings.shortcuts;
  const cs = st.champSelect;
  const l = st.lcu;
  refreshHero('inicio');
  // Runas y objetos del campeón principal para las tarjetas de vidrio de la portada
  const mcId = mainChamp();
  if (mcId && (!st.homeBuild || st.homeBuild.champion.id !== mcId)) { if (st._hbFor !== mcId) { st._hbFor = mcId; const mc = champByIdUI(mcId); call('build:get', { champ: mcId, role: statRoleOf(mcId) || favRoleOf(mcId) || (mc && mc.roles[0]) || null, enemies: [] }).then(b => { st.homeBuild = b; refreshHero('inicio'); }).catch(() => {}); } }
  const favList = []; for (const r of ROLES) for (const id of favsOf(r)) { const c = champByIdUI(id); if (c) favList.push([c, r]); }
  // Sin favoritos marcados: se llena solo con los que más juegas
  const auto = !favList.length;
  if (auto && st.stats && st.stats.champs) for (const x of st.stats.champs.slice(0, 6)) { const c = champByKeyUI(x.key); if (c) favList.push([c, x.role || c.roles[0], x]); }
  el.innerHTML = `${st.scout ? `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">Partida cargando</div><b>Ya revisé a tus aliados y rivales: rango, fortalezas y debilidades</b></div><button class="btn gold" data-go="jugadores">Ver jugadores</button></div></div>` : ''}
  ${st.update && st.update.available ? `<div class="banner info upd" style="margin-bottom:16px">${U.svg('refresh')}<div style="flex:1"><b>Versión ${esc(st.update.available.version)} disponible</b> (tienes la ${esc(st.update.current)}). ${st.update.available.source === 'github' ? 'Se descargará de internet.' : 'Encontrada en la carpeta de la app.'}</div><button class="btn gold sm" id="updBtn">Actualizar ahora</button></div>` : ''}
  ${cs ? `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">En este momento</div><h2 style="margin:0">Selección de campeones</h2></div><div class="row">${cs.myChampion ? `<button class="btn sm" id="hImp">${U.svg('send', 'width="14"')} Importar runas y hechizos de ${esc(cs.myChampion.name)}</button>` : ''}<button class="btn sm gold" data-go="draft">Abrir el Draft</button></div></div>
      <div class="row" style="margin-top:12px">${cs.myTeam.map(p => champIcon(p.champion, 'sm')).join('')}<span class="vs" style="font-size:18px;margin:0 10px">VS</span>${cs.theirTeam.map(p => champIcon(p.champion, 'sm')).join('')}</div>${homeDraftHint()}</div>` : ''}
  ${st.lastPostGame ? `<div class="card fade-in lift" style="margin-bottom:16px;cursor:pointer" id="hLast"><div class="row">${champIcon(st.lastPostGame.game.champion, 'sm')}<div style="flex:1"><b>Última partida: ${st.lastPostGame.game.win ? 'Victoria' : 'Derrota'} · ${st.lastPostGame.game.kills}/${st.lastPostGame.game.deaths}/${st.lastPostGame.game.assists}</b><div class="muted small">Toca para ver el resumen y los consejos</div></div><div class="grade ${st.lastPostGame.game.fb.grade}" style="width:38px;height:38px;border-radius:10px;display:grid;place-items:center;font-weight:900">${st.lastPostGame.game.fb.grade}</div></div></div>` : ''}
  <div class="sect-title"><h2>Mis campeones</h2><span>${!favList.length ? 'Marca tus campeones con ★ en Draft o Builds' : auto ? 'Los que más juegas · marca los tuyos con ★ para fijarlos aquí' : 'Toca uno para ver su build y runas'}</span></div>
  <div class="portraits stagger">${favList.slice(0, 10).map(([c, r, x]) => `<div class="portrait" data-hfav="${c.id}" data-hrole="${r}" title="Ver build de ${esc(c.name)}"><img src="${U.loadingArt(c.id)}" alt="" loading="lazy"><div class="pt-txt"><small>${U.ROLE_NAMES[r] || ''}${x ? ' · ' + Math.round(x.wr * 100) + '% en ' + x.games : ''}</small><b>${esc(c.name)}</b></div></div>`).join('')}
    <div class="portrait add" data-go="builds"><div>${U.svg('plus')}Agregar campeón</div></div></div>
  <div class="sect-title"><h2>Herramientas</h2><span>Todo funciona con el cliente abierto, sin API key</span></div>
  <div class="grid g4 stagger">
    ${homeCard('draft', 'draft', 'Draft', 'A quién banear y elegir en cada turno, con sinergias de ADC y support.', 'Orianna')}
    ${homeCard('builds', 'build', 'Campeones', 'Builds y runas del parche importables con un clic, randomizer, guías y notas.', 'Jayce')}
    ${homeCard('jugadores', 'users', 'Jugadores', 'Los 10 de tu partida, tu rival de línea, peleas y timers.', 'Jinx')}
    ${homeCard('perfil', 'user', 'Progreso', 'Tus partidas, LP, objetivo por partida, tu pool ideal y un plan para mejorar.', 'Ekko')}
  </div>
  <div class="tipline">${U.svg('warn')}<span>Para ver el overlay encima del juego, en LoL elige <b>Opciones → Video → Modo de ventana: Sin bordes</b>. Atajos: <span class="kbd">${sc(s.toggleOverlay)}</span> overlay · <span class="kbd">${sc(s.toggleClickThrough)}</span> clics a través.</span></div>`;
  const ub = $('#updBtn'); if (ub) ub.onclick = async () => { ub.disabled = true; ub.textContent = 'Preparando…'; try { await call('update:apply'); ub.textContent = 'Abriendo la versión nueva…'; } catch (e) { U.toast(esc(e.message), 'err'); ub.disabled = false; ub.textContent = 'Actualizar ahora'; } };
  $$('[data-hfav]', el).forEach(b => b.onclick = () => { st.build.champ = b.dataset.hfav; st.build.role = b.dataset.hrole; st.build.style = null; go('builds'); loadBuild(); });
  const hl = $('#hLast'); if (hl) hl.onclick = () => showPostGame(st.lastPostGame);
  const hi = $('#hImp'); if (hi) hi.onclick = async () => {
    hi.disabled = true;
    try {
      const b = await call('build:get', { champ: cs.myChampion.id, role: cs.myRole || null, enemies: cs.theirTeam.map(p => p.champion).filter(Boolean).map(c => c.id) });
      try { U.toast(esc(await call('import:runes', b))); }
      catch (e) { if (e.status === 'NO_SPACE' && confirm(e.message)) U.toast(esc(await call('import:runes', b, { replace: true }))); else throw e; }
      try { U.toast(esc(await call('import:spells', b))); } catch (e) { U.toast(esc(e.message), 'err'); }
    } catch (e) { U.toast(esc(e.message), 'err'); }
    hi.disabled = false;
  };
  $$('[data-go]', el).forEach(b => b.onclick = () => go(b.dataset.go));
}
function homeCard(go, icon, title, text, champ) {
  return `<div class="card lift feature" data-go="${go}"><div class="ft-art art-fit" style="--art:url('${U.splash(champ)}')"></div><span class="ft-go">→</span><div class="ft-body"><div class="ft-ico">${U.svg(icon)}</div><h3>${title}</h3><p>${text}</p></div></div>`;
}
