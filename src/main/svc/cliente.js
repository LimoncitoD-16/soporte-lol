// Servicios: cliente
const { lcu, coach, S, emit, champByKey, champById, lite } = require('./core');
const R = require('./registro');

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
    if (S.lcu.connected && ['InProgress', 'Reconnect'].includes(S.lcu.phase) && ['WaitingForStats', 'PreEndOfGame', 'EndOfGame', 'Lobby', 'None'].includes(phase)) { R.attachGoal(); if (S.curGame) setTimeout(() => R.processPending().catch(() => {}), 3000); else setTimeout(() => R.postGameSummary(0), 4000); }
    S.lcu = { connected: true, error: null, phase, me: { gameName: me.gameName, tagLine: me.tagLine, puuid: me.puuid, level: me.summonerLevel, iconId: me.profileIconId, summonerId: me.summonerId } };
    lcu.ensureSocket();
    if (phase === 'ChampSelect') await readChampSelect();
    else if (S.champSelect && phase !== 'ChampSelect') { S.champSelect = null; S._csSig = null; emit('champSelect', null); }
    if (['GameStart', 'InProgress'].includes(phase) && !S.scout && !S._scoutBusy) { S._scoutBusy = true; lcu.api.gameflowSession().then(R.startScout).catch((e) => require('../log').log('Explorador de partida falló:', e.message)).finally(() => { S._scoutBusy = false; }); }
    if (['Lobby', 'Matchmaking', 'ReadyCheck', 'ChampSelect', 'None', 'EndOfGame', 'PreEndOfGame', 'WaitingForStats'].includes(phase) && S.scout) { S.scout = null; emit('scout', null); }
    if (changed && phase === 'Matchmaking') { S._csGame = null; R.resetGameState('buscando partida'); }
    if (phase === 'ReadyCheck') R.autoAccept().catch(() => {});
    if (changed && (phase === 'EndOfGame' || (!S._lpFirst && phase !== 'InProgress'))) { S._lpFirst = true; setTimeout(() => R.snapshotLP().catch(() => {}), phase === 'EndOfGame' ? 12000 : 3000); if (phase === 'EndOfGame') setTimeout(() => R.snapshotLP().catch(() => {}), 70000); }
    if (changed) { emit('lcu', S.lcu); require('../log').log('Cliente LoL conectado, fase', phase); }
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
  if (S._csGame !== csKey) { S._csGame = csKey; R.resetGameState('nueva selección de campeones'); if (S.scout) { S.scout = null; emit('scout', null); } }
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
    for (const turn of s.actions) for (const a of turn) if (a.type === 'ban' && a.completed && a.championId) { const c = lite(champByKey(a.championId)); if (c) (myCells.has(a.actorCellId) ? bans.my : bans.their).push(c); }  // sin ban: el cliente manda -1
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
  const set = require('../store').get().settings;
  if (set.goals && set.goals.on) { R.ensureGoal(cs.myRole, 'cs:' + (s.gameId || '')); cs.goal = S.goal; }
  if (set.pool && set.pool.on && cs.myChampion && !myLocked) { try { cs.poolWarn = coach.poolWarning(R.ownGames(), cs.myChampion.key, cs.myRole, R.idealPool()); } catch { cs.poolWarn = null; } }
  S._csActions = { ban: myBan, pick: myPick };
  const sig = JSON.stringify(cs);
  if (sig !== S._csSig) {
    S._csSig = sig; S.champSelect = cs; emit('champSelect', cs); R.refreshActiveNotes();
    if (cs.myChampion) R.setOverlayBuild(cs.myChampion.id, cs.myRole || null, cs.theirTeam.map(p => p.champion).filter(Boolean).map(c => c.id));
  }
  // Importación automática al fijar campeón (opcional, en Ajustes)
  if (S.autoImport && myLocked && cs.myChampion && S._autoImported !== s.gameId + ':' + cs.myChampion.id && S.overlayBuild && S.overlayBuild.champion.id === cs.myChampion.id) {
    S._autoImported = s.gameId + ':' + cs.myChampion.id;
    const msgs = [];
    try { msgs.push(await R.importRunes(S.overlayBuild)); } catch (e) { msgs.push('Runas: ' + e.message); }
    try { msgs.push(await R.importSpells(S.overlayBuild)); } catch (e) { msgs.push('Hechizos: ' + e.message); }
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

module.exports = { onCsEvent, pollLcu, readChampSelect, champSelectHover };
