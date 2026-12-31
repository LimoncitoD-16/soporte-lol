// Servicios: entrenador
const { dd, lcu, A, skills, coach, S, emit, champByKey, champById, lite } = require('./core');
const R = require('./registro');

// ------------- Habilidades y combos -------------
async function champGuide(champId, { role, enemies = [], behind = false, ahead = false } = {}) {
  const c = champById(champId); if (!c) throw new Error('Campeón no encontrado: ' + champId);
  const detail = await dd.champDetail(c.id);
  const g = skills.guideFor(c, detail);
  if (!g) return { champion: lite(c), missing: true };
  const r = role || require('../knowledge/champions').rolesOf(c)[0] || 'MIDDLE';
  const E = enemies.map(champById).filter(Boolean);
  const opp = E.find(e => require('../knowledge/champions').rolesOf(e).includes(r)) || null;
  const p = skills.plan(c, g, { role: r, enemies: E, laneOpponent: opp, behind, ahead });
  return { champion: lite(c), role: r, ...g, plan: p, laneOpponent: opp ? lite(opp) : null };
}


// ------------- Resumen al terminar la partida -------------
async function postGameSummary(tries = 0) {
  const st = require('../store');
  if (!S.lcu.connected || !S.lcu.me || st.get().settings.postGame === false) return;
  try {
    const games = await R.lcuMatches(S.lcu.me.puuid, 1, 1);
    const g = games[0];
    const fresh = g && g.id !== st.get().lastSummaryId && (Date.now() - (g.creation + g.duration * 1000)) < 3 * 3600000;
    if (!fresh) { if (tries < 8) setTimeout(() => postGameSummary(tries + 1), 10000); return; }
    st.get().lastSummaryId = g.id; R.recordHistory([g]); st.save();
    let timeline = null; try { timeline = await timelineFor(g.id); } catch (e) { require('../log').log('Línea de tiempo no disponible:', e.message); }
    if (timeline && timeline.duel) { const hh = st.get().history || {}; if (hh[g.id]) { hh[g.id].duel = timeline.duel; hh[g.id].laneOpponent = timeline.duel.opp; st.save(); } }
    S._idealPool = null; emitSummary(g, timeline, null, null);
  } catch (e) { if (tries < 8) setTimeout(() => postGameSummary(tries + 1), 10000); }
}

// Arma y manda el resumen de una partida ya guardada
function emitSummary(g, timeline, goal, hint) {
  const [dec] = R.decorate([g]);
  const hist = R.ownGames().filter(x => x.id !== g.id).sort((a, b) => b.creation - a.creation);
  const same = g.role ? hist.filter(x => x.role === g.role) : hist;     // se compara contra tu mismo rol si hay suficientes
  const avg = A.aggregate((same.length >= 5 ? same : hist).slice(0, 20));
  const cmpTo = avg ? { kda: avg.avg.kda, csMin: avg.avg.csMin, visMin: avg.avg.visMin, deaths: avg.avg.d } : null;
  if (timeline && timeline.duel) {
    const vs = R.ownGames().filter(x => String(x.laneOpponent) === String(timeline.duel.opp));
    timeline.duel.record = { games: vs.length, wins: vs.filter(x => x.win).length, lanes: vs.filter(x => x.duel && x.duel.verdict === 'ganada').length };
  }
  const note = suggestNote(g, timeline && timeline.duel);
  if (require('../store').get().settings.postGame !== false) emit('postGame', { game: dec, avg: cmpTo, timeline, goal, note, quiet: S.lcu.phase === 'ChampSelect' });
  tiltCheck(g);
}
// Nota sugerida cuando el rival te ganó la línea o la partida (tú decides si la guardas)
function suggestNote(g, duel) {
  const opp = champByKey(g.laneOpponent); const mine = champByKey(g.championId); if (!opp) return null;
  if (g.win && (!duel || duel.verdict !== 'perdida')) return null;
  const parts = [];
  if (duel) {
    if (duel.deathsToHim >= 2) parts.push('me mató ' + duel.deathsToHim + ' veces: no pelear 1 contra 1 sin ventaja');
    if (duel.csd10 != null && duel.csd10 <= -10) parts.push('iba ' + Math.abs(duel.csd10) + ' súbditos abajo al min 10: farmear más seguro');
    if (duel.gd15 != null && duel.gd15 <= -800) parts.push('llegó con ' + Math.abs(duel.gd15) + ' de oro de ventaja al min 15: pedir ayuda al jungla antes');
  }
  try { const c = require('../knowledge/counter').counterBuild(dd.state, R.buildFor(mine.id, g.role || null, [opp.id]), mine, opp); const it = c && c.counter.reasons.find(x => !/^Botas/.test(x)); if (it) parts.push('probar ' + it.split(':')[0].replace(' antes de lo normal', ' antes')); } catch { /* opcional */ }
  if (!parts.length) parts.push('perdí esta partida: jugar más seguro los primeros niveles');
  return { enemy: opp.id, enemyName: opp.name, mine: mine ? mine.id : null, text: parts.slice(0, 3).join(' · ').replace(/^./, m => m.toUpperCase()) };
}

// ------------- Línea de tiempo de la partida (oro y súbditos vs tu rival) -------------
async function timelineFor(gameId, hint = null) {
  if (!S.lcu.me) return null;
  const [game, tl] = await Promise.all([lcu.api.game(gameId), lcu.request('/lol-match-history/v1/game-timelines/' + encodeURIComponent(gameId))]);
  const idt = (game.participantIdentities || []).find(i => i.player && i.player.puuid === S.lcu.me.puuid); if (!idt || !tl || !tl.frames) return null;
  const meP = game.participants.find(p => p.participantId === idt.participantId);
  const saved = (require('../store').get().history || {})[String(gameId)] || {};
  const norm = A.fromLcu(game, S.lcu.me.puuid, hint || { role: saved._role ? saved.role : null, opp: saved.laneOpponent });
  const opp = norm && norm.laneOpponent ? game.participants.find(p => p.teamId !== meP.teamId && String(p.championId) === norm.laneOpponent) || null : null;
  const team = (pid) => (game.participants.find(p => p.participantId === Number(pid)) || {}).teamId;
  const frames = tl.frames;
  const at = (min, pid) => { const f = frames[Math.min(min, frames.length - 1)]; const pf = f && f.participantFrames && (f.participantFrames[pid] || f.participantFrames[String(pid)]); return pf ? { gold: pf.totalGold, cs: (pf.minionsKilled || 0) + (pf.jungleMinionsKilled || 0), level: pf.level } : null; };
  const goldDiff = frames.map((f, i) => { let mine = 0; let theirs = 0; for (const [pid, pf] of Object.entries(f.participantFrames || {})) { const tid = team(pf.participantId || pid); if (tid === meP.teamId) mine += pf.totalGold || 0; else theirs += pf.totalGold || 0; } return { min: i, diff: mine - theirs }; });
  // momento clave: la peor caída de oro en 3 minutos y el último cambio de quién iba ganando
  let worst = null; for (let i = 3; i < goldDiff.length; i++) { const d = goldDiff[i].diff - goldDiff[i - 3].diff; if (!worst || d < worst.d) worst = { from: i - 3, to: i, d }; }
  let best = null; for (let i = 3; i < goldDiff.length; i++) { const d = goldDiff[i].diff - goldDiff[i - 3].diff; if (!best || d > best.d) best = { from: i - 3, to: i, d }; }
  let flip = null; for (let i = 5; i < goldDiff.length; i++) if (Math.sign(goldDiff[i].diff) !== Math.sign(goldDiff[i - 1].diff) && goldDiff[i].diff !== 0) flip = i;
  const cmp = (m) => ({ min: m, me: at(m, meP.participantId), opp: opp ? at(m, opp.participantId) : null });
  const duel = opp ? duelFrom(game, tl, meP, opp) : null;
  return { opp: opp ? lite(champByKey(opp.championId)) : null, at10: cmp(10), at15: cmp(15), goldDiff, worst: worst && worst.d < -1500 ? worst : null, best: best && best.d > 1500 ? best : null, flip, duel };
}
// Tú contra tu rival de línea en una partida: cómo iban a los 10 y 15 min, quién mató a quién y cómo terminaron
function duelFrom(game, tl, meP, opp) {
  const st = (p) => { const s = p.stats || {}; return { k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0, cs: (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0), gold: s.goldEarned || 0, dmg: s.totalDamageDealtToChampions || 0, level: s.champLevel || 0 }; };
  const out = { opp: String(opp.championId), me: st(meP), them: st(opp), killsOnHim: 0, deathsToHim: 0 };
  if (tl && tl.frames) {
    const pf = (m, pid) => { const f = tl.frames[Math.min(m, tl.frames.length - 1)]; const x = f && f.participantFrames && (f.participantFrames[pid] || f.participantFrames[String(pid)]); return x ? { gold: x.totalGold || 0, cs: (x.minionsKilled || 0) + (x.jungleMinionsKilled || 0) } : null; };
    for (const m of [10, 15]) { if (tl.frames.length <= m) continue; const a = pf(m, meP.participantId); const b = pf(m, opp.participantId); if (a && b) { out['gd' + m] = a.gold - b.gold; out['csd' + m] = a.cs - b.cs; } }
    for (const f of tl.frames) for (const e of f.events || []) {
      if (e.type !== 'CHAMPION_KILL') continue;
      if (e.killerId === meP.participantId && e.victimId === opp.participantId) out.killsOnHim++;
      if (e.killerId === opp.participantId && e.victimId === meP.participantId) out.deathsToHim++;
    }
  }
  // Veredicto de la línea: oro a los 15 (o 10) más las muertes entre ustedes
  const base = out.gd15 != null ? out.gd15 : out.gd10 != null ? out.gd10 : (out.me.gold - out.them.gold) / 2;
  const score = base + (out.killsOnHim - out.deathsToHim) * 300;
  out.verdict = score >= 600 ? 'ganada' : score <= -600 ? 'perdida' : 'pareja';
  return out;
}
// Completa el historial guardado con el rival de línea de cada partida (poco a poco, nunca durante una partida)
async function backfillRivals() {
  if (S._bfBusy || !S.lcu.connected || !S.lcu.me) return;
  const busyPhase = () => ['ChampSelect', 'GameStart', 'InProgress', 'Reconnect'].includes(S.lcu.phase);
  if (busyPhase() || (S._bfAt && Date.now() - S._bfAt < 5 * 60000)) return;
  S._bfBusy = true; S._bfAt = Date.now();
  const st = require('../store'); const L = require('../log');
  let done = 0;
  try {
    if (!S._bfList) { S._bfList = true; try { R.recordHistory(await R.lcuMatches(S.lcu.me.puuid, 50, 0)); } catch { /* opcional */ } }
    const h = st.get().history || {};
    const todo = Object.values(h).filter(g => g.source === 'cliente' && (g._detail || 0) < 2 && A.counts(g)).sort((a, b) => b.creation - a.creation).slice(0, 30);
    for (const g of todo) {
      if (busyPhase() || !S.lcu.connected) break;
      try {
        const full = await lcu.api.game(g.id);
        const norm = A.fromLcu(full, S.lcu.me.puuid);
        const cur = h[g.id]; if (!cur) continue;
        cur._detail = 2;
        if (norm) { if (cur._role) norm.role = cur.role; if (cur.duel && String(cur.duel.opp) !== String(norm.laneOpponent)) delete cur.duel; cur.allies = norm.allies; cur.laneOpponent = norm.laneOpponent; cur.enemies = norm.enemies; cur.teamKills = norm.teamKills; cur.kp = norm.kp; cur.role = norm.role || cur.role; }
        if (norm && norm.laneOpponent && !cur.duel) {
          const tl = await lcu.request('/lol-match-history/v1/game-timelines/' + encodeURIComponent(g.id)).catch(() => null);
          const idt = (full.participantIdentities || []).find(i => i.player && i.player.puuid === S.lcu.me.puuid);
          const meP = idt && full.participants.find(p => p.participantId === idt.participantId);
          const opp = meP && full.participants.find(p => p.teamId !== meP.teamId && String(p.championId) === String(norm.laneOpponent));
          if (meP && opp) cur.duel = duelFrom(full, tl, meP, opp);
        }
        done++;
      } catch { /* se intenta otra vez después */ }
      await new Promise(r => setTimeout(r, 1200));
    }
  } finally {
    S._bfBusy = false;
    if (done) { st.save(); S._poolCache = null; L.log('Historial por rival: ' + done + ' partidas completadas'); emit('statsUpdated', true); }
  }
}
// Tu historial contra cada rival de línea (todas las partidas en que se sabe quién era)
function rivalHistory() {
  const games = R.ownGames().filter(g => g.laneOpponent);
  const by = {};
  for (const g of games) {
    const o = by[g.laneOpponent] = by[g.laneOpponent] || { key: String(g.laneOpponent), games: 0, wins: 0, lanes: { ganada: 0, perdida: 0, pareja: 0 }, list: [] };
    o.games++; if (g.win) o.wins++;
    if (g.duel && g.duel.verdict) o.lanes[g.duel.verdict]++;
    o.list.push({ id: g.id, creation: g.creation, win: g.win, championId: g.championId, kills: g.kills, deaths: g.deaths, assists: g.assists, role: g.role, duel: g.duel || null });
  }
  const out = Object.values(by).map(o => {
    const c = champByKey(o.key);
    o.list.sort((a, b) => b.creation - a.creation);
    o.list = o.list.slice(0, 12).map(x => ({ ...x, champion: lite(champByKey(x.championId)) }));
    return { ...o, champion: c ? lite(c) : null, wr: o.wins / o.games };
  }).filter(o => o.champion).sort((a, b) => b.games - a.games || b.wr - a.wr);
  const total = R.ownGames().length;
  return { rivals: out, known: games.length, total, pending: Object.values(require('../store').get().history || {}).filter(g => g.source === 'cliente' && (g._detail || 0) < 2 && A.counts(g)).length };
}

// ------------- Racha mala: sugerir un descanso -------------
function tiltCheck(g) {
  const cfg = require('../store').get().settings.tilt || {};
  if (cfg.on === false || g.win || g.remake) return;
  const today = new Date().toDateString();
  if (S._tiltMuted === today) return;
  const hist = Object.values(require('../store').get().history || {}).filter(x => !x.remake && Date.now() - x.creation < 8 * 3600000).sort((a, b) => b.creation - a.creation);
  let losses = 0; for (const x of hist) { if (x.win) break; losses++; }
  const limit = Math.max(2, Number(cfg.losses) || 3);
  if (losses >= limit) {
    const played = hist.reduce((a, x) => a + (x.duration || 0), 0) / 60;
    emit('tilt', { losses, minutes: Math.round(played) });
    R.speak('Llevas ' + losses + ' derrotas seguidas. Un descanso corto puede ayudarte.', 'tilt');
    require('../log').log('Aviso de racha:', losses, 'derrotas seguidas');
  }
}
function muteTiltToday() { S._tiltMuted = new Date().toDateString(); return true; }

// ------------- Coach: objetivo, pool ideal, rival de línea -------------
function ensureGoal(role, forKey) {
  if (S.goal && S._goalFor) return S.goal;
  const st = require('../store');
  try { S.goal = coach.pickGoal(R.ownGames(), role || st.get().settings.role, st.get().goalHist || []); S._goalFor = forKey; emit('goals', goalsInfo()); } catch (e) { require('../log').log('Objetivo: error', e.message); }
  return S.goal;
}
function goalsInfo() {
  const st = require('../store');
  return { on: !!(st.get().settings.goals && st.get().settings.goals.on), current: S.goal || null, preview: S.goal || (() => { try { return coach.pickGoal(R.ownGames(), st.get().settings.role, st.get().goalHist || []); } catch { return null; } })(), ...coach.goalSummary(st.get().goalHist || []) };
}
function newGoal() { const cur = S.goal || goalsInfo().preview; S.goal = null; S._goalFor = null; const st = require('../store'); S.goal = coach.pickGoal(R.ownGames(), (S.champSelect && S.champSelect.myRole) || st.get().settings.role, st.get().goalHist || [], cur && cur.metric); S._goalFor = 'manual'; emit('goals', goalsInfo()); return goalsInfo(); }
function idealPool() {
  const st = require('../store'); const roles = (st.get().settings.pool && st.get().settings.pool.roles) || [];
  if (S._idealPool && S._idealPool.roles === roles.join() && Date.now() - S._idealPool.at < 10 * 60000) return S._idealPool.pool;
  let metaFor = null; if (st.get().settings.proStats !== false) metaFor = (r) => { const m = require('../meta').champMeta(r).champs; const out = {}; for (const [k, v] of Object.entries(m)) { const c = champByKey(k); if (c) out[c.id] = { g: v.games, wr: v.winrate }; } return out; };
  const pool = coach.idealPool(dd.state, R.ownGames(), { roles, metaFor, byKey: champByKey });
  S._idealPool = { at: Date.now(), pool, roles: roles.join() };
  return pool;
}
async function buildLane(meC, role, enemies) {
  const opp = coach.guessOpponent(role, enemies.filter(e => e.champion));
  if (!opp) { S.lane = null; return null; }
  const detail = await dd.champDetail(opp.id).catch(() => null);
  const gs = R.ownGames().filter(x => String(x.laneOpponent) === String(opp.key));
  const rec = gs.length ? { games: gs.length, wins: gs.filter(x => x.win).length } : null;
  S.lane = coach.laneTips(dd.state, meC || null, opp, detail, rec);
  if (S.lane) { S.lane.role = role; S.lane.me = meC ? lite(meC) : null; }
  emit('lane', S.lane);
  // Con el rival ya confirmado (posiciones reales), la build del overlay se ajusta contra él (si no fijaste otra)
  if (meC && S._obArgs && S._obArgs.champId === meC.id) R.setOverlayBuild(meC.id, role || S._obArgs.role, enemies.filter(e => e.champion).map(e => e.champion.id));
  return S.lane;
}
async function laneFor({ me, opp }) {
  const meC = champById(me); const oC = champById(opp); if (!oC) throw new Error('Campeón no encontrado.');
  const detail = await dd.champDetail(oC.id).catch(() => null);
  const g = R.ownGames().filter(x => String(x.laneOpponent) === String(oC.key));
  return coach.laneTips(dd.state, meC || null, oC, detail, g.length ? { games: g.length, wins: g.filter(x => x.win).length } : null);
}

function setAutoImport(v) { S.autoImport = !!v; }

module.exports = { champGuide, postGameSummary, emitSummary, suggestNote, timelineFor, duelFrom, backfillRivals, rivalHistory, tiltCheck, muteTiltToday, ensureGoal, goalsInfo, newGoal, idealPool, buildLane, laneFor, setAutoImport };
