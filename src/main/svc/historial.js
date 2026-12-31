// Servicios: historial
const { dd, lcu, riot, A, S, emit, champByKey, lite } = require('./core');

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
  const manual = decorate((require('../store').get().manualMatches || []).map(A.fromManual));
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


// ------------- Historial propio (para progreso) -------------
function recordHistory(games) {
  const st = require('../store');
  const h = st.get().history || (st.get().history = {});
  let added = 0;
  for (const g of games || []) {
    if (!g || !g.id || g.source === 'manual') continue;
    if (!h[g.id]) added++;
    const { fb, champion, ...plain } = g;
    // la versión corta del historial no trae rivales: no se pierde lo que ya se sabía de la versión detallada
    const old = h[g.id];
    if (old) for (const k of ['laneOpponent', 'teamKills', 'kp', 'duel']) if (plain[k] == null && old[k] != null) plain[k] = old[k];
    if (old && (!plain.enemies || !plain.enemies.length) && old.enemies && old.enemies.length) plain.enemies = old.enemies;
    if (old && old._detail) { plain._detail = Math.max(old._detail, plain._detail || 0); if (!plain._role && old.role && (old._role || old._detail >= 2)) plain.role = old.role; }
    if (old && old._role) plain._role = 1;
    if (old && (!plain.allies || !plain.allies.length) && old.allies) plain.allies = old.allies;
    h[g.id] = plain;
  }
  const ids = Object.keys(h);
  if (ids.length > 600) ids.sort((a, b) => h[a].creation - h[b].creation).slice(0, ids.length - 600).forEach(id => delete h[id]);
  if (added) st.save();
  return added;
}

function progress() {
  const st = require('../store');
  const all = Object.values(st.get().history || {}).concat((st.get().manualMatches || []).map(A.fromManual)).filter(A.counts);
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

// ------------- Registro de LP -------------
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVS = { IV: 0, III: 1, II: 2, I: 3 };
function ladder(e) { const t = TIERS.indexOf(e.tier); if (t < 0) return null; return t >= 7 ? 2800 + e.lp : t * 400 + (DIVS[e.division] || 0) * 100 + e.lp; }
async function snapshotLP() {
  if (!S.lcu.connected || !S.lcu.me) return;
  const r = rankedFromLcu(await lcu.api.currentRanked());
  const st = require('../store'); const data = st.get();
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
  // Con LoL cerrado se muestra el registro de la última cuenta (el más reciente)
  const H = require('../store').get().lpHistory || {};
  const list = (S.lcu.me ? H[S.lcu.me.puuid] : Object.values(H).filter(l => l.length).sort((a, b) => b[b.length - 1].at - a[a.length - 1].at)[0]) || [];
  if (!list.length) return null;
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

// ------------- Tus estadísticas por campeón y por rival -------------
function ownGames() {
  const st = require('../store');
  return Object.values(st.get().history || {}).concat((st.get().manualMatches || []).map(A.fromManual)).filter(A.counts);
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

module.exports = { lcuMatches, riotMatches, decorate, rankedFromLcu, rankedFromRiot, masteryLite, myProfile, lookupRiot, lookupLcu, splitRiotId, lookupPlayer, liveTeams, recordHistory, progress, TIERS, DIVS, ladder, snapshotLP, lpSummary, ownGames, champStats };
