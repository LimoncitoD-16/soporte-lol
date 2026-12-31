/* Soporte LoL — núcleo: estado, arranque, eventos, navegación y portadas */
const { $, $$, esc, call } = U;
const st = {
  settings: null, lcu: { connected: false }, champSelect: null, liveGame: null, timers: [], overlay: { visible: false },
  draft: { role: 'MIDDLE', allies: [null, null, null, null], me: null, enemies: [null, null, null, null, null], bans: [], sync: true, result: null },
  build: { champ: null, role: null, data: null, useEnemies: true },
  profile: null, player: null, live: null, notes: [], quickNote: '', manual: [], checks: {}, recent: []
};
const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
// 6 pestañas. "Campeones" agrupa Builds, Randomizer, Guías y Notas; "Progreso" es tu perfil;
// lo que antes era "En partida" vive ahora en Jugadores → Tu partida actual (y en el overlay).
const TABS = [
  ['inicio', 'Inicio', 'home'], ['draft', 'Draft', 'draft'], ['campeones', 'Campeones', 'build'],
  ['progreso', 'Progreso', 'user'], ['jugadores', 'Jugadores', 'users'], ['ajustes', 'Ajustes', 'gear']
];
const SUBTABS = { campeones: [['builds', 'Builds y runas', 'build'], ['random', 'Randomizer', 'dice'], ['guias', 'Guías', 'book'], ['notas', 'Notas', 'edit']] };
const VIEW_ALIAS = { progreso: 'perfil', partida: 'jugadores', 'mi-perfil': 'perfil' };
const TAB_OF = { builds: 'campeones', random: 'campeones', guias: 'campeones', notas: 'campeones', perfil: 'progreso' };
const CHECKLIST = {
  TOP: ['Mira dónde empieza el jungla rival (nivel 1-3)', 'Guarda Teleport para bot o dragón cuando puedas', 'Empuja la oleada antes de regresar', 'Pon guardia en el río o tribush a los 3 min', 'Si el rival desaparece, avisa con ping', 'Para dividir la presión (split), ten visión a los lados'],
  JUNGLE: ['Planea ruta según líneas con prioridad', 'Rastrea al jungla rival (ve dónde empezó)', 'Mira el tiempo de dragón (5:00), larvas (8:00) y heraldo (15:00)', 'Ganks a líneas con control o rival sin Flash', 'Haz counter-jungle cuando el rival aparezca del otro lado', 'Guarda Castigo para objetivos'],
  MIDDLE: ['Empuja y rota a río con tu jungla', 'Guarda en ambos lados del río', 'Avisa cuando tu rival desaparece', 'Ve a pelear dragones con prioridad de línea', 'Controla la oleada antes de rotar', 'Compra Guardia de control'],
  BOTTOM: ['Farmea seguro: cada súbdito cuenta', 'Pega al más cercano en peleas', 'Posiciónate detrás de tu frontline', 'Regresa con oro suficiente para tu primer objeto', 'Respeta el control del support rival', 'Pide visión antes de avanzar'],
  UTILITY: ['Guardia en tribush/río a los 1:30', 'Compra Guardia de control en cada regreso', 'Mejora tu objeto de support a tiempo', 'Rota a mid cuando bot regresa', 'Protege a tu ADC en peleas', 'Limpia guardias rivales con la lente']
};
const PRESETS = [
  ['Dragón', 300, 'Reaparece en 5:00'], ['Dragón Ancestral', 360, 'Reaparece en 6:00'], ['Barón Nashor', 360, 'Reaparece en 6:00'],
  ['Inhibidor', 300, 'Reaparece en 5:00'], ['Buff azul', 300, '5:00'], ['Buff rojo', 300, '5:00']
];

// ------------------- Arranque -------------------
async function init() {
  buildTabs();
  bindWindow();
  bindModal();
  try { st.recent = JSON.parse(localStorage.getItem('recentPlayers') || '[]'); st.checks = JSON.parse(localStorage.getItem('checks') || '{}'); } catch { /* vacío */ }
  const d = await call('app:init');
  U.dd = d.dd; st.settings = d.settings; st.lcu = d.lcu; st.timers = d.timers; st.champSelect = d.champSelect; st.liveGame = d.liveGame; st.overlayBuild = d.overlayBuild; st.scout = d.scout;
  st.overlay = d.overlay; st.notes = d.notes || []; st.quickNote = d.quickNote || ''; st.manual = d.manualMatches || []; st.shortcutStatus = d.shortcuts; st.userData = d.userData; st.version = d.version;
  st.draft.role = st.settings.role || 'MIDDLE';
  st.styles = await call('style:list').catch(() => []);
  st.mnotes = await call('mnotes:get').catch(() => []);
  st.stats = await call('stats:get').catch(() => null);
  document.body.classList.toggle('perf', !!d.perf);
  st.update = d.update;
  st.goals = await call('coach:goals').catch(() => null);
  st.lane = await call('coach:lane').catch(() => null);
  wireEvents();
  renderAll();
  go(location.hash.replace('#', '') || 'inicio', true);
  if (!st.settings.onboarded) setTimeout(() => showWelcome(), 400);
  setInterval(tickTimers, 250);
}

function wireEvents() {
  window.lol.on('dd', (dd) => { U.dd = dd; renderPills(); renderAll(); if (!dd.error) U.toast('Datos del parche <b>' + esc(dd.version) + '</b> listos (' + dd.champions + ' campeones, ' + dd.items + ' ítems).'); });
  window.lol.on('lcu', (l) => { const was = st.lcu.connected; st.lcu = l; renderPills(); renderHome(); const aj = $('#ajLcu'); if (aj) aj.innerHTML = lcuLine(); refreshImportBars(); if (l.connected && !was) { U.toast('Cliente de LoL conectado: <b>' + esc(l.me.gameName) + '#' + esc(l.me.tagLine) + '</b>'); st.profile = null; if (current === 'perfil') loadProfile(); } });
  window.lol.on('champSelect', (cs) => { const was = !!st.champSelect; st.champSelect = cs; if (cs && !was) { st.draft.sync = true; st.draft._sig = null; if (current === 'inicio') go('draft'); } if (cs && st.draft.sync) syncDraftFromClient(); else if (current === 'draft' && st.draft.result) paintDraft(st.draft.result); if (cs && !was) U.toast('Selección de campeones detectada: en <b>Draft</b> te digo a quién banear y elegir en cada turno.'); renderHome(); });
  window.lol.on('liveGame', (lg) => { const first = !st.liveGame && lg; const ended = st.liveGame && !lg; st.liveGame = lg; if (lg && lg.lane) st.lane = lg.lane; if (ended) st.lane = null; if (first) U.toast('Partida detectada. Timers automáticos activos.'); if (first || ended) renderEnVivo(); else { renderFight(); renderLane(); renderGoalLive(); } renderHome(); });
  window.lol.on('lane', (l) => { st.lane = l; renderLane(); });
  window.lol.on('goals', (g) => { st.goals = g; if (current === 'perfil') paintGoals(); if (current === 'draft' && st.draft.result) paintDraft(st.draft.result); });
  window.lol.on('timers', (t) => { st.timers = t; renderTimers(); });
  window.lol.on('overlayState', (o) => { st.overlay = o; renderPills(); if (current === 'inicio') renderHome(); });
  window.lol.on('settings', (s) => { st.settings = s; });
  window.lol.on('notes', (n) => { st.notes = n; });
  window.lol.on('quickNote', (q) => { st.quickNote = q; const el = $('#quickNote'); if (el && document.activeElement !== el) el.value = q; });
  window.lol.on('overlayBuild', (b) => { st.overlayBuild = b; if (b && current === 'inicio') renderHome(); if (current === 'draft') paintSpells(); });
  window.lol.on('notice', (n) => U.toast(esc(n.text)));
  window.lol.on('lp', (lp) => { st.lp = lp; paintLP(); });
  window.lol.on('metaStatus', () => { if (current === 'builds' && st.build.champ && !st.build.pro) loadPro(); });
  window.lol.on('tilt', (t) => showTilt(t));
  window.lol.on('speak', (v) => sayIt(v));
  window.lol.on('scout', (sc) => { const first = sc && !st.scout; const gone = !sc && st.scout; st.scout = sc; if (gone) renderEnVivo(); if (first) { U.toast('Partida cargando: estoy revisando el rango y el historial de los 10 jugadores.'); if (['inicio', 'draft'].includes(current)) go('jugadores'); else renderEnVivo(); } renderScout(); renderHome(); });
  window.lol.on('shortcuts', (sc) => { st.shortcutStatus = sc; if (current === 'ajustes' && !recording) renderAjustes(); });
  window.lol.on('shortcutPressed', ({ name }) => {
    const row = document.querySelector('[data-scrow="' + name + '"]'); if (!row) return;
    row.classList.add('hit'); const h = row.querySelector('.sc-hit'); if (h) h.style.display = '';
    clearTimeout(row._t); row._t = setTimeout(() => { row.classList.remove('hit'); if (h) h.style.display = 'none'; }, 1500);
  });
  window.lol.on('shortcutFallback', (list) => {
    const n = { toggleOverlay: 'Mostrar/ocultar overlay', toggleClickThrough: 'Clics a través' };
    U.toast('Se ajustaron tus atajos:<br>' + list.map(x => '<b>' + n[x.name] + '</b>: ' + esc(x.accelerator.replace('Control', 'Ctrl')) + (x.reason ? ' <small>(' + esc(x.reason) + ')</small>' : ' <small>(otra app usaba el anterior)</small>')).join('<br>') + '<br><small>Puedes cambiarlos en Ajustes.</small>');
    call('app:init').then(d => { st.settings = d.settings; renderHome(); renderAjustes(); });
  });
  window.lol.on('autoImported', (msgs) => U.toast('Importación automática:<br>' + msgs.map(esc).join('<br>')));
  window.lol.on('perf', (on) => document.body.classList.toggle('perf', !!on));
  window.lol.on('postGame', (pg) => { call('stats:get').then(x => { st.stats = x; }).catch(() => {}); st.lastPostGame = pg; if (!pg.quiet) showPostGame(pg); else U.toast('Tu partida anterior ya se guardó: el resumen está en Inicio.'); st.profile = null; renderHome(); });
  window.lol.on('statsUpdated', () => { call('stats:get').then(x => { st.stats = x; if (current === 'perfil') { paintStats(); loadInsights(); } }).catch(() => {}); });
  window.lol.on('matchupNotes', (l) => { st.mnotes = l; renderMnotes(); });
  window.lol.on('update', (u) => { const had = st.update && st.update.available; st.update = u; renderHome(); if (current === 'ajustes') renderAjustes(); if (u.available && !had) U.toast('Hay una versión nueva de Soporte LoL (' + esc(u.available.version) + '). Ve a Inicio para actualizar.'); });
  window.lol.on('updateProgress', (pct) => { const b = $('#updBtn'); if (b) b.textContent = 'Descargando… ' + pct + '%'; });
  window.lol.on('win', (w) => { $('#wMax').title = w.maximized ? 'Restaurar' : 'Maximizar'; });
}

function refreshImportBars() {
  if (st.build.data && $('#bOut')) { const bar = $('#bOut #impBar'); if (bar) { bar.outerHTML = importBar(st.build.data, 'impBar'); bindImport($('#bOut'), st.build.data); } }
  if (RND.data && $('#rOut')) { const bar = $('#rOut #impBar'); if (bar) { bar.outerHTML = importBar(RND.data, 'impBar'); bindImport($('#rOut'), RND.data); } }
}
function renderAll() { renderPills(); renderHome(); renderDraft(); renderBuilds(); renderRandom(); renderGuias(); renderNotas(); renderPerfil(); renderJugadores(); renderAjustes(); }

// ------------------- Navegación -------------------
let current = 'inicio';
function buildTabs() {
  const nav = $('#tabs');
  nav.insertAdjacentHTML('beforeend', TABS.map(([id, label, icon]) => `<button class="tab" data-tab="${id}">${U.svg(icon)}<span>${label}</span></button>`).join(''));
  nav.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) go(b.dataset.tab); });
  addEventListener('resize', moveSlider);
  watchScroll();
  // Sub-pestañas (Campeones)
  for (const [group, subs] of Object.entries(SUBTABS)) for (const [v] of subs) {
    const sec = document.querySelector(`.view[data-view="${v}"]`); if (!sec) continue;
    const hero = sec.querySelector('.phero');
    hero.insertAdjacentHTML('afterend', `<nav class="subtabs">${subs.map(([id, label, icon]) => `<button class="subtab ${id === v ? 'active' : ''}" data-sub="${id}">${U.svg(icon, 'width="15" height="15"')}<span>${label}</span></button>`).join('')}</nav>`);
    sec.querySelector('.subtabs').addEventListener('click', (e) => { const b = e.target.closest('.subtab'); if (b) go(b.dataset.sub); });
  }
}
function go(id, instant) {
  if (id === 'campeones') id = st.lastCamp || 'builds';
  id = VIEW_ALIAS[id] || id;
  if (!document.querySelector(`.view[data-view="${id}"]`)) id = 'inicio';
  const tab = TAB_OF[id] || id;
  if (tab === 'campeones') st.lastCamp = id;
  current = id; location.hash = id;
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  $$('.view').forEach(v => v.classList.toggle('active', v.dataset.view === id));
  moveSlider(instant);
  refreshHero(id);
  { const vv = document.querySelector(`.view[data-view="${id}"]`); document.body.classList.toggle('scrolled', !!vv && vv.scrollTop > 160); }
  if (id === 'perfil') { if (!st.profile) loadProfile(); loadCoach(); }
  if (id === 'draft') runDraft();
  if (id === 'jugadores') renderEnVivo();
}
function moveSlider(instant) {
  const a = $('.tab.active'); const s = $('#slider'); if (!a) return;
  if (instant === true) s.style.transition = 'none';
  s.style.width = a.offsetWidth + 'px'; s.style.transform = `translateX(${a.offsetLeft}px)`;
  if (instant === true) requestAnimationFrame(() => { s.style.transition = ''; });
}
function bindWindow() {
  $('#wMin').onclick = () => call('win:minimize');
  $('#wMax').onclick = () => call('win:maximize');
  $('#wClose').onclick = () => call('win:close');
  $('#pillOverlay').onclick = () => call('overlay:toggle');
}

function renderPills() {
  const dd = U.dd || {};
  $('#pillPatch').innerHTML = `<span class="dot ${dd.version ? (dd.error ? 'mid' : 'on') : ''}"></span> Parche <b>${esc(dd.version || '—')}</b>`;
  $('#pillPatch').title = dd.error || ('Data Dragon (' + (dd.source || '') + ')');
  const l = st.lcu;
  const phase = { None: 'en menú', Lobby: 'en sala', Matchmaking: 'buscando partida', ReadyCheck: '¡partida encontrada!', ChampSelect: 'selección de campeones', InProgress: 'en partida', WaitingForStats: 'fin de partida', EndOfGame: 'fin de partida', Reconnect: 'reconectando' }[l.phase] || (l.phase || '');
  $('#pillLcu').innerHTML = l.connected ? `<span class="dot on"></span> <b>${esc(l.me.gameName)}</b> ${esc(phase)}` : `<span class="dot"></span> <b>Cliente</b> no detectado`;
  $('#pillLcu').title = l.connected ? 'Conectado al cliente de LoL (sin API key)' : (l.error || 'Abre el cliente de LoL');
  $('#pillOverlay').innerHTML = `${U.svg('eye', 'width="14" height="14"')} Overlay <b>${st.overlay.visible ? 'visible' : 'oculto'}</b>${st.overlay.clickThrough ? ' · clics a través' : ''}`;
}
function sc2(a) { return (a || '').replace('Control', 'Ctrl'); }
function sc(a) { return (a || '').split('+').map(k => `<kbd>${esc(k.replace('Control', 'Ctrl'))}</kbd>`).join(''); }

// ------------------- Portadas y fondo -------------------
const HERO_KEY = {}; const HERO_CHAMP = {};
// Tarjetas de vidrio de la portada
const gcard = (label, body, cls = '') => `<div class="gcard ${cls}"><div class="gc-label">${label}</div>${body}</div>`;
function statGlass(id) {
  const c = champByIdUI(id); const r = c && st.stats && st.stats.champs.find(x => x.key === c.key); if (!r) return '';
  return gcard('Tu récord con ' + esc(c.name), `<div class="gc-big ${r.wr >= 0.55 ? 'win' : r.wr < 0.45 ? 'loss' : ''}">${Math.round(r.wr * 100)}<small>% de victorias</small></div><div class="gc-row"><span><b>${r.games}</b> partidas</span><span><b>${r.kda.toFixed(1)}</b> KDA</span><span><b>${r.csMin.toFixed(1)}</b> CS/min</span></div>`);
}
function runeGlass(b) {
  if (!b || !b.runes) return '';
  return gcard('Runas', `<div class="gc-flex"><img class="gc-key" src="${U.runeImg(b.runes.keystone.icon)}" alt=""><div style="min-width:0"><b>${esc(b.runes.keystone.name)}</b><small>${esc(b.runes.primaryTree.name)} + ${esc(b.runes.secondaryTree.name)}</small></div><div class="gc-trees"><img src="${U.runeImg(b.runes.primaryTree.icon)}" alt=""><img src="${U.runeImg(b.runes.secondaryTree.icon)}" alt=""></div></div>`);
}
function itemGlass(b) {
  if (!b || !b.core) return '';
  return gcard('Núcleo de objetos', `<div class="gc-items">${b.core.slice(0, 3).map((it, i) => `<img src="${U.itemImg(it.image)}" title="${esc(it.name)}" alt="">${i < 2 ? '<span class="ar">➜</span>' : ''}`).join('')}</div>${b.spells ? `<div class="gc-row" style="margin-top:10px"><span class="gc-spells">${b.spells.map(s => `<img src="${U.spellImg(s.image)}" title="${esc(s.name)}" alt="" style="width:30px;height:30px;border-radius:9px">`).join('')}</span><span style="align-self:center">${b.spells.map(s => esc(s.name)).join(' + ')}</span></div>` : ''}`);
}
function proGlass(pro) {
  if (!pro || !pro.stats) return '';
  const x = pro.stats;
  return gcard('Entre los mejores', `<div class="gc-big ${x.winrate >= 53 ? 'win' : x.winrate <= 47 ? 'loss' : ''}">${x.winrate}<small>% de victorias</small></div><div class="gc-row"><span><b>${x.games}</b> partidas de Retador, GM y Maestro</span></div>`);
}
function rankGlass(p) {
  const r = p && p.ranked && (p.ranked.solo || p.ranked.RANKED_SOLO_5x5 || null); if (!r || !r.tier) return '';
  const tiers = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Retador' };
  const g = (r.wins || 0) + (r.losses || 0);
  return gcard('Solo/Dúo', `<div class="gc-big">${esc(tiers[r.tier] || r.tier)} <small>${esc(r.division || '')} · ${r.lp || 0} LP</small></div>${g ? `<div class="gc-row"><span><b>${r.wins}</b>V <b>${r.losses}</b>D</span><span><b>${Math.round(r.wins / g * 100)}%</b> de victorias</span></div>` : ''}`);
}
// Al bajar en una página, el arte nítido del fondo se atenúa
function watchScroll() {
  let raf = 0;
  $$('.view').forEach(v => v.addEventListener('scroll', () => { if (raf || v.dataset.view !== current) return; raf = requestAnimationFrame(() => { raf = 0; document.body.classList.toggle('scrolled', v.scrollTop > 160); }); }, { passive: true }));
}
function heroFor(v) {
  const l = st.lcu; const dd = U.dd || {}; const lg = st.liveGame; const cs = st.champSelect;
  const myLive = lg && lg.players.find(p => p.isMe);
  switch (v) {
    case 'inicio': { const mc = mainChamp() && champByIdUI(mainChamp()); const hb = st.homeBuild && mc && st.homeBuild.champion.id === mc.id ? st.homeBuild : null; return { tall: true, huge: true, champ: mc ? mc.id : 'Bard', eyebrow: (l.connected ? 'Hola, ' + esc(l.me.gameName) + ' · ' : '') + (mc ? 'Tu campeón principal' : 'Asistente para League of Legends'), title: mc ? esc(mc.name) : 'Soporte LoL',
      sub: 'Draft, builds verificadas con el parche, jugadores de tu partida y consejos en vivo. Se conecta solo al cliente: no necesitas API key.',
      cards: [mc && statGlass(mc.id), hb && runeGlass(hb), hb && itemGlass(hb)],
      actions: `<button class="btn gold" id="hOverlay">${U.svg('eye', 'width="16"')} ${st.overlay.visible ? 'Ocultar overlay' : 'Mostrar overlay'}</button><button class="btn" id="hClick">${U.svg('mouse', 'width="16"')} Clics a través: ${st.overlay.clickThrough ? 'Sí' : 'No'}</button>`,
      side: homeStatus(), bind: (el) => { const o = $('#hOverlay', el); if (o) o.onclick = () => call('overlay:toggle'); const c = $('#hClick', el); if (c) c.onclick = () => call('overlay:clickthrough'); const r = $('#hRetry', el); if (r) r.onclick = async () => { r.disabled = true; await call('lcu:retry').catch(() => {}); r.disabled = false; }; } }; }
    case 'draft': { const r = st.draft.result; const pick = r && r.picks[0]; return { champ: (cs && cs.myChampion && cs.myChampion.id) || (pick && pick.id) || 'Orianna', eyebrow: cs ? 'En vivo · selección de campeones' : 'Selección de campeones', title: 'Draft', sub: cs ? 'Te digo a quién banear y elegir en cada turno, con un botón para marcarlo en el cliente.' : 'Prueba combinaciones aquí o entra a una partida: el draft se llena solo desde el cliente.' }; }
    case 'builds': { const c = st.build.champ && champByIdUI(st.build.champ); const b = c && st.build.data && st.build.data.champion && st.build.data.champion.id === c.id ? st.build.data : null;
      return { champ: c ? c.id : 'Jayce', huge: !!c, eyebrow: c ? (st.build.role ? U.ROLE_NAMES[st.build.role] + ' · ' : '') + (b && b.archetypeName ? esc(b.archetypeName) + ' · ' : '') + 'Parche ' + esc(dd.version || '') : 'Builds y runas', title: c ? esc(c.name) : 'Builds y runas', sub: c ? esc(c.title || '') : 'Runas, hechizos, ítems y habilidades verificados con los datos oficiales del parche. Impórtalos al cliente con un clic.',
        cards: b ? [runeGlass(b), itemGlass(b), proGlass(st.build.pro) || statGlass(c.id)] : [],
        actions: b ? `<button class="btn star ${isFav(c.id, b.role) ? 'on' : ''}" id="hStar">★ ${isFav(c.id, b.role) ? 'En Mis campeones' : 'Agregar a Mis campeones'}</button>${recordTag(c.id)}` : '',
        bind: (el) => { const sb = $('#hStar', el); if (sb) sb.onclick = async () => { await toggleFav(c.id, b.role); refreshHero('builds'); renderBuilds(); }; } }; }
    case 'random': { const c = RND.data && RND.data.champion; return { huge: !!c, champ: c ? c.id : 'Bard', eyebrow: 'Randomizer', title: c ? esc(c.name) : 'Deja que el destino elija', sub: c ? 'Tu partida sorpresa: build con sentido para ' + esc(c.name) + '.' : 'Campeón, rol y estilo al azar, pero siempre con una build que tenga sentido.' }; }
    case 'notas': return { champ: 'Karma', eyebrow: 'Campeones', title: 'Notas y checklist', sub: 'Lo que aprendes contra cada campeón aparece solo en el overlay cuando te toca ese rival.' };
    case 'guias': return { champ: 'Ryze', eyebrow: 'Aprende', title: 'Guías', sub: 'Lo básico que más sube tu nivel: oleadas, visión, objetivos, peleas y mentalidad.' };
    case 'perfil': { const p = st.profile; const m = p && p.mastery && p.mastery[0]; return { champ: m && m.champion ? m.champion.id : (mainChamp() || 'Bard'), huge: l.connected, cards: [rankGlass(p)], eyebrow: 'Progreso', title: l.connected ? esc(l.me.gameName) : 'Tu progreso', sub: 'Tu historial, LP, objetivo por partida, tu pool ideal y un plan para mejorar tus puntos débiles.' }; }
    case 'jugadores': return { champ: (myLive && myLive.champion && myLive.champion.id) || 'Pyke', eyebrow: lg ? 'En vivo · minuto ' + U.fmtTime(lg.gameTime) : st.scout ? 'Partida cargando' : 'Explorar', title: 'Jugadores', sub: lg || st.scout ? 'Tu partida actual: los 10 jugadores, tu rival de línea, a quién priorizar en peleas y timers.' : 'Busca a cualquiera por Riot ID. Al entrar a una partida, aquí verás a los 10 jugadores y tu rival de línea.' };
    case 'ajustes': return { champ: 'Heimerdinger', eyebrow: 'Configuración', title: 'Ajustes', sub: 'Atajos, overlay, cuenta, inicio con Windows y actualizaciones.' };
  }
  return null;
}
function refreshHero(v) {
  const el = document.getElementById('h-' + v); if (!el || !st.settings) return;
  const h = heroFor(v); if (!h) return;
  HERO_CHAMP[v] = h.champ;
  const key = JSON.stringify([h.champ, h.eyebrow, h.title, h.sub, h.actions, h.side, h.tall, h.cards, h.huge]);
  if (HERO_KEY[v] !== key) {
    HERO_KEY[v] = key;
    el.className = 'phero' + (h.tall ? ' tall' : ' compact');
    // Diseño "Cristal": el arte del campeón es el fondo de la ventana; aquí van el titular enorme y las tarjetas de vidrio
    const glass = (h.cards || []).filter(Boolean).join('') + (h.side ? `<div class="gcard gc-status"><div class="gc-label">Estado</div>${h.side}</div>` : '');
    el.innerHTML = `<div class="ph-body"><div class="ph-eyebrow">${h.eyebrow}</div><h1 class="ph-title ${h.huge && h.tall ? 'huge' : ''}">${h.title}</h1>${h.sub ? `<p class="ph-sub">${h.sub}</p>` : ''}${h.actions ? `<div class="ph-actions">${h.actions}</div>` : ''}</div><div class="ph-glass">${glass}</div>`;
    if (h.bind) h.bind(el);
  }
  if (v === current) setBackdrop(h.champ);
}
let bdCur = null; let bdFlip = false;
function setBackdrop(champ) {
  if (!champ || champ === bdCur) return; bdCur = champ;
  const url = U.splash(champ); const im = new Image();
  im.onload = () => { if (bdCur !== champ) return; bdFlip = !bdFlip; const on = $(bdFlip ? '#bdA' : '#bdB'); const off = $(bdFlip ? '#bdB' : '#bdA'); on.style.backgroundImage = `url('${url}')`; on.classList.add('on'); off.classList.remove('on'); };
  im.src = url;
}
function champIcon(c, size = '', extra = '') {
  if (!c) return `<div class="champ empty ${size}" ${extra}>?</div>`;
  return `<div class="champ ${size}" title="${esc(c.name)}" ${extra}><img src="${U.champImg(c.image)}" alt="" loading="lazy"></div>`;
}
const champByIdUI = (id) => U.dd && U.dd.champs.find(c => c.id === id);
const champByKeyUI = (k) => U.dd && U.dd.champs.find(c => c.key === String(k));

// ------------------- Selector de campeones -------------------
let modalCb = null; let modalRole = null;
function bindModal() {
  $('#modalClose').onclick = closeModal;
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
  $('#modalSearch').addEventListener('input', renderModalGrid);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#modal').classList.contains('open')) closeModal(); });
}
function openPicker(title, cb, role = null, allowClear = true) {
  modalCb = cb; modalRole = role; st._allowClear = allowClear;
  $('#modalTitle').textContent = title; $('#modalSearch').value = '';
  $('#modalRoles').innerHTML = [['', 'Todos']].concat(ROLES.map(r => [r, U.ROLE_NAMES[r]])).map(([r, n]) => `<button class="chip ${r === (modalRole || '') ? 'on' : ''}" data-r="${r}">${r ? U.ROLE_ICON[r] : ''}${n}</button>`).join('') + (allowClear ? '<button class="chip" data-clear="1">Quitar</button>' : '');
  $$('#modalRoles .chip').forEach(b => b.onclick = () => { if (b.dataset.clear) { modalCb(null); closeModal(); return; } modalRole = b.dataset.r || null; $$('#modalRoles .chip').forEach(x => x.classList.toggle('on', x === b)); renderModalGrid(); });
  renderModalGrid();
  $('#modal').classList.add('open');
  setTimeout(() => $('#modalSearch').focus(), 50);
}
function closeModal() { $('#modal').classList.remove('open'); }
function renderModalGrid() {
  const q = $('#modalSearch').value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const list = (U.dd ? U.dd.champs : []).filter(c => (!modalRole || c.roles.includes(modalRole)) && (!q || c.name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(q) || c.id.toLowerCase().includes(q)));
  const favAll = new Set(Object.values((st.settings && st.settings.favorites) || {}).flat());
  const favRole = new Set(modalRole ? favsOf(modalRole) : [...favAll]);
  list.sort((a, b) => (favRole.has(b.id) - favRole.has(a.id)) || 0);
  $('#modalGrid').innerHTML = list.map(c => `<div class="pick-tile ${favRole.has(c.id) ? 'fav' : ''}" data-id="${c.id}">${champIcon(c)}<span>${favRole.has(c.id) ? '★ ' : ''}${esc(c.name)}</span></div>`).join('') || '<div class="muted">Sin resultados</div>';
  $$('#modalGrid .pick-tile').forEach(t => t.onclick = () => { modalCb(t.dataset.id); closeModal(); });
}
$('#modalSearch') && $('#modalSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const f = $('#modalGrid .pick-tile'); if (f) f.click(); } });

// ------------------- Mis campeones -------------------
const favsOf = (role) => ((st.settings && st.settings.favorites) || {})[role] || [];
const isFav = (id, role) => favsOf(role).includes(id);
async function toggleFav(id, role) {
  const list = favsOf(role).slice();
  const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); else list.push(id);
  st.settings = await call('settings:set', { favorites: { [role]: list } });
  U.toast(i >= 0 ? 'Quitado de Mis campeones (' + U.ROLE_NAMES[role] + ').' : '★ Agregado a Mis campeones (' + U.ROLE_NAMES[role] + ').');
}
function favRow(role, target) {
  const favs = favsOf(role);
  return `<div class="row fav-row"><span class="muted small">★ Mis campeones · ${U.ROLE_NAMES[role]}:</span>${favs.map(id => { const c = champByIdUI(id); return c ? `<span class="fav-chip" data-favgo="${id}" data-target="${target}" title="${esc(c.name)}">${champIcon(c, 'xs')}<b>${esc(c.name)}</b><span class="x" data-favx="${id}">✕</span></span>` : ''; }).join('') || '<span class="muted small">ninguno todavía</span>'}<button class="btn sm" data-favadd="${role}">${U.svg('plus', 'width="13"')} Agregar</button></div>`;
}
function bindFavRow(root, role, onPick) {
  $$('[data-favadd]', root).forEach(b => b.onclick = () => openPicker('Agregar a Mis campeones (' + U.ROLE_NAMES[role] + ')', async (id) => { if (id && !isFav(id, role)) { await toggleFav(id, role); onPick && onPick(null); } }, role, false));
  $$('[data-favx]', root).forEach(x => x.onclick = async (e) => { e.stopPropagation(); await toggleFav(x.dataset.favx, role); onPick && onPick(null); });
  $$('[data-favgo]', root).forEach(c => c.onclick = () => onPick && onPick(c.dataset.favgo));
}
