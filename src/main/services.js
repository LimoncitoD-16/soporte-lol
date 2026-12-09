// Lógica central: une Data Dragon, el cliente local (LCU), la partida en vivo y la API opcional de Riot.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const dd = require('./ddragon');
const lcu = require('./lcu');
const live = require('./liveclient');
const riot = require('./riotapi');
const A = require('./knowledge/analysis');
const builds = require('./knowledge/builds');
const TF = require('./knowledge/teamfight');
const draft = require('./knowledge/draft');
const styles = require('./knowledge/styles');
const skills = require('./knowledge/skills');
const coach = require('./coach');

let emit = () => {};
function onEmit(fn) { emit = fn; }

const S = {
  lcu: { connected: false, error: 'Buscando cliente…', phase: 'None', me: null },
  champSelect: null,      // { myTeam, theirTeam, bans, myChampion, myRole }
  lastBans: { my: [], their: [] },
  liveGame: null,         // datos de la partida en vivo
  timers: [],
  processedEvents: new Set(),
  liveGameId: null,
  overlayBuild: null,
  meta: { tiers: {} }
};

// ------------- Meta editable -------------
function loadMeta() {
  const f = path.join(app.getPath('userData'), 'meta.json');
  try { S.meta = JSON.parse(fs.readFileSync(f, 'utf8')); if (!S.meta.tiers) S.meta.tiers = {}; }
  catch {
    S.meta = { _ayuda: 'Pon aquí tiers de campeones para ajustar el draft. Valores: S, A, B, C. Usa el id de Data Dragon (ej. MonkeyKing = Wukong).', tiers: {} };
    try { fs.writeFileSync(f, JSON.stringify(S.meta, null, 2)); } catch { /* ignore */ }
  }
}
function metaPath() { return path.join(app.getPath('userData'), 'meta.json'); }

// ------------- Utilidades de campeones -------------
const champByKey = (k) => dd.state.byKey[String(k)];
const champById = (id) => dd.state.champions[id];
function champFromLiveName(p) {
  const raw = (p.rawChampionName || '').replace('game_character_displayname_', '');
  if (raw && dd.state.champions[raw]) return dd.state.champions[raw];
  const name = (p.championName || '').toLowerCase();
  return Object.values(dd.state.champions).find(c => c.name.toLowerCase() === name || c.id.toLowerCase() === name.replace(/[^a-z]/g, ''));
}
const lite = (c) => c ? { id: c.id, key: c.key, name: c.name, image: c.image.full } : null;

// ------------- Bucle del cliente LCU -------------
// Eventos instantáneos del cliente: cada pick, ban o cambio de campeón se procesa al momento.
let _csBusy = false; let _csNext = null;
async function onCsEvent(data, type) {
  if (type === 'Delete' || !data) return;
  if (_csBusy) { _csNext = data; return; }
  _csBusy = true;
  try { S.lcu.phase = 'ChampSelect'; await readChampSelect(data); } catch { /* el sondeo lo vuelve a intentar */ }
  _csBusy = false;
  if (_csNext) { const d = _csNext; _csNext = null; onCsEvent(d, 'Update'); }
}
lcu.onEvent('/lol-champ-select/v1/session', onCsEvent);
lcu.onEvent('/lol-gameflow/v1/gameflow-phase', () => { pollLcu().catch(() => {}); });

async function pollLcu() {
  if (S._polling) return; S._polling = true;
  try {
    const st = lcu.status();
    if (!st.connected) await lcu.connect();
    const me = await lcu.api.currentSummoner();
    const phase = await lcu.api.gameflowPhase().catch(() => 'None');
    const changed = !S.lcu.connected || S.lcu.phase !== phase;
    if (S.lcu.connected && ['InProgress', 'Reconnect'].includes(S.lcu.phase) && ['WaitingForStats', 'PreEndOfGame', 'EndOfGame', 'Lobby', 'None'].includes(phase)) setTimeout(() => postGameSummary(0), 4000);
    S.lcu = { connected: true, error: null, phase, me: { gameName: me.gameName, tagLine: me.tagLine, puuid: me.puuid, level: me.summonerLevel, iconId: me.profileIconId, summonerId: me.summonerId } };
    lcu.ensureSocket();
    if (phase === 'ChampSelect') await readChampSelect();
    else if (S.champSelect && phase !== 'ChampSelect') { S.champSelect = null; S._csSig = null; emit('champSelect', null); }
    if (['GameStart', 'InProgress'].includes(phase) && !S.scout && !S._scoutBusy) { S._scoutBusy = true; lcu.api.gameflowSession().then(startScout).catch((e) => require('./log').log('Explorador de partida falló:', e.message)).finally(() => { S._scoutBusy = false; }); }
    if (['Lobby', 'Matchmaking', 'ReadyCheck', 'ChampSelect', 'None', 'EndOfGame', 'PreEndOfGame', 'WaitingForStats'].includes(phase) && S.scout) { S.scout = null; emit('scout', null); }
    if (changed && phase === 'Matchmaking') { S._csGame = null; resetGameState('buscando partida'); }
    if (phase === 'ReadyCheck') autoAccept().catch(() => {});
    if (changed && (phase === 'EndOfGame' || (!S._lpFirst && phase !== 'InProgress'))) { S._lpFirst = true; setTimeout(() => snapshotLP().catch(() => {}), phase === 'EndOfGame' ? 12000 : 3000); if (phase === 'EndOfGame') setTimeout(() => snapshotLP().catch(() => {}), 70000); }
    if (changed) { emit('lcu', S.lcu); require('./log').log('Cliente LoL conectado, fase', phase); }
  } catch (e) {
    const was = S.lcu.connected;
    S.lcu = { connected: false, error: lcu.status().error || e.message, phase: 'None', me: null };
    if (was || !S._emittedOff) { emit('lcu', S.lcu); S._emittedOff = true; }
  }
  finally { S._polling = false; }
}

async function readChampSelect(session) {
  const s = session || await lcu.api.champSelect();
  if (!s) return;
  const csKey = String(s.gameId || '') + ':' + String(s.localPlayerCellId);
  if (S._csGame !== csKey) { S._csGame = csKey; resetGameState('nueva selección de campeones'); if (S.scout) { S.scout = null; emit('scout', null); } }
  const pickId = (p) => p.championId || p.championPickIntent || 0;
  const myTeam = (s.myTeam || []).map(p => ({ cellId: p.cellId, champion: lite(champByKey(pickId(p))), locked: !!p.championId, role: p.assignedPosition ? p.assignedPosition.toUpperCase() : '', puuid: p.puuid, name: p.gameName ? p.gameName + '#' + p.tagLine : '', isMe: p.cellId === s.localPlayerCellId }));
  const theirTeam = (s.theirTeam || []).map(p => ({ cellId: p.cellId, champion: lite(champByKey(pickId(p))), role: p.assignedPosition ? p.assignedPosition.toUpperCase() : '' }));
  const bans = { my: [], their: [] };
  if (s.bans) {
    bans.my = (s.bans.myTeamBans || []).map(champByKey).filter(Boolean).map(lite);
    bans.their = (s.bans.theirTeamBans || []).map(champByKey).filter(Boolean).map(lite);
  }
  // en algunos modos los bans vienen solo en "actions"
  if (!bans.my.length && !bans.their.length && Array.isArray(s.actions)) {
    const myCells = new Set(myTeam.map(p => p.cellId));
    for (const turn of s.actions) for (const a of turn) if (a.type === 'ban' && a.completed && a.championId) (myCells.has(a.actorCellId) ? bans.my : bans.their).push(lite(champByKey(a.championId)));
  }
  S.lastBans = bans;
  const meCell = myTeam.find(p => p.isMe);
  let myLocked = false;
  if (Array.isArray(s.actions)) for (const turn of s.actions) for (const a of turn) if (a.type === 'pick' && a.actorCellId === s.localPlayerCellId && a.completed) myLocked = true;
  // ¿De quién es el turno? (para decirte qué hacer ahora)
  let turn = null; let myBan = null; let myPick = null;
  if (Array.isArray(s.actions)) for (const t of s.actions) for (const a of t) {
    if (a.actorCellId !== s.localPlayerCellId) continue;
    if (a.type === 'ban') myBan = { id: a.id, done: !!a.completed, active: !!a.isInProgress, champ: a.championId ? (champByKey(a.championId) || {}).id : null };
    if (a.type === 'pick') myPick = { id: a.id, done: !!a.completed, active: !!a.isInProgress, champ: a.championId ? (champByKey(a.championId) || {}).id : null };
  }
  const phase = (s.timer && s.timer.phase) || '';
  if (myBan && myBan.active) turn = 'ban'; else if (myPick && myPick.active) turn = 'pick';
  const cs = { myTeam, theirTeam, bans, myChampion: meCell && meCell.champion, myRole: (meCell && meCell.role) || '', phase, turn, myBan: myBan && { done: myBan.done, champ: myBan.champ }, myPick: myPick && { done: myPick.done, champ: myPick.champ } };
  // Objetivo de esta partida (opcional) y aviso del pool (opcional)
  const set = require('./store').get().settings;
  if (set.goals && set.goals.on) { ensureGoal(cs.myRole, 'cs:' + (s.gameId || '')); cs.goal = S.goal; }
  if (set.pool && set.pool.on && cs.myChampion && !myLocked) { try { cs.poolWarn = coach.poolWarning(ownGames(), cs.myChampion.key, cs.myRole, idealPool()); } catch { cs.poolWarn = null; } }
  S._csActions = { ban: myBan, pick: myPick };
  const sig = JSON.stringify(cs);
  if (sig !== S._csSig) {
    S._csSig = sig; S.champSelect = cs; emit('champSelect', cs); refreshActiveNotes();
    if (cs.myChampion) setOverlayBuild(cs.myChampion.id, cs.myRole || null, cs.theirTeam.map(p => p.champion).filter(Boolean).map(c => c.id));
  }
  // Importación automática al fijar campeón (opcional, en Ajustes)
  if (S.autoImport && myLocked && cs.myChampion && S._autoImported !== s.gameId + ':' + cs.myChampion.id && S.overlayBuild && S.overlayBuild.champion.id === cs.myChampion.id) {
    S._autoImported = s.gameId + ':' + cs.myChampion.id;
    const msgs = [];
    try { msgs.push(await importRunes(S.overlayBuild)); } catch (e) { msgs.push('Runas: ' + e.message); }
    try { msgs.push(await importSpells(S.overlayBuild)); } catch (e) { msgs.push('Hechizos: ' + e.message); }
    emit('autoImported', msgs);
  }
}

// Marca (sin confirmar) un campeón para banear o elegir en el cliente. Tú confirmas con el botón de LoL.
async function champSelectHover({ type, champ }) {
  if (S.lcu.phase !== 'ChampSelect') throw new Error('Solo funciona durante la selección de campeones.');
  const c = champById(champ); if (!c) throw new Error('Campeón no encontrado.');
  await readChampSelect();
  const a = S._csActions && S._csActions[type];
  if (!a) throw new Error(type === 'ban' ? 'En este modo no hay bans.' : 'No encontré tu turno de elección.');
  if (a.done) throw new Error(type === 'ban' ? 'Ya baneaste en esta partida.' : 'Ya fijaste tu campeón.');
  if (type === 'ban' && !a.active) throw new Error('Aún no es tu turno de banear. Cuando lo sea, vuelve a tocar el botón.');
  await lcu.request('/lol-champ-select/v1/session/actions/' + a.id, 'PATCH', { championId: Number(c.key) });
  return type === 'ban' ? c.name + ' marcado para banear. Confírmalo en LoL con "Banear".' : c.name + (a.active ? ' marcado. Confírmalo en LoL con "Fijar".' : ' declarado como tu intención de pick.');
}

// ------------- Bucle de partida en vivo -------------
const RESPAWN = { Dragon: 300, Elder: 360, Baron: 360, Inhib: 300 };
// Fin de partida: se limpia todo (timers, recordatorios, voz) para que no siga contando cosas
function endLive(reason) {
  if (!S.liveGame && !S.timers.some(t => t.auto)) return;
  require('./log').log('Partida terminada (' + reason + '): limpiando timers y avisos');
  S.liveGame = null; S.processedEvents.clear(); S.liveGameId = null; S._rem = null; S._voice = null; S._fight = null; S._fightSig = null; S.lane = null; S._laneFor = null; S._clockFor = null;
  S.timers = []; emitTimers(); S.overlayPinned = null; S._skillSig = null; S._guide = null;
  emit('lane', null); emit('liveGame', null); refreshActiveNotes();
}
async function pollLive(settings) {
  // Si el cliente dice que ya no estás en partida (pantalla de fin, lobby…), no se lee nada más
  if (S.lcu.connected && !['InProgress', 'Reconnect', 'GameStart'].includes(S.lcu.phase)) { endLive('fase ' + S.lcu.phase); return; }
  let data;
  try { data = await live.allGameData(); }
  catch { if (S.liveGame) endLive('sin datos en vivo'); return; }
  if (!data || !data.allPlayers) return;
  const evs = (data.events && data.events.Events) || [];
  if (evs.some(e => e.EventName === 'GameEnd')) { S._endedAt = Date.now(); endLive('evento de fin'); return; }
  const gameTime = data.gameData ? data.gameData.gameTime : 0;
  const active = data.activePlayer || {};
  const activeName = active.riotId || active.summonerName;
  const me = data.allPlayers.find(p => (p.riotId || p.summonerName) === activeName);
  const myTeam = me ? me.team : 'ORDER';
  const players = data.allPlayers.map(p => {
    const c = champFromLiveName(p);
    return {
      riotId: p.riotId || (p.riotIdGameName ? p.riotIdGameName + '#' + p.riotIdTagLine : p.summonerName),
      champion: lite(c), team: p.team, ally: p.team === myTeam, position: p.position || '', level: p.level,
      kda: p.scores ? `${p.scores.kills}/${p.scores.deaths}/${p.scores.assists}` : '', cs: p.scores ? p.scores.creepScore : 0,
      ward: p.scores ? p.scores.wardScore : 0, dead: p.isDead, respawn: p.respawnTimer,
      spells: p.summonerSpells ? [p.summonerSpells.summonerSpellOne, p.summonerSpells.summonerSpellTwo].map(s => s && (s.rawDisplayName || '').split('_')[2]).map(k => k && dd.state.spells[k] ? { id: k, name: dd.state.spells[k].name, image: dd.state.spells[k].image.full, cooldown: dd.state.spells[k].cooldown[0] } : null) : [],
      items: (p.items || []).map(i => ({ id: i.itemID, name: i.displayName })),
      isMe: p === me
    };
  });
  const gameId = (data.gameData && data.gameData.gameMode) + '-' + players.map(p => p.riotId).join('|');
  // El Live API ya responde durante la pantalla de carga (con el reloj en 0). La partida "empieza" de verdad cuando el reloj corre.
  if (gameTime >= 2 && S._clockFor !== gameId) { S._clockFor = gameId; emit('gameClock', { gameId, gameTime }); }
  if (gameId !== S.liveGameId) { S.liveGameId = gameId; S.processedEvents.clear(); S.timers = S.timers.filter(t => !t.auto); emitTimers(); }

  // Timers automáticos desde eventos oficiales de la partida
  if (settings.autoTimers && data.events && data.events.Events) {
    for (const ev of data.events.Events) {
      if (S.processedEvents.has(ev.EventID)) continue;
      S.processedEvents.add(ev.EventID);
      let label = null; let dur = 0;
      if (ev.EventName === 'DragonKill') { if (ev.DragonType === 'Elder') { label = 'Dragón Ancestral'; dur = RESPAWN.Elder; } else { label = 'Dragón'; dur = RESPAWN.Dragon; } }
      else if (ev.EventName === 'BaronKill') { label = 'Barón Nashor'; dur = RESPAWN.Baron; }
      else if (ev.EventName === 'InhibKilled') { label = 'Inhibidor'; dur = RESPAWN.Inhib; }
      if (label) {
        const remaining = dur - (gameTime - ev.EventTime);
        if (remaining > 5) addTimer({ label, seconds: remaining, total: dur, kind: 'objetivo', auto: true });
      }
    }
  }
  // Siguiente habilidad a subir (según tu nivel, tus puntos y cómo va tu partida)
  let nextSkill = null;
  try {
    const myC = me && champFromLiveName(me);
    if (myC && active.abilities) {
      const sc = me.scores || {};
      const behind = (sc.deaths || 0) >= (sc.kills || 0) + 3; const ahead = (sc.kills || 0) >= (sc.deaths || 0) + 3;
      const sig = myC.id + (behind ? 'b' : ahead ? 'a' : 'n');
      if (S._skillSig !== sig) {
        S._skillSig = sig;
        const enemyIds = players.filter(p => !p.ally && p.champion).map(p => p.champion.id);
        S._guide = await champGuide(myC.id, { role: (me.position || '').toUpperCase() || null, enemies: enemyIds, behind, ahead }).catch(() => null);
      }
      const g = S._guide;
      if (g && g.plan) {
        const lv = { Q: active.abilities.Q && active.abilities.Q.abilityLevel, W: active.abilities.W && active.abilities.W.abilityLevel, E: active.abilities.E && active.abilities.E.abilityLevel, R: active.abilities.R && active.abilities.R.abilityLevel };
        const n = skills.nextSkill(g.plan, lv, active.level || 1, g.start);
        nextSkill = { next: n, max: g.plan.max, notes: g.plan.notes.slice(0, 1), easy: g.combos.facil };
      }
    }
  } catch { /* opcional */ }
  // Peleas en equipo: prioridad, a quién proteger e ítems contra el que va fed
  let fight = null;
  const fsig = JSON.stringify([Math.floor(gameTime / 60), players.map(p => [p.kda, p.level, p.items.map(i => i.id).join(',')])]);
  if (fsig !== S._fightSig) { S._fightSig = fsig; try { S._fight = TF.analyze(dd.state, players, (p) => p.champion && champById(p.champion.id), gameTime); } catch (e) { S._fight = null; } }
  fight = S._fight;
  const myGold = Math.floor(active.currentGold || 0);
  // Objetivo de la partida (opcional) y consejos contra tu rival de línea
  const set = require('./store').get().settings;
  let goal = null;
  if (set.goals && set.goals.on) { if (!S.goal) ensureGoal((me && (me.position || '').toUpperCase()) || '', 'live'); goal = S.goal ? { ...S.goal, progress: null } : null; }
  if (set.laneTips !== false && me && S._laneFor !== S.liveGameId) { S._laneFor = S.liveGameId; buildLane(champFromLiveName(me), (me.position || '').toUpperCase(), data.allPlayers.filter(p => p.team !== myTeam).map(p => ({ champion: champFromLiveName(p), position: p.position || '' }))).catch(() => {}); }
  const lg = { gameTime, mode: data.gameData && data.gameData.gameMode, players, myTeam, bans: S.lastBans, nextSkill, fight, myGold, lane: set.laneTips !== false ? S.lane : null };
  if (goal) { goal.progress = coach.goalProgress(goal, lg); lg.goal = goal; }
  const sig = JSON.stringify([lg.goal && lg.goal.progress, lg.lane && lg.lane.opponent.id, players.map(p => [p.riotId, p.kda, p.cs, p.level, p.dead, p.items.length]), nextSkill && nextSkill.next, Math.floor(myGold / 50), fight && [fight.focus && fight.focus.id, fight.items.map(i => i.vs + i.items.map(x => x.id).join())]]);
  const first = !S.liveGame;
  S.liveGame = lg;
  if (first) { S._rem = null; refreshActiveNotes(); }
  try { reminders(data, me, gameTime); } catch { /* opcional */ }
  if (first || sig !== S._lgSig) { S._lgSig = sig; emit('liveGame', lg); }
  if (first && me) {
    const myC = champFromLiveName(me);
    const pos = (me.position || '').toUpperCase();
    if (myC) setOverlayBuild(myC.id, pos || null, players.filter(p => !p.ally && p.champion).map(p => p.champion.id));
  }
}

// ------------- Timers -------------
let timerSeq = 1;
function addTimer({ label, seconds, total, kind = 'manual', auto = false }) {
  const t = { id: timerSeq++, label, endsAt: Date.now() + seconds * 1000, total: total || seconds, kind, auto };
  S.timers.push(t); emitTimers(); return t;
}
function removeTimer(id) { S.timers = S.timers.filter(t => t.id !== id); emitTimers(); }
function clearTimers() { S.timers = []; emitTimers(); }
function emitTimers() { emit('timers', S.timers); }
setInterval(() => {
  const now = Date.now();
  const before = S.timers.length;
  S.timers = S.timers.filter(t => now - t.endsAt < 8000); // deja ver "¡Listo!" 8 s
  if (S.timers.length !== before) emitTimers();
}, 1000);

// ------------- Builds -------------
function buildFor(champId, role, enemyIds = []) {
  const c = champById(champId);
  if (!c) throw new Error('Campeón no encontrado: ' + champId);
  const rolesKnown = require('./knowledge/champions').rolesOf(c);
  const r = role || rolesKnown[0] || 'MIDDLE';
  const enemies = enemyIds.map(champById).filter(Boolean);
  const b = builds.build(dd.state, c, r, enemies);
  b.possibleRoles = rolesKnown;
  return b;
}
// Rival de línea actual (si lo hay) para un campeón propio
function currentOpponent(champId, role, enemyIds = []) {
  const c = champById(champId); if (!c) return null;
  const r = role || require('./knowledge/champions').rolesOf(c)[0] || 'MIDDLE';
  if (S.lane && S.lane.opponent && (!S.lane.me || S.lane.me.id === c.id)) { const o = champById(S.lane.opponent.id); if (o && enemyIds.map(x => (champById(x) || {}).id).includes(o.id)) return o; }
  const pos = new Map(((S.champSelect && S.champSelect.theirTeam) || []).filter(p => p.champion).map(p => [p.champion.id, p.role]));
  return coach.guessOpponent(r, enemyIds.map(champById).filter(Boolean).map(e => ({ champion: e, position: pos.get(e.id) || '' })));
}
function counterFor(champId, role, enemyIds, oppId) {
  const c = champById(champId); if (!c) return null;
  const opp = oppId ? champById(oppId) : currentOpponent(champId, role, enemyIds);
  if (!opp || opp.id === c.id) return null;
  try { return require('./knowledge/counter').counterBuild(dd.state, buildFor(champId, role, enemyIds.length ? enemyIds : [opp.id]), c, opp); } catch (e) { require('./log').log('Build contra rival falló:', e.message); return null; }
}
// Build del overlay automática (la de "Contra tu rival" si ya se sabe quién es). Si TÚ elegiste una build para ese
// campeón, se respeta y no se cambia sola.
function setOverlayBuild(champId, role, enemyIds = [], { force = false } = {}) {
  const c = champById(champId); if (!c) return;
  if (S.overlayPinned && !force) {
    if (S.overlayPinned.champId === c.id) return;
    S.overlayPinned = null;            // cambiaste de campeón: vuelve lo automático
  }
  S._obArgs = { champId: c.id, role, enemyIds };
  try {
    const b = counterFor(c.id, role, enemyIds) || buildFor(c.id, role, enemyIds);
    const sig = JSON.stringify([b.champion.id, b.role, b.archetypeName, (b.core || []).map(x => x.id), b.runes && b.runes.keystone && b.runes.keystone.id]);
    if (sig === S._obSig) return;
    S._obSig = sig; S.overlayBuild = b; emit('overlayBuild', b);
  } catch (e) { console.error(e); }
}
function pinOverlayBuild(b) {
  if (!b || !b.champion) throw new Error('Build no válida.');
  S.overlayPinned = { champId: b.champion.id, at: Date.now() };
  S.overlayBuild = b; S._obSig = null; emit('overlayBuild', b);
  require('./log').log('Build del overlay fijada por ti:', b.champion.name, b.archetypeName || '');
  return true;
}
// Todo lo de la partida anterior se borra: rival, objetivo, build del overlay, jugadores…
function resetGameState(why) {
  const had = S.lane || S.overlayBuild || S.scout || S.overlayPinned;
  S.lane = null; S._laneFor = null; emit('lane', null);
  S.overlayPinned = null; S._obSig = null; S._obArgs = null;
  if (S.overlayBuild) { S.overlayBuild = null; emit('overlayBuild', null); }
  if (S._goalFor !== 'manual' && S.goal) { S.goal = null; S._goalFor = null; emit('goals', goalsInfo()); }
  S._skillSig = null; S._guide = null; S._csSig = null; S._autoImported = null;
  if (had) require('./log').log('Datos de la partida anterior borrados (' + why + ')');
}

// ------------- Draft -------------
async function myPool() {
  try {
    if (!S.lcu.connected || !S.lcu.me) return A.poolFrom(ownGames());
    if (S._poolCache && Date.now() - S._poolCache.at < 10 * 60000) return S._poolCache.pool;
    const games = await lcuMatches(S.lcu.me.puuid, 20, 0);
    recordHistory(games);
    const pool = A.poolFrom(ownGames());
    try {
      const mastery = await lcu.api.localMastery();
      for (const m of (mastery || [])) { const k = String(m.championId); pool[k] = pool[k] || { games: 0, wins: 0 }; pool[k].mastery = m.championPoints; }
    } catch { /* sin maestrías */ }
    S._poolCache = { at: Date.now(), pool };
    return pool;
  } catch { return {}; }
}
async function draftSuggest({ role, me = null, partner = null, allies = [], enemies = [], bans = [] }) {
  let pro = null; try { if (require('./store').get().settings.proStats !== false) pro = require('./meta').champMeta(role); } catch { pro = null; }
  const pool = await myPool();
  const favs = ((require('./store').get().settings.favorites || {})[role]) || [];
  return draft.suggest(dd.state, {
    role, pro, me: me ? champById(me) : null, partner: partner ? champById(partner) : null, allies: allies.map(champById).filter(Boolean), enemies: enemies.map(champById).filter(Boolean),
    bans, pool, meta: S.meta, favorites: favs
  });
}

// ------------- Historial -------------
async function lcuMatches(puuid, n = 10, detailed = 10) {
  const list = await lcu.api.matchList(puuid, n);
  const games = (list && list.games && list.games.games) || [];
  const out = [];
  for (let i = 0; i < games.length; i++) {
    let g = games[i];
    if (i < detailed) { try { g = await lcu.api.game(g.gameId); } catch { /* usa la versión corta */ } }
    const norm = A.fromLcu(g, puuid);
    if (norm) out.push(norm);
  }
  return out;
}
async function riotMatches(puuid, n = 10) {
  const ids = await riot.api.matchIds(puuid, n);
  const out = [];
  for (const id of ids) { try { const m = await riot.api.match(id); const g = A.fromRiot(m, puuid); if (g) out.push(g); } catch (e) { if (e.status === 429 || e.status === 403) throw e; } }
  return out;
}
function decorate(games) {
  return games.map(g => {
    const c = champByKey(g.championId) || (g.championName && Object.values(dd.state.champions).find(x => x.name.toLowerCase() === g.championName.toLowerCase() || x.id.toLowerCase() === g.championName.toLowerCase()));
    return { ...g, champion: lite(c), roleName: A.ROLE_NAMES[g.role] || '—', fb: A.feedback(g) };
  }).sort((a, b) => b.creation - a.creation);
}
function rankedFromLcu(r) {
  const q = (r && r.queueMap) || {};
  const pick = (x) => x && x.tier && x.tier !== 'NONE' && x.tier !== '' ? { tier: x.tier, division: x.division === 'NA' ? '' : x.division, lp: x.leaguePoints, wins: x.wins, losses: x.losses } : null;
  return { solo: pick(q.RANKED_SOLO_5x5), flex: pick(q.RANKED_FLEX_SR) };
}
function rankedFromRiot(entries) {
  const f = (q) => { const e = (entries || []).find(x => x.queueType === q); return e ? { tier: e.tier, division: e.rank, lp: e.leaguePoints, wins: e.wins, losses: e.losses } : null; };
  return { solo: f('RANKED_SOLO_5x5'), flex: f('RANKED_FLEX_SR') };
}
function masteryLite(list) {
  return (list || []).slice(0, 5).map(m => ({ champion: lite(champByKey(m.championId)), level: m.championLevel, points: m.championPoints })).filter(m => m.champion);
}

// Perfil propio: primero el cliente local (sin key); si no, la API con key
async function myProfile(settings) {
  const manual = decorate((require('./store').get().manualMatches || []).map(A.fromManual));
  if (S.lcu.connected && S.lcu.me) {
    const me = S.lcu.me;
    const [ranked, mastery, games] = await Promise.all([
      lcu.api.currentRanked().catch(() => null), lcu.api.localMastery().catch(() => []), lcuMatches(me.puuid, 20, 10).catch(() => [])
    ]);
    const matches = decorate(games);
    recordHistory(games);
    return { source: 'cliente', riotId: me.gameName + '#' + me.tagLine, level: me.level, iconId: me.iconId, ranked: rankedFromLcu(ranked), mastery: masteryLite((mastery || []).sort((a, b) => b.championPoints - a.championPoints)), matches, manual, summary: A.aggregate(matches.concat(manual)) };
  }
  if (riot.hasKey() && settings.riotId && settings.riotId.includes('#')) {
    const p = await lookupRiot(settings.riotId);
    recordHistory(p.matches);
    return { ...p, manual, summary: A.aggregate(p.matches.concat(manual)) };
  }
  return { source: 'manual', riotId: settings.riotId || '', manual, matches: [], summary: A.aggregate(manual), notice: 'Abre el cliente de LoL para cargar tu perfil automáticamente (no necesita API key). También puedes registrar partidas a mano.' };
}

async function lookupRiot(riotId) {
  const [name, tag] = splitRiotId(riotId);
  const acc = await riot.api.accountByRiotId(name, tag);
  const [sum, league, mastery, games] = await Promise.all([
    riot.api.summonerByPuuid(acc.puuid).catch(() => null), riot.api.leagueByPuuid(acc.puuid).catch(() => []),
    riot.api.masteryTop(acc.puuid, 5).catch(() => []), riotMatches(acc.puuid, 10)
  ]);
  const matches = decorate(games);
  return { source: 'api', puuid: acc.puuid, riotId: acc.gameName + '#' + acc.tagLine, level: sum && sum.summonerLevel, iconId: sum && sum.profileIconId, ranked: rankedFromRiot(league), mastery: masteryLite(mastery), matches, summary: A.aggregate(matches) };
}

async function lookupLcu(riotId, puuidKnown) {
  let s;
  if (puuidKnown) s = await lcu.api.summonerByPuuid(puuidKnown);
  else s = await lcu.api.summonerByRiotId(riotId);
  if (!s || !s.puuid) throw new Error('Jugador no encontrado.');
  const [ranked, mastery, games] = await Promise.all([
    lcu.api.rankedByPuuid(s.puuid).catch(() => null), lcu.api.masteryTop(s.puuid, s.summonerId).catch(() => []), lcuMatches(s.puuid, 10, 10).catch(() => [])
  ]);
  const matches = decorate(games);
  return { source: 'cliente', puuid: s.puuid, riotId: (s.gameName || s.displayName) + (s.tagLine ? '#' + s.tagLine : ''), level: s.summonerLevel, iconId: s.profileIconId, ranked: rankedFromLcu(ranked), mastery: masteryLite(mastery), matches, summary: A.aggregate(matches), privacy: s.privacy };
}

function splitRiotId(id) {
  const i = (id || '').lastIndexOf('#');
  if (i < 1) throw Object.assign(new Error('Escribe el Riot ID completo: nombre#tag (ej. Faker#KR1).'), { status: 400 });
  return [id.slice(0, i).trim(), id.slice(i + 1).trim()];
}

async function lookupPlayer(riotId, puuid) {
  if (!puuid) splitRiotId(riotId);
  const errors = [];
  if (riot.hasKey()) {
    try { return await lookupRiot(riotId); }
    catch (e) { errors.push(e.message); if (e.status === 404 && !S.lcu.connected) throw e; }
  }
  if (S.lcu.connected) {
    try { const r = await lookupLcu(riotId, puuid); if (errors.length) r.notice = 'API de Riot: ' + errors[0] + ' Se usaron datos del cliente local.'; return r; }
    catch (e) { errors.push('Cliente: ' + e.message); }
  }
  if (!riot.hasKey() && !S.lcu.connected) throw new Error('Para buscar jugadores abre el cliente de LoL (sin key) o agrega una API key de Riot en Ajustes.');
  throw new Error(errors.join(' · '));
}

// Partida en vivo con los dos equipos y baneos
async function liveTeams(settings) {
  if (S.liveGame) {
    const allies = S.liveGame.players.filter(p => p.ally); const enemies = S.liveGame.players.filter(p => !p.ally);
    let bans = S.lastBans;
    if (riot.hasKey() && S.lcu.me && (!bans.my.length && !bans.their.length)) {
      try { const g = await riot.api.activeGame(S.lcu.me.puuid); if (g && g.bannedChampions) { const myTeamId = (g.participants.find(p => p.puuid === S.lcu.me.puuid) || {}).teamId; bans = { my: g.bannedChampions.filter(b => b.teamId === myTeamId).map(b => lite(champByKey(b.championId))).filter(Boolean), their: g.bannedChampions.filter(b => b.teamId !== myTeamId).map(b => lite(champByKey(b.championId))).filter(Boolean) }; } } catch { /* opcional */ }
    }
    return { state: 'enPartida', allies, enemies, bans, gameTime: S.liveGame.gameTime };
  }
  if (S.champSelect) {
    return { state: 'seleccion', allies: S.champSelect.myTeam.map(p => ({ riotId: p.name, champion: p.champion, position: p.role, ally: true, puuid: p.puuid, isMe: p.isMe })), enemies: S.champSelect.theirTeam.map(p => ({ riotId: '', champion: p.champion, position: p.role, ally: false })), bans: S.champSelect.bans };
  }
  // Partida en curso de otro jugador (requiere key)
  if (riot.hasKey() && settings.riotId && settings.riotId.includes('#')) {
    const [n, t] = splitRiotId(settings.riotId);
    const acc = await riot.api.accountByRiotId(n, t);
    const g = await riot.api.activeGame(acc.puuid);
    if (!g) return { state: 'ninguna', message: 'No estás en partida ahora mismo.' };
    const myTeamId = (g.participants.find(p => p.puuid === acc.puuid) || {}).teamId;
    const map = (p) => ({ riotId: p.riotId, puuid: p.puuid, champion: lite(champByKey(p.championId)), ally: p.teamId === myTeamId, spells: [p.spell1Id, p.spell2Id].map(k => dd.state.spellByKey[k]).filter(Boolean).map(s => ({ id: s.id, name: s.name, image: s.image.full, cooldown: s.cooldown[0] })) });
    return { state: 'enPartida', allies: g.participants.filter(p => p.teamId === myTeamId).map(map), enemies: g.participants.filter(p => p.teamId !== myTeamId).map(map), bans: { my: g.bannedChampions.filter(b => b.teamId === myTeamId).map(b => lite(champByKey(b.championId))).filter(Boolean), their: g.bannedChampions.filter(b => b.teamId !== myTeamId).map(b => lite(champByKey(b.championId))).filter(Boolean) } };
  }
  return { state: 'ninguna', message: S.lcu.connected ? 'No estás en selección de campeones ni en partida.' : 'Abre el cliente de LoL: la partida en vivo se detecta sola.' };
}


// ------------- Estilos y Randomizer -------------
function styleBuild(champId, role, styleKey) {
  const c = champById(champId); if (!c) throw new Error('Campeón no encontrado: ' + champId);
  return styles.styleBuild(dd.state, c, role, styleKey);
}
// ------------- Opciones de build (al menos 3 por campeón) -------------
// 1) Recomendada · 2) Tu build (lo que tú compras con ese campeón, según tu historial)
// 3) La de los mejores (si ya hay partidas) · 4+) Los estilos que mejor le quedan al campeón
function myItemsFor(c, role) {
  const B = builds; const D = dd.state;
  let games = ownGames().filter(g => String(g.championId) === String(c.key) && (g.items || []).length);
  const inRole = games.filter(g => g.role === role); if (inRole.length >= 2) games = inRole;
  if (games.length < 2) return null;
  const cnt = {}; const boots = {}; const pos = {};
  for (const g of games) {
    (g.items || []).forEach((id, i) => {
      const it = D.items[String(id)]; if (!it) return;
      if (B.isBoots(it)) boots[id] = (boots[id] || 0) + 1;
      else if (B.isLegendary(it)) { cnt[id] = (cnt[id] || 0) + 1; pos[id] = (pos[id] || 0) + i; }
    });
  }
  const core = Object.keys(cnt).filter(id => cnt[id] >= 2 || games.length <= 3).sort((a, b) => cnt[b] - cnt[a] || pos[a] / cnt[a] - pos[b] / cnt[b]).slice(0, 5);
  if (core.length < 2) return null;
  const boot = Object.keys(boots).sort((a, b) => boots[b] - boots[a])[0];
  const wins = games.filter(g => g.win).length;
  return { ids: boot ? [core[0], boot, ...core.slice(1)] : core, games: games.length, wins };
}
function buildOptions(champId, role, enemyIds = [], vsId = null) {
  const c = champById(champId); if (!c) throw new Error('Campeón no encontrado: ' + champId);
  const r = role || require('./knowledge/champions').rolesOf(c)[0] || 'MIDDLE';
  const out = [];
  const rec = buildFor(champId, r, enemyIds);
  const sig = (b) => (b.core || []).filter(x => !(dd.state.items[String(x.id)] && builds.isBoots(dd.state.items[String(x.id)]))).slice(0, 4).map(x => x.id).sort().join(',');
  const push = (o) => { if (out.find(x => x.key !== 'contra' && sig(x.build) === sig(o.build) && sig(o.build))) return; out.push(o); };
  const ctr = counterFor(c.id, r, enemyIds, vsId);
  if (ctr) out.push({ key: 'contra', name: 'Contra ' + ctr.counter.opponent.name, sub: ctr.counter.reasons.length + ' ajustes para tu rival de línea', icon: 'shield', build: ctr, counter: ctr.counter.opponent });
  const same = (a, b) => JSON.stringify([a.start, a.core].map(l => (l || []).map(x => x.id))) === JSON.stringify([b.start, b.core].map(l => (l || []).map(x => x.id)));
  if (!ctr || !same(ctr, rec)) push({ key: 'rec', name: 'Recomendada', sub: (rec.archetypeName || 'Build base') + ' · verificada en el parche', icon: 'check', build: rec });
  // Tu build
  const mine = myItemsFor(c, r);
  if (mine) {
    const b = JSON.parse(JSON.stringify(rec));
    b.core = mine.ids.map(id => builds.itemLite(dd.state, id)).filter(Boolean);
    b.archetypeName = 'Tu build'; b.tips = [`Los objetos que más compras con ${c.name} en tus últimas ${mine.games} partidas (${Math.round(mine.wins / mine.games * 100)}% ganadas). Las runas y hechizos son los recomendados.`, ...(rec.tips || [])];
    push({ key: 'tuya', name: 'Tu build', sub: `Tus ${mine.games} partidas · ${Math.round(mine.wins / mine.games * 100)}% ganadas`, icon: 'user', build: b });
  }
  // Lo que usan los mejores
  try {
    const st = require('./store').get().settings;
    if (st.proStats !== false) { const p = META.proBuild(c, r); if (p && p.available && p.core && p.core.length) push({ key: 'pro', name: 'De los mejores', sub: `${p.stats.games} partidas de élite · ${p.stats.winrate}% ganadas`, icon: 'star', build: p }); }
  } catch { /* sin datos de los mejores */ }
  // Estilos que mejor le quedan
  for (const k of styles.suggestedStyles(c, r)) {
    if (out.length >= 5) break;
    try { const b = styles.styleBuild(dd.state, c, r, k); if (b.fit && b.fit.level === 'bajo') continue; push({ key: 'estilo:' + k, name: b.archetypeName.replace(/^Full /, ''), sub: 'Estilo ' + (b.fit && b.fit.level === 'alto' ? '· le queda muy bien' : '· alternativa'), icon: 'build', build: b }); } catch { /* estilo no disponible */ }
  }
  // Siempre al menos 3
  if (out.length < 3) for (const k of ['poder', 'critico', 'luchador', 'vida', 'aceleracion']) { if (out.length >= 3) break; try { const b = styles.styleBuild(dd.state, c, r, k); if (b.fit.level !== 'bajo') push({ key: 'estilo:' + k, name: b.archetypeName.replace(/^Full /, ''), sub: 'Estilo · alternativa', icon: 'build', build: b }); } catch { /* nada */ } }
  return out.map(o => ({ ...o, preview: { items: (o.build.core || []).slice(0, 4), keystone: o.build.runes && o.build.runes.keystone } }));
}
function randomRoll(opts) { return styles.randomRoll(dd.state, opts || {}); }

// ------------- Importar al cliente (un clic) -------------
function needLcu() { if (!S.lcu.connected) throw new Error('Abre el cliente de LoL e inicia sesión para importar.'); }

async function importRunes(b, { replace = false } = {}) {
  needLcu();
  const r = b.runes;
  let shards = (b.shards || []).map(x => x.id);
  // valida los fragmentos con los que acepta el cliente ahora mismo
  try {
    const st = await lcu.request('/lol-perks/v1/styles');
    const mods = ((st && st[0] && st[0].slots) || []).filter(x => x.type === 'kStatMod');
    if (mods.length === 3) shards = mods.map((m, i) => m.perks.includes(shards[i]) ? shards[i] : m.perks[0]);
  } catch { /* usa los propios */ }
  const ids = [r.keystone.id, ...r.primary.map(x => x.id), ...r.secondary.map(x => x.id), ...shards];
  const name = ('SL ' + b.champion.name + ' ' + (b.archetypeName || '')).slice(0, 25).trim();
  const pages = await lcu.request('/lol-perks/v1/pages');
  const inv = await lcu.request('/lol-perks/v1/inventory').catch(() => null);
  const editable = (pages || []).filter(p => p.isDeletable);
  const body = { name, primaryStyleId: r.primaryTree.id, subStyleId: r.secondaryTree.id, selectedPerkIds: ids, current: true };
  // 1) Si ya hay una página de Soporte LoL, se sobrescribe.
  // 2) Si no hay espacio para otra, se sobrescribe la página que tienes seleccionada (sin preguntar, como pediste).
  // 3) Si hay espacio, se crea una nueva.
  let replaced = null;
  const ours = editable.find(p => /^SL /.test(p.name));
  const full = inv && editable.length >= inv.ownedPageCount;
  const target = ours || (full ? (editable.find(p => p.current) || editable[0]) : null);
  if (full && !target) throw new Error('No tienes páginas de runas editables.');
  if (target) {
    if (!ours) replaced = target.name;
    try { await lcu.request('/lol-perks/v1/pages/' + target.id, 'PUT', { ...body, id: target.id, isEditable: true, isActive: true }); }
    catch { await lcu.request('/lol-perks/v1/pages/' + target.id, 'DELETE'); await lcu.request('/lol-perks/v1/pages', 'POST', body); }
    try { await lcu.request('/lol-perks/v1/currentpage', 'PUT', target.id); } catch { /* ya quedó activa */ }
  } else {
    await lcu.request('/lol-perks/v1/pages', 'POST', body);
  }
  return 'Runas importadas como "' + name + '"' + (replaced ? ' (no había espacio: reemplazó la página que tenías seleccionada, "' + replaced + '")' : '') + '.';
}

async function importSpells(b) {
  needLcu();
  if (S.lcu.phase !== 'ChampSelect') throw new Error('Los hechizos solo se pueden poner durante la selección de campeones.');
  const keys = (b.spells || []).map(sp => dd.state.spells[sp.id] && Number(dd.state.spells[sp.id].key)).filter(Boolean);
  if (keys.length < 2) throw new Error('Faltan hechizos válidos.');
  await lcu.request('/lol-champ-select/v1/session/my-selection', 'PATCH', { spell1Id: keys[0], spell2Id: keys[1] });
  return 'Hechizos puestos: ' + b.spells.map(x => x.name).join(' y ') + '. (Destello queda en la tecla ' + (b.spells[0].id === 'SummonerFlash' ? 'D' : 'F') + ').';
}

// Poner cualquier par de hechizos con un clic. Destello se queda en la tecla donde ya lo tienes (D o F).
async function setSpells({ a, b }) {
  needLcu();
  if (S.lcu.phase !== 'ChampSelect') throw new Error('Los hechizos solo se pueden poner durante la selección de campeones.');
  const sa = dd.state.spells[a]; const sb = dd.state.spells[b];
  if (!sa || !sb || a === b) throw new Error('Elige dos hechizos distintos.');
  let flashSlot = 1;
  try {
    const cs = await lcu.api.champSelect();
    const me = (cs.myTeam || []).find(p => p.cellId === cs.localPlayerCellId);
    if (me && Number(me.spell2Id) === 4) flashSlot = 2;
  } catch { /* usa D */ }
  let first = sa; let second = sb;
  if (sb.id === 'SummonerFlash' && flashSlot === 1) { first = sb; second = sa; }
  if (sa.id === 'SummonerFlash' && flashSlot === 2) { first = sb; second = sa; }
  await lcu.request('/lol-champ-select/v1/session/my-selection', 'PATCH', { spell1Id: Number(first.key), spell2Id: Number(second.key) });
  return 'Listo: ' + first.name + ' (D) y ' + second.name + ' (F).';
}

// ------------- Explorador de la pantalla de carga: rango, fortalezas y debilidades -------------
const scoutCache = new Map(); // puuid → { at, data }
// Rango y nivel (rápido: 2 consultas). Lo pesado (historial) va aparte para que la pantalla de carga se llene pronto.
async function scoutQuick(p, queueId) {
  const base = { riotId: p.riotId || '', champion: lite(champByKey(p.championId)), position: (p.selectedPosition || '').toUpperCase(), puuid: p.puuid, isMe: !!p.isMe };
  if (!p.puuid) return { ...base, hidden: true, loading: false };
  const c = scoutCache.get(p.puuid + ':' + p.championId + ':' + queueId);
  if (c && Date.now() - c.at < 20 * 60 * 1000) return { ...base, ...c.data, loading: false, cached: true };
  const [sum, ranked] = await Promise.all([lcu.api.summonerByPuuid(p.puuid).catch(() => null), lcu.api.rankedByPuuid(p.puuid).catch(() => null)]);
  const rk = rankedFromLcu(ranked);
  // Se muestra el rango de la cola que estás jugando (Flex si es Flex); si no tiene, el otro
  const flexFirst = Number(queueId) === 440;
  const rank = flexFirst ? (rk.flex || rk.solo) : (rk.solo || rk.flex);
  const rankQueue = !rank ? null : rank === rk.solo ? 'Solo/Dúo' : 'Flex';
  const riotId = base.riotId || (sum ? (sum.gameName || sum.displayName || '') + (sum.tagLine ? '#' + sum.tagLine : '') : '');
  const tags = [];
  if (sum && sum.summonerLevel && sum.summonerLevel < 35) tags.push({ t: 'Cuenta nueva (nivel ' + sum.summonerLevel + ')', k: 'info' });
  return { ...base, riotId, level: sum && sum.summonerLevel, rank: rank || null, rankQueue, tags, loading: true };
}
async function scoutHistory(p, quick, queueId) {
  if (!p.puuid || quick.cached) return { ...quick, loading: false };
  const games = await lcuMatches(p.puuid, 10, 3).catch(() => []);
  const matches = decorate(games).filter(g => !g.remake);
  const agg = matches.length ? A.aggregate(matches) : null;
  const onChamp = matches.filter(g => String(g.championId) === String(p.championId));
  const champWins = onChamp.filter(g => g.win).length;
  const tags = [...(quick.tags || [])];
  if (agg && agg.streak && agg.streak.count >= 3) tags.unshift({ t: 'Racha de ' + agg.streak.count + (agg.streak.win ? ' victorias' : ' derrotas'), k: agg.streak.win ? 'good' : 'bad' });
  if (matches.length >= 5 && onChamp.length === 0) tags.unshift({ t: 'No ha jugado este campeón últimamente', k: 'bad' });
  else if (onChamp.length >= Math.max(4, matches.length * 0.5)) tags.unshift({ t: 'Main de ' + (quick.champion ? quick.champion.name : 'su campeón'), k: 'good' });
  const data = {
    riotId: quick.riotId, level: quick.level, rank: quick.rank, rankQueue: quick.rankQueue,
    games: matches.length, winrate: agg ? agg.winrate : null, kda: agg && agg.avg ? agg.avg.kda : null,
    champGames: onChamp.length, champWr: onChamp.length ? champWins / onChamp.length : null,
    strengths: agg ? agg.strengths.slice(0, 3) : [], weaknesses: agg ? agg.weaknesses.slice(0, 3) : [],
    exploit: agg && agg.exploit ? agg.exploit.slice(0, 2) : [], tags: tags.slice(0, 3), private: !matches.length
  };
  scoutCache.set(p.puuid + ':' + p.championId + ':' + queueId, { at: Date.now(), data });
  return { ...quick, ...data, loading: false };
}
// Mismo orden que la pantalla de carga de LoL: TOP, JUNGLA, MEDIO, TIRADOR, SOPORTE.
const ROLE_ORDER = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
function normRole(r) { r = String(r || '').toUpperCase(); if (r === 'MID') return 'MIDDLE'; if (r === 'ADC' || r === 'BOT') return 'BOTTOM'; if (r === 'SUPPORT') return 'UTILITY'; return ROLE_ORDER.includes(r) ? r : ''; }
function sortByRole(team) {
  const C = require('./knowledge/champions');
  const out = team.map(p => ({ ...p, _r: normRole(p.selectedPosition) }));
  const seen = new Set();
  for (const p of out) { if (p._r && !seen.has(p._r)) seen.add(p._r); else p._r = ''; }
  // Rol vacío o repetido (normal en rivales): se prueba cada reparto posible y se queda el que mejor encaja
  // (castigo/Aplastar = jungla; si no, los roles típicos de cada campeón).
  const free = out.filter(p => !p._r); const roles = ROLE_ORDER.filter(r => !seen.has(r));
  if (free.length && free.length <= roles.length) {
    const fit = (p, r) => { if (p.smite) return r === 'JUNGLE' ? 10 : -5; if (r === 'JUNGLE' && free.some(x => x.smite)) return -5; const c = champByKey(p.championId); const rs = c ? C.rolesOf(c) : []; const i = rs.indexOf(r); return i < 0 ? 0 : 4 - Math.min(i, 3); };
    let best = null; let bestScore = -1e9;
    const perm = (i, used, acc, score) => {
      if (i === free.length) { if (score > bestScore) { bestScore = score; best = acc.slice(); } return; }
      for (const r of roles) if (!used.has(r)) { used.add(r); acc.push(r); perm(i + 1, used, acc, score + fit(free[i], r)); acc.pop(); used.delete(r); }
    };
    perm(0, new Set(), [], 0);
    free.forEach((p, i) => { p._r = best[i]; });
  }
  out.sort((a, b) => (ROLE_ORDER.indexOf(a._r) + 1 || 9) - (ROLE_ORDER.indexOf(b._r) + 1 || 9));
  return out.map(({ _r, ...p }) => ({ ...p, selectedPosition: _r || p.selectedPosition }));
}
async function startScout(session) {
  const gd = session && session.gameData; if (!gd) return;
  const gameId = gd.gameId; if (!gameId || (S.scout && S.scout.gameId === gameId)) return;
  const queueId = (gd.queue && gd.queue.id) || 0;
  const meP = S.lcu.me && S.lcu.me.puuid;
  const t1 = gd.teamOne || []; const t2 = gd.teamTwo || [];
  const mineIsOne = t1.some(p => p.puuid === meP) || !t2.some(p => p.puuid === meP);
  const sel = gd.playerChampionSelections || [];
  const selOf = (p) => sel.find(x => (x.puuid && x.puuid === p.puuid) || (x.summonerInternalName && x.summonerInternalName === p.summonerInternalName)) || {};
  const norm = (p) => { const s = selOf(p); return { puuid: p.puuid, championId: p.championId || s.championId || 0, selectedPosition: p.selectedPosition || p.position || '', smite: s.spell1Id === 11 || s.spell2Id === 11, riotId: p.gameName ? p.gameName + '#' + (p.tagLine || '') : (p.summonerName || ''), isMe: p.puuid === meP }; };
  const allies = sortByRole((mineIsOne ? t1 : t2).map(norm)); const enemies = sortByRole((mineIsOne ? t2 : t1).map(norm));
  // Partida nueva: el rival de la anterior no se queda en el overlay
  if (S.lane) { S.lane = null; S._laneFor = null; emit('lane', null); }
  if (require('./store').get().settings.laneTips !== false) {
    const meS = allies.find(p => p.isMe);
    if (meS) { S._laneFor = null; buildLane(champByKey(meS.championId), (meS.selectedPosition || '').toUpperCase() || (S.champSelect && S.champSelect.myRole) || require('./store').get().settings.role, enemies.map(p => ({ champion: champByKey(p.championId), position: p.selectedPosition }))).catch(() => {}); }
  }
  const blank = (p) => ({ ...p, position: (p.selectedPosition || '').toUpperCase(), champion: lite(champByKey(p.championId)), loading: true });
  S.scout = { gameId, queueId, status: 'cargando', at: Date.now(), alliesTop: mineIsOne, myPos: ((allies.find(p => p.isMe) || {}).selectedPosition || '').toUpperCase(), allies: allies.map(blank), enemies: enemies.map(blank) };
  emit('scout', S.scout);
  const L = require('./log');
  L.log('Analizando jugadores de la partida', gameId, 'cola', queueId, 'aliados', allies.map(p => p.selectedPosition).join(','), 'rivales', enemies.map(p => p.selectedPosition).join(','));
  const live = () => S.scout && S.scout.gameId === gameId;
  // Fase 1: rango y nivel de los 10 a la vez → se ve en 1-2 s
  const all = [...enemies.map((p, i) => ['enemies', i, p]), ...allies.map((p, i) => ['allies', i, p])];
  const quick = await Promise.all(all.map(([, , p]) => scoutQuick(p, queueId).catch(e => ({ ...blank(p), error: e.message }))));
  if (!live()) return;
  all.forEach(([side, i], k) => { S.scout[side][i] = { ...S.scout[side][i], ...quick[k] }; });
  S.scout.status = 'rangos'; emit('scout', S.scout);
  L.log('Pantalla de carga: rangos listos en ' + (Date.now() - S.scout.at) + ' ms');
  // Fase 2: historial reciente (4 a la vez, rivales primero)
  let idx = 0; let lastEmit = 0;
  const worker = async () => {
    while (idx < all.length) {
      const k = idx++; const [side, i, p] = all[k];
      let r; try { r = await scoutHistory(p, quick[k], queueId); } catch (e) { r = { ...quick[k], loading: false, error: e.message }; }
      if (!live()) return;
      S.scout[side][i] = r;
      if (Date.now() - lastEmit > 400) { lastEmit = Date.now(); emit('scout', S.scout); }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (live()) { S.scout.status = 'listo'; emit('scout', S.scout); L.log('Pantalla de carga: todo listo en ' + (Date.now() - S.scout.at) + ' ms'); }
}

async function importItems(b) {
  needLcu();
  const sid = S.lcu.me && S.lcu.me.summonerId;
  if (!sid) throw new Error('No se pudo leer tu cuenta.');
  const url = '/lol-item-sets/v1/item-sets/' + sid + '/sets';
  const cur = await lcu.request(url);
  const title = ('SL ' + b.champion.name + ' ' + (b.archetypeName || '')).slice(0, 40).trim();
  const champKey = Number((champById(b.champion.id) || {}).key);
  const block = (type, list) => ({ type, items: list.map(i => ({ id: String(i.id), count: 1 })) });
  const blocks = [block('Inicio', b.start), block('Núcleo (en orden)', b.core)];
  (b.situational || []).forEach(sit => blocks.push(block(sit.why.slice(0, 60), sit.items)));
  const set = { associatedChampions: champKey ? [champKey] : [], associatedMaps: [11], blocks, map: 'any', mode: 'any', preferredItemSlots: [], sortrank: 0, startedFrom: 'blank', title, type: 'custom', uid: require('crypto').randomUUID() };
  const itemSets = ((cur && cur.itemSets) || []).filter(x => !(x.title === title || (/^SL /.test(x.title) && (x.associatedChampions || []).includes(champKey))));
  itemSets.unshift(set);
  await lcu.request(url, 'PUT', { ...(cur || {}), itemSets, timestamp: Date.now() });
  return 'Ítems guardados en la tienda del juego como "' + title + '".';
}


// ------------- Habilidades y combos -------------
async function champGuide(champId, { role, enemies = [], behind = false, ahead = false } = {}) {
  const c = champById(champId); if (!c) throw new Error('Campeón no encontrado: ' + champId);
  const detail = await dd.champDetail(c.id);
  const g = skills.guideFor(c, detail);
  if (!g) return { champion: lite(c), missing: true };
  const r = role || require('./knowledge/champions').rolesOf(c)[0] || 'MIDDLE';
  const E = enemies.map(champById).filter(Boolean);
  const opp = E.find(e => require('./knowledge/champions').rolesOf(e).includes(r)) || null;
  const p = skills.plan(c, g, { role: r, enemies: E, laneOpponent: opp, behind, ahead });
  return { champion: lite(c), role: r, ...g, plan: p, laneOpponent: opp ? lite(opp) : null };
}


// ------------- Historial propio (para progreso) -------------
function recordHistory(games) {
  const st = require('./store');
  const h = st.get().history || (st.get().history = {});
  let added = 0;
  for (const g of games || []) {
    if (!g || !g.id || g.source === 'manual') continue;
    if (!h[g.id]) added++;
    const { fb, champion, ...plain } = g;
    h[g.id] = plain;
  }
  const ids = Object.keys(h);
  if (ids.length > 600) ids.sort((a, b) => h[a].creation - h[b].creation).slice(0, ids.length - 600).forEach(id => delete h[id]);
  if (added) st.save();
  return added;
}

function progress() {
  const st = require('./store');
  const all = Object.values(st.get().history || {}).concat((st.get().manualMatches || []).map(A.fromManual)).filter(g => g && !g.remake && g.queueId !== 450 && g.queueId !== 1700);
  const week = 7 * 86400000;
  const now = Date.now();
  const weeks = [];
  for (let i = 11; i >= 0; i--) {
    const from = now - (i + 1) * week, to = now - i * week;
    const list = all.filter(g => g.creation >= from && g.creation < to);
    const agg = A.aggregate(list);
    const d = new Date(to);
    weeks.push({ label: d.getDate() + '/' + (d.getMonth() + 1), games: list.length,
      winrate: agg ? Math.round(agg.winrate * 100) : null, csMin: agg ? +agg.avg.csMin.toFixed(2) : null, visMin: agg ? +agg.avg.visMin.toFixed(2) : null,
      deaths: agg ? +agg.avg.d.toFixed(2) : null, kda: agg ? +agg.avg.kda.toFixed(2) : null, kp: agg && agg.avg.kp != null ? Math.round(agg.avg.kp * 100) : null });
  }
  const total = A.aggregate(all);
  const bench = A.BENCH[(total && total.role) || ''] || A.BENCH[''];
  return { weeks, totalGames: all.length, role: total && total.role, roleName: total && total.roleName, bench: { csMin: bench.cs, visMin: bench.vis, deaths: bench.deaths, kp: Math.round(bench.kp * 100), kda: 3, winrate: 50 } };
}

// ------------- Resumen al terminar la partida -------------
async function postGameSummary(tries = 0) {
  const st = require('./store');
  if (!S.lcu.connected || !S.lcu.me || st.get().settings.postGame === false) return;
  try {
    const games = await lcuMatches(S.lcu.me.puuid, 1, 1);
    const g = games[0];
    const fresh = g && g.id !== st.get().lastSummaryId && (Date.now() - (g.creation + g.duration * 1000)) < 3 * 3600000;
    if (!fresh) { if (tries < 8) setTimeout(() => postGameSummary(tries + 1), 10000); return; }
    st.get().lastSummaryId = g.id; recordHistory([g]); st.save();
    const [dec] = decorate([g]);
    // comparación con tus promedios recientes
    const hist = Object.values(st.get().history || {}).filter(x => x.id !== g.id).sort((a, b) => b.creation - a.creation).slice(0, 20);
    const avg = A.aggregate(hist);
    const cmpTo = avg ? { kda: avg.avg.kda, csMin: avg.avg.csMin, visMin: avg.avg.visMin, deaths: avg.avg.d } : null;
    let timeline = null; try { timeline = await timelineFor(g.id); } catch (e) { require('./log').log('Línea de tiempo no disponible:', e.message); }
    let goalRes = null;
    const set = st.get().settings;
    if (set.goals && set.goals.on && S.goal) {
      goalRes = coach.evaluate(S.goal, g);
      if (goalRes) { const h = st.get().goalHist || (st.get().goalHist = []); h.push(goalRes); if (h.length > 120) h.splice(0, h.length - 120); st.save(); goalRes.summary = coach.goalSummary(h); emit('goals', goalsInfo()); }
      S.goal = null; S._goalFor = null;
    }
    S._idealPool = null;
    emit('postGame', { game: dec, avg: cmpTo, timeline, goal: goalRes });
    tiltCheck(g);
  } catch (e) { if (tries < 8) setTimeout(() => postGameSummary(tries + 1), 10000); }
}

// ------------- Estadísticas de los mejores (sin API key) -------------
const META = require('./meta');
META.init({ dd: () => dd.state, riot, getSettings: () => require('./store').get().settings, canRun: () => S.lcu.connected && ['None', 'Lobby', 'EndOfGame', 'WaitingForStats', 'PreEndOfGame'].includes(S.lcu.phase), onUpdate: (st) => emit('metaStatus', st) });
setInterval(() => { if (require('./store').get().settings.proStats !== false && S.lcu.connected && dd.state.version) META.refresh().catch(() => {}); }, 90 * 1000);
function proBuildFor(champId, role) { const c = champById(champId); if (!c) throw new Error('Campeón no encontrado.'); const r = role || require('./knowledge/champions').rolesOf(c)[0] || 'MIDDLE'; return META.proBuild(c, r); }

// ------------- Aceptar partida automáticamente -------------
async function autoAccept() {
  const cfg = require('./store').get().settings;
  if (!cfg.autoAccept) return;
  const rc = await lcu.request('/lol-matchmaking/v1/ready-check').catch(() => null);
  if (!rc || rc.state !== 'InProgress' || rc.playerResponse !== 'None') return;
  const key = 'rc' + Math.round((Date.now() / 1000) - (rc.timer || 0));
  if (S._accepting === key) return; S._accepting = key;
  const delay = Math.max(0, Math.min(8, Number(cfg.autoAcceptDelay) || 2)) * 1000;
  setTimeout(async () => {
    const again = await lcu.request('/lol-matchmaking/v1/ready-check').catch(() => null);
    if (!again || again.state !== 'InProgress' || again.playerResponse !== 'None') return; // la aceptaste o rechazaste tú
    try { await lcu.request('/lol-matchmaking/v1/ready-check/accept', 'POST'); require('./log').log('Partida aceptada automáticamente'); emit('notice', { text: 'Partida aceptada automáticamente.' }); speak('Partida aceptada', 'accept'); }
    catch (e) { require('./log').log('No se pudo aceptar la partida:', e.message); }
  }, delay);
}

// ------------- Registro de LP -------------
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVS = { IV: 0, III: 1, II: 2, I: 3 };
function ladder(e) { const t = TIERS.indexOf(e.tier); if (t < 0) return null; return t >= 7 ? 2800 + e.lp : t * 400 + (DIVS[e.division] || 0) * 100 + e.lp; }
async function snapshotLP() {
  if (!S.lcu.connected || !S.lcu.me) return;
  const r = rankedFromLcu(await lcu.api.currentRanked());
  const st = require('./store'); const data = st.get();
  const H = data.lpHistory || (data.lpHistory = {});
  const who = S.lcu.me.puuid;
  const list = H[who] || (H[who] = []);
  let changed = false;
  for (const [queue, e] of [['solo', r.solo], ['flex', r.flex]]) {
    if (!e) continue;
    const last = [...list].reverse().find(x => x.queue === queue);
    if (last && last.tier === e.tier && last.division === e.division && last.lp === e.lp && last.wins === e.wins && last.losses === e.losses) continue;
    list.push({ at: Date.now(), queue, tier: e.tier, division: e.division, lp: e.lp, wins: e.wins, losses: e.losses, abs: ladder(e) });
    changed = true;
  }
  if (list.length > 600) list.splice(0, list.length - 600);
  if (changed) { st.save(); emit('lp', lpSummary()); }
}
function lpSummary() {
  if (!S.lcu.me) return null;
  const list = ((require('./store').get().lpHistory || {})[S.lcu.me.puuid]) || [];
  const out = {};
  for (const queue of ['solo', 'flex']) {
    const q = list.filter(x => x.queue === queue && x.abs != null);
    if (!q.length) continue;
    const cur = q[q.length - 1];
    const since = (ms) => { const base = [...q].reverse().find(x => x.at <= Date.now() - ms) || q[0]; return cur.abs - base.abs; };
    const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
    const todayBase = [...q].reverse().find(x => x.at < startToday.getTime()) || q[0];
    // cambios por partida (cuando cambian victorias + derrotas)
    const games = [];
    for (let i = 1; i < q.length; i++) { const a = q[i - 1]; const b = q[i]; const n = (b.wins + b.losses) - (a.wins + a.losses); if (n === 1) games.push({ at: b.at, delta: b.abs - a.abs, win: b.wins > a.wins }); }
    let streak = 0; let sw = null; for (let i = games.length - 1; i >= 0; i--) { if (sw === null) sw = games[i].win; if (games[i].win !== sw) break; streak++; }
    out[queue] = { current: { tier: cur.tier, division: cur.division, lp: cur.lp, wins: cur.wins, losses: cur.losses }, today: cur.abs - todayBase.abs, week: since(7 * 86400000), series: q.slice(-40).map(x => ({ at: x.at, abs: x.abs, label: x.tier + ' ' + (x.division || '') + ' ' + x.lp })), games: games.slice(-20), streak: sw === null ? null : { win: sw, count: streak } };
  }
  return out;
}

// ------------- Línea de tiempo de la partida (oro y súbditos vs tu rival) -------------
async function timelineFor(gameId) {
  if (!S.lcu.me) return null;
  const [game, tl] = await Promise.all([lcu.api.game(gameId), lcu.request('/lol-match-history/v1/game-timelines/' + encodeURIComponent(gameId))]);
  const idt = (game.participantIdentities || []).find(i => i.player && i.player.puuid === S.lcu.me.puuid); if (!idt || !tl || !tl.frames) return null;
  const meP = game.participants.find(p => p.participantId === idt.participantId);
  const myRole = A.lcuRole(meP, game);
  const opp = game.participants.find(p => p.teamId !== meP.teamId && A.lcuRole(p, game) === myRole) || null;
  const team = (pid) => (game.participants.find(p => p.participantId === Number(pid)) || {}).teamId;
  const frames = tl.frames;
  const at = (min, pid) => { const f = frames[Math.min(min, frames.length - 1)]; const pf = f && f.participantFrames && (f.participantFrames[pid] || f.participantFrames[String(pid)]); return pf ? { gold: pf.totalGold, cs: (pf.minionsKilled || 0) + (pf.jungleMinionsKilled || 0), level: pf.level } : null; };
  const goldDiff = frames.map((f, i) => { let mine = 0; let theirs = 0; for (const [pid, pf] of Object.entries(f.participantFrames || {})) { const tid = team(pf.participantId || pid); if (tid === meP.teamId) mine += pf.totalGold || 0; else theirs += pf.totalGold || 0; } return { min: i, diff: mine - theirs }; });
  // momento clave: la peor caída de oro en 3 minutos y el último cambio de quién iba ganando
  let worst = null; for (let i = 3; i < goldDiff.length; i++) { const d = goldDiff[i].diff - goldDiff[i - 3].diff; if (!worst || d < worst.d) worst = { from: i - 3, to: i, d }; }
  let best = null; for (let i = 3; i < goldDiff.length; i++) { const d = goldDiff[i].diff - goldDiff[i - 3].diff; if (!best || d > best.d) best = { from: i - 3, to: i, d }; }
  let flip = null; for (let i = 1; i < goldDiff.length; i++) if (Math.sign(goldDiff[i].diff) !== Math.sign(goldDiff[i - 1].diff) && goldDiff[i].diff !== 0) flip = i;
  const cmp = (m) => ({ min: m, me: at(m, meP.participantId), opp: opp ? at(m, opp.participantId) : null });
  return { opp: opp ? lite(champByKey(opp.championId)) : null, at10: cmp(10), at15: cmp(15), goldDiff, worst: worst && worst.d < -1500 ? worst : null, best: best && best.d > 1500 ? best : null, flip };
}

// ------------- Racha mala: sugerir un descanso -------------
function tiltCheck(g) {
  const cfg = require('./store').get().settings.tilt || {};
  if (cfg.on === false || g.win || g.remake) return;
  const today = new Date().toDateString();
  if (S._tiltMuted === today) return;
  const hist = Object.values(require('./store').get().history || {}).filter(x => !x.remake && Date.now() - x.creation < 8 * 3600000).sort((a, b) => b.creation - a.creation);
  let losses = 0; for (const x of hist) { if (x.win) break; losses++; }
  const limit = Math.max(2, Number(cfg.losses) || 3);
  if (losses >= limit) {
    const played = hist.reduce((a, x) => a + (x.duration || 0), 0) / 60;
    emit('tilt', { losses, minutes: Math.round(played) });
    speak('Llevas ' + losses + ' derrotas seguidas. Un descanso corto puede ayudarte.', 'tilt');
    require('./log').log('Aviso de racha:', losses, 'derrotas seguidas');
  }
}
function muteTiltToday() { S._tiltMuted = new Date().toDateString(); return true; }

// ------------- Avisos por voz -------------
function speak(text, kind) {
  const v = require('./store').get().settings.voice || {};
  if (!v.on) return;
  const map = { objetivo: 'objectives', hechizo: 'spells', fed: 'fed', death: 'death', reminder: 'reminders', tilt: 'reminders', accept: 'reminders' };
  const k = map[kind] || kind; if (v[k] === false) return;
  emit('speak', { text, voice: v.voiceName || '', rate: v.rate || 1, volume: v.volume == null ? 1 : v.volume });
}
function voiceTick() {
  const v = require('./store').get().settings.voice || {};
  if (!v.on) return;
  const now = Date.now(); const V = S._voice || (S._voice = { said: {}, fed: {}, dead: false });
  for (const t of S.timers) {
    const left = (t.endsAt - now) / 1000;
    const isSpell = t.kind === 'hechizo' || /destello|flash/i.test(t.label);
    if (!isSpell) {
      if (left <= 60 && left > 57 && !V.said[t.id + 60]) { V.said[t.id + 60] = 1; speak(t.label + ' en un minuto', 'objetivo'); }
      if (left <= 30 && left > 27 && !V.said[t.id + 30]) { V.said[t.id + 30] = 1; speak(t.label + ' en treinta segundos', 'objetivo'); }
    }
    if (left <= 0 && left > -3 && !V.said[t.id + 0]) { V.said[t.id + 0] = 1; speak(isSpell ? t.label.replace(' · ', ' ya tiene ') : t.label + ' disponible', isSpell ? 'hechizo' : 'objetivo'); }
  }
  const lg = S.liveGame; if (!lg) { V.dead = false; return; }
  const f = lg.fight;
  if (f && f.items) for (const x of f.items) { if (x.fed && !V.fed[x.vs] && x.items[0]) { V.fed[x.vs] = 1; speak(x.vs + ' va fed. Considera comprar ' + x.items[0].name, 'fed'); } }
  const me = lg.players.find(p => p.isMe);
  if (me && me.dead && !V.dead) {
    V.dead = true;
    const b = S.overlayBuild; const owned = new Set((me.items || []).map(i => String(i.id)));
    const fedItem = f && f.items && f.items.find(x => x.fed);
    const buy = (fedItem && fedItem.items.find(i => !owned.has(String(i.id)))) || (b && b.core.find(i => !owned.has(String(i.id))));
    if (buy) speak('Al revivir, compra ' + buy.name, 'death');
  } else if (me && !me.dead) V.dead = false;
}
setInterval(() => { try { voiceTick(); } catch { /* nada */ } }, 1000);

// ------------- Notas por matchup -------------
function matchupNotes() { return require('./store').get().matchupNotes || []; }
function saveMatchupNotes(list) { const st = require('./store'); st.get().matchupNotes = list; st.save(); emit('matchupNotes', list); refreshActiveNotes(); return list; }
function notesFor(myChampId, enemyIds) {
  const set = new Set(enemyIds || []);
  return matchupNotes().filter(n => set.has(n.enemy) && (!n.mine || n.mine === myChampId));
}
function refreshActiveNotes() {
  let mine = null; let enemies = [];
  if (S.liveGame) { const me = S.liveGame.players.find(p => p.isMe); mine = me && me.champion && me.champion.id; enemies = S.liveGame.players.filter(p => !p.ally && p.champion).map(p => p.champion.id); }
  else if (S.champSelect) { mine = S.champSelect.myChampion && S.champSelect.myChampion.id; enemies = S.champSelect.theirTeam.map(p => p.champion).filter(Boolean).map(c => c.id); }
  const list = notesFor(mine, enemies);
  const sig = JSON.stringify(list.map(n => n.id));
  if (sig !== S._notesSig) { S._notesSig = sig; S.activeNotes = list; emit('activeNotes', list); }
}

// ------------- Recordatorios en partida -------------
function reminders(data, me, gameTime) {
  const st = require('./store');
  const cfg = st.get().settings.reminders || {};
  const R = S._rem || (S._rem = { lastWard: 0, objs: {}, items: {}, lv6: false });
  const out = [];
  const active = data.activePlayer || {};
  const dead = me && me.isDead;
  if (cfg.wards && gameTime > 90 && !dead && gameTime - R.lastWard > 180) {
    R.lastWard = gameTime;
    out.push({ kind: 'vision', text: 'Sugerencia: podría ser buen momento para poner una guardia o revisar el río.' });
  }
  if (cfg.objectives) {
    for (const t of S.timers) {
      const left = (t.endsAt - Date.now()) / 1000;
      if (t.kind === 'objetivo' && left <= 60 && left > 45 && !R.objs[t.id]) { R.objs[t.id] = 1; out.push({ kind: 'objetivo', text: `${t.label} aparece en 1:00. Si tu línea lo permite, podrías acercarte y poner visión.` }); }
    }
  }
  if (cfg.gold && S.overlayBuild && active.currentGold != null && !dead) {
    const owned = new Set((me && me.items || []).map(i => i.itemID));
    const next = S.overlayBuild.core.find(it => !owned.has(it.id));
    if (next && active.currentGold >= next.gold && !R.items[next.id] && gameTime > 120) {
      R.items[next.id] = 1;
      out.push({ kind: 'oro', text: `Ya te alcanza para ${next.name} (${next.gold}). Cuando te convenga, podrías regresar a comprar.`, item: next });
    }
  }
  if (cfg.level6 && !R.lv6 && (active.level || 0) >= 6) { R.lv6 = true; out.push({ kind: 'nivel', text: 'Nivel 6: tu definitiva ya está disponible.' }); }
  // Ítems legendarios completados por los rivales (visibles en el marcador del juego)
  if (cfg.enemyItems !== false) {
    const myTeam = me ? me.team : null;
    R.enemyItems = R.enemyItems || {};
    for (const p of (data.allPlayers || [])) {
      if (!myTeam || p.team === myTeam) continue;
      const id = p.riotId || p.summonerName;
      const legend = (p.items || []).map(i => i.itemID).filter(x => { const it = dd.state.items[String(x)]; return it && it.gold && it.gold.total >= 2200 && (!it.into || !it.into.length) && !(it.tags || []).includes('Consumable'); });
      if (!R.enemyItems[id]) { R.enemyItems[id] = new Set(legend); continue; } // primera vez: solo memoriza
      for (const x of legend) {
        if (R.enemyItems[id].has(x)) continue;
        R.enemyItems[id].add(x);
        const c = champFromLiveName(p); const it = dd.state.items[String(x)];
        const n = R.enemyItems[id].size;
        out.push({ kind: 'item', text: `${c ? c.name : 'Un rival'} completó ${it.name} (${n}.º objeto). Ten en cuenta su nuevo pico de poder.`, image: it.image && it.image.full });
      }
    }
  }
  for (const r of out) { emit('reminder', { ...r, sound: cfg.sound !== false, at: Date.now() }); speak(r.text.replace(/^Sugerencia: /, ''), 'reminder'); }
}


// ------------- Tus estadísticas por campeón y por rival -------------
function ownGames() {
  const st = require('./store');
  return Object.values(st.get().history || {}).concat((st.get().manualMatches || []).map(A.fromManual)).filter(g => g && !g.remake && g.queueId !== 450 && g.queueId !== 1700);
}
function champStats() {
  const games = ownGames();
  const byChamp = {}; const vsLane = {}; const vsTeam = {};
  for (const g of games) {
    const k = g.championId; if (!k) continue;
    const m = A.metrics(g);
    const c = byChamp[k] = byChamp[k] || { key: k, games: 0, wins: 0, k: 0, d: 0, a: 0, cs: 0, roles: {} };
    c.games++; if (g.win) c.wins++; c.k += g.kills; c.d += g.deaths; c.a += g.assists; c.cs += m.csMin; if (g.role) c.roles[g.role] = (c.roles[g.role] || 0) + 1;
    if (g.laneOpponent) { const o = vsLane[g.laneOpponent] = vsLane[g.laneOpponent] || { key: String(g.laneOpponent), games: 0, wins: 0 }; o.games++; if (g.win) o.wins++; }
    for (const e of (g.enemies || [])) { const o = vsTeam[e] = vsTeam[e] || { key: String(e), games: 0, wins: 0 }; o.games++; if (g.win) o.wins++; }
  }
  const fin = (o) => ({ ...o, wr: o.games ? o.wins / o.games : 0 });
  const champs = Object.values(byChamp).map(c => ({ ...fin(c), kda: (c.k + c.a) / Math.max(1, c.d), csMin: c.cs / c.games, role: (Object.entries(c.roles).sort((a, b) => b[1] - a[1])[0] || [''])[0] })).sort((a, b) => b.games - a.games);
  const lane = Object.values(vsLane).map(fin).filter(o => o.games >= 2);
  const team = Object.values(vsTeam).map(fin).filter(o => o.games >= 3);
  return {
    total: games.length, champs,
    bestLane: [...lane].sort((a, b) => b.wr - a.wr || b.games - a.games).slice(0, 6),
    worstLane: [...lane].sort((a, b) => a.wr - b.wr || b.games - a.games).slice(0, 6),
    bestTeam: [...team].sort((a, b) => b.wr - a.wr).slice(0, 6),
    worstTeam: [...team].sort((a, b) => a.wr - b.wr).slice(0, 6)
  };
}

// ------------- Coach: objetivo, pool ideal, rival de línea -------------
function ensureGoal(role, forKey) {
  if (S.goal && S._goalFor) return S.goal;
  const st = require('./store');
  try { S.goal = coach.pickGoal(ownGames(), role || st.get().settings.role, st.get().goalHist || []); S._goalFor = forKey; emit('goals', goalsInfo()); } catch (e) { require('./log').log('Objetivo: error', e.message); }
  return S.goal;
}
function goalsInfo() {
  const st = require('./store');
  return { on: !!(st.get().settings.goals && st.get().settings.goals.on), current: S.goal || null, preview: S.goal || (() => { try { return coach.pickGoal(ownGames(), st.get().settings.role, st.get().goalHist || []); } catch { return null; } })(), ...coach.goalSummary(st.get().goalHist || []) };
}
function newGoal() { const cur = S.goal || goalsInfo().preview; S.goal = null; S._goalFor = null; const st = require('./store'); S.goal = coach.pickGoal(ownGames(), (S.champSelect && S.champSelect.myRole) || st.get().settings.role, st.get().goalHist || [], cur && cur.metric); S._goalFor = 'manual'; emit('goals', goalsInfo()); return goalsInfo(); }
function idealPool() {
  const st = require('./store'); const roles = (st.get().settings.pool && st.get().settings.pool.roles) || [];
  if (S._idealPool && S._idealPool.roles === roles.join() && Date.now() - S._idealPool.at < 10 * 60000) return S._idealPool.pool;
  let metaFor = null; if (st.get().settings.proStats !== false) metaFor = (r) => require('./meta').champMeta(r);
  const pool = coach.idealPool(dd.state, ownGames(), { roles, metaFor, byKey: champByKey });
  S._idealPool = { at: Date.now(), pool, roles: roles.join() };
  return pool;
}
async function buildLane(meC, role, enemies) {
  const opp = coach.guessOpponent(role, enemies.filter(e => e.champion));
  if (!opp) { S.lane = null; return null; }
  const detail = await dd.champDetail(opp.id).catch(() => null);
  const gs = ownGames().filter(x => String(x.laneOpponent) === String(opp.key));
  const rec = gs.length ? { games: gs.length, wins: gs.filter(x => x.win).length } : null;
  S.lane = coach.laneTips(dd.state, meC || null, opp, detail, rec);
  if (S.lane) { S.lane.role = role; S.lane.me = meC ? lite(meC) : null; }
  emit('lane', S.lane);
  // Con el rival ya confirmado (posiciones reales), la build del overlay se ajusta contra él (si no fijaste otra)
  if (meC && S._obArgs && S._obArgs.champId === meC.id) setOverlayBuild(meC.id, role || S._obArgs.role, enemies.filter(e => e.champion).map(e => e.champion.id));
  return S.lane;
}
async function laneFor({ me, opp }) {
  const meC = champById(me); const oC = champById(opp); if (!oC) throw new Error('Campeón no encontrado.');
  const detail = await dd.champDetail(oC.id).catch(() => null);
  const g = ownGames().filter(x => String(x.laneOpponent) === String(oC.key));
  return coach.laneTips(dd.state, meC || null, oC, detail, g.length ? { games: g.length, wins: g.filter(x => x.win).length } : null);
}

function setAutoImport(v) { S.autoImport = !!v; }
module.exports = {
  buildOptions, pinOverlayBuild, currentOpponent, clockRunning: () => !!S._clockFor,
  goalsInfo, newGoal, idealPool, laneFor, getLane: () => S.lane || null,
  setAutoImport, champStats, champGuide, recordHistory, progress, postGameSummary, matchupNotes, saveMatchupNotes, refreshActiveNotes, styleBuild, randomRoll, importRunes, importSpells, importItems, STYLE_LIST: styles.STYLE_LIST,
  S, onEmit, pollLcu, pollLive, champSelectHover, setSpells, proBuildFor, metaStatus: () => META.status(), metaRefresh: () => { META.refresh(true); return META.status(); }, lpSummary, snapshotLP, timelineFor, muteTiltToday, speak, addTimer, removeTimer, clearTimers, buildFor, setOverlayBuild, draftSuggest,
  champById, myProfile, lookupPlayer, liveTeams, loadMeta, metaPath, analysis: A
};
