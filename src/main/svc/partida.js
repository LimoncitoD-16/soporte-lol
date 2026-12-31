// Servicios: partida
const { dd, live, A, builds, TF, skills, coach, S, emit, champById, champFromLiveName, lite } = require('./core');
const R = require('./registro');

// ------------- Bucle de partida en vivo -------------
// Tiempos de la temporada 2026: Atakhan ya no existe y el Barón vuelve a salir al 20:00.
const RESPAWN = { Dragon: 300, Elder: 360, Baron: 360, Inhib: 300 };
const FIRST = [['dragon', 'Dragón', 300], ['larvas', 'Larvas del Vacío', 480], ['heraldo', 'Heraldo', 900], ['baron', 'Barón Nashor', 1200]];
const FIRST_SWIFT = [['dragon', 'Dragón', 300], ['baron', 'Barón Nashor', 720]];   // Partida rápida: sin larvas ni heraldo
// Fin de partida: se limpia todo (timers, recordatorios, voz) para que no siga contando cosas
function endLive(reason) {
  if (!S.liveGame && !S.timers.some(t => t.auto)) return;
  require('../log').log('Partida terminada (' + reason + '): limpiando timers y avisos');
  S.liveGame = null; S.processedEvents.clear(); S.liveGameId = null; S._rem = null; S._voice = null; S._fight = null; S._fightSig = null; S.lane = null; S._laneFor = null; S._clockFor = null;
  R.attachGoal(); S.goal = null; S._goalFor = null; S._firstFor = null; S.queueId = null;
  S.timers = []; emitTimers(); S.overlayPinned = null; S._skillSig = null; S._guide = null;
  emit('lane', null); emit('liveGame', null); R.refreshActiveNotes();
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

  // Timers automáticos: primera aparición de cada objetivo y reaparición según los eventos oficiales de la partida
  if (settings.autoTimers) autoTimers(data, gameTime);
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
        S._guide = await R.champGuide(myC.id, { role: (me.position || '').toUpperCase() || null, enemies: enemyIds, behind, ahead }).catch(() => null);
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
  const set = require('../store').get().settings;
  let goal = null;
  if (set.goals && set.goals.on) { if (!S.goal) R.ensureGoal((me && (me.position || '').toUpperCase()) || '', 'live'); goal = S.goal ? { ...S.goal, progress: null } : null; }
  if (set.laneTips !== false && me && S._laneFor !== S.liveGameId) { S._laneFor = S.liveGameId; R.buildLane(champFromLiveName(me), (me.position || '').toUpperCase(), data.allPlayers.filter(p => p.team !== myTeam).map(p => ({ champion: champFromLiveName(p), position: p.position || '' }))).catch(() => {}); }
  const lg = { gameTime, mode: data.gameData && data.gameData.gameMode, players, myTeam, bans: S.lastBans, nextSkill, fight, myGold, lane: set.laneTips !== false ? S.lane : null };
  if (goal) { goal.progress = coach.goalProgress(goal, lg); lg.goal = goal; }
  const sig = JSON.stringify([lg.goal && lg.goal.progress, lg.lane && lg.lane.opponent.id, players.map(p => [p.riotId, p.kda, p.cs, p.level, p.dead, p.items.length]), nextSkill && nextSkill.next, Math.floor(myGold / 50), fight && [fight.focus && fight.focus.id, fight.items.map(i => i.vs + i.items.map(x => x.id).join())]]);
  const first = !S.liveGame;
  S.liveGame = lg;
  if (first) { S._rem = null; R.refreshActiveNotes(); }
  try { reminders(data, me, gameTime); } catch { /* opcional */ }
  if (first || sig !== S._lgSig) { S._lgSig = sig; emit('liveGame', lg); }
  if (first && me) {
    const lpos = (me.position || '').toUpperCase();
    const foe = lpos && data.allPlayers.find(p => p.team !== myTeam && (p.position || '').toUpperCase() === lpos);
    const fc = foe && champFromLiveName(foe);
    if (A.ALL_ROLES.includes(lpos)) R.confirmLive(lpos, fc && fc.key);
  }
  R.attachGoal();
  if (first && me) {
    const myC = champFromLiveName(me);
    const pos = (me.position || '').toUpperCase();
    if (myC) R.setOverlayBuild(myC.id, pos || null, players.filter(p => !p.ally && p.champion).map(p => p.champion.id));
  }
}

// ------------- Timers -------------
function autoTimers(data, gameTime) {
  const gd = data.gameData || {}; const evs = (data.events && data.events.Events) || [];
  const mode = String(gd.gameMode || '').toUpperCase(); const rift = !gd.mapNumber || gd.mapNumber === 11;
  const swift = mode === 'SWIFTPLAY' || S.queueId === 480;
  const done = (k) => evs.some(e => (k === 'dragon' && e.EventName === 'DragonKill') || (k === 'larvas' && e.EventName === 'HordeKill') || (k === 'heraldo' && e.EventName === 'HeraldKill') || (k === 'baron' && e.EventName === 'BaronKill'));
  if (rift && (mode === 'CLASSIC' || swift) && S._firstFor !== S.liveGameId && gameTime > 0) {
    S._firstFor = S.liveGameId;
    for (const [k, label, at] of swift ? FIRST_SWIFT : FIRST) if (at - gameTime > 5 && !done(k)) addTimer({ label, seconds: at - gameTime, total: at, kind: 'objetivo', auto: true, key: k });
  }
  const teamOf = (name) => { const n = String(name || '').split('#')[0]; const p = (data.allPlayers || []).find(x => [x.riotIdGameName, x.summonerName, x.riotId].some(v => v && String(v).split('#')[0] === n)); return p ? p.team : null; };
  for (const ev of evs) {
    if (S.processedEvents.has(ev.EventID)) continue;
    S.processedEvents.add(ev.EventID);
    let label = null; let dur = 0; let key = null;
    if (ev.EventName === 'DragonKill') {
      key = 'dragon';
      // Con el 4.º dragón de un equipo ya hay alma: el siguiente es el Ancestral
      const upTo = evs.filter(e => e.EventName === 'DragonKill' && e.DragonType !== 'Elder' && e.EventTime <= ev.EventTime);
      const cnt = {}; for (const e of upTo) { const t = teamOf(e.KillerName); if (t) cnt[t] = (cnt[t] || 0) + 1; }
      const elder = ev.DragonType === 'Elder' || Object.values(cnt).some(n => n >= (swift ? 2 : 4));
      label = elder ? 'Dragón Ancestral' : 'Dragón'; dur = elder ? RESPAWN.Elder : RESPAWN.Dragon;
    } else if (ev.EventName === 'BaronKill') { key = 'baron'; label = 'Barón Nashor'; dur = RESPAWN.Baron; }
    else if (ev.EventName === 'InhibKilled') { label = 'Inhibidor'; dur = RESPAWN.Inhib; }
    else if (ev.EventName === 'HordeKill') key = 'larvas';
    else if (ev.EventName === 'HeraldKill') key = 'heraldo';
    if (key && S.timers.some(t => t.key === key)) { S.timers = S.timers.filter(t => t.key !== key); emitTimers(); }
    if (label) {
      const remaining = dur - (gameTime - ev.EventTime);
      if (remaining > 5) addTimer({ label, seconds: remaining, total: dur, kind: 'objetivo', auto: true, key });
    }
  }
}
let timerSeq = 1;
function addTimer({ label, seconds, total, kind = 'manual', auto = false, key = null }) {
  const t = { id: timerSeq++, label, endsAt: Date.now() + seconds * 1000, total: total || seconds, kind, auto, key };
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

// ------------- Recordatorios en partida -------------
function reminders(data, me, gameTime) {
  const st = require('../store');
  const cfg = st.get().settings.reminders || {};
  const M = S._rem || (S._rem = { lastWard: 0, objs: {}, items: {} });
  const out = [];
  const active = data.activePlayer || {};
  const dead = me && me.isDead;
  if (cfg.wards && gameTime > 90 && !dead && gameTime - M.lastWard > 180) {
    M.lastWard = gameTime;
    out.push({ kind: 'vision', text: 'Sugerencia: podría ser buen momento para poner una guardia o revisar el río.' });
  }
  if (cfg.objectives) {
    for (const t of S.timers) {
      const left = (t.endsAt - Date.now()) / 1000;
      if (t.kind === 'objetivo' && left <= 60 && left > 45 && !M.objs[t.id]) { M.objs[t.id] = 1; out.push({ kind: 'objetivo', text: `${t.label} aparece en 1:00. Si tu línea lo permite, podrías acercarte y poner visión.` }); }
    }
  }
  if (cfg.gold && S.overlayBuild && active.currentGold != null && !dead) {
    const inv = ((me && me.items) || []).map(i => i.itemID); const owned = new Set(inv);
    const next = S.overlayBuild.core.find(it => !owned.has(it.id));
    const cost = next ? builds.remainingCost(dd.state, next.id, inv) : 0;     // descuenta los componentes que ya tienes
    if (next && active.currentGold >= cost && !M.items[next.id] && gameTime > 120) {
      M.items[next.id] = 1;
      out.push({ kind: 'oro', text: `Ya te alcanza para ${next.name} (te falta pagar ${cost}).`, item: next });
    }
  }
  for (const r of out) { emit('reminder', { ...r, sound: cfg.sound !== false, at: Date.now() }); R.speak(r.text.replace(/^Sugerencia: /, ''), 'reminder'); }
}

module.exports = { RESPAWN, autoTimers, endLive, pollLive, timerSeq, addTimer, removeTimer, clearTimers, emitTimers, reminders };
