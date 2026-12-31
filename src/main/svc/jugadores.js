// Servicios: jugadores
const { lcu, live, A, S, emit, champByKey, champById, lite } = require('./core');
const R = require('./registro');

// ------------- Explorador de la pantalla de carga: rango, fortalezas y debilidades -------------
const scoutCache = new Map(); // puuid → { at, data }
// Rango y nivel (rápido: 2 consultas). Lo pesado (historial) va aparte para que la pantalla de carga se llene pronto.
async function scoutQuick(p, queueId) {
  const base = { riotId: p.riotId || '', champion: lite(champByKey(p.championId)), position: (p.selectedPosition || '').toUpperCase(), puuid: p.puuid, isMe: !!p.isMe };
  if (!p.puuid) return { ...base, hidden: true, loading: false };
  const c = scoutCache.get(p.puuid + ':' + p.championId + ':' + queueId);
  if (c && Date.now() - c.at < 20 * 60 * 1000) return { ...base, ...c.data, loading: false, cached: true };
  const [sum, ranked] = await Promise.all([lcu.api.summonerByPuuid(p.puuid).catch(() => null), lcu.api.rankedByPuuid(p.puuid).catch(() => null)]);
  const rk = R.rankedFromLcu(ranked);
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
  const games = await R.lcuMatches(p.puuid, 10, 0).catch(() => []);   // solo la lista: 1 consulta por jugador (antes 4)
  const matches = R.decorate(games).filter(g => !g.remake);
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
    exploit: agg && agg.exploit ? agg.exploit.slice(0, 2).map(x => x.replace(/\{champ:(\d+)\}/g, (m, k) => (champByKey(k) || { name: 'su campeón' }).name)) : [], tags: tags.slice(0, 3), private: !matches.length
  };
  scoutCache.set(p.puuid + ':' + p.championId + ':' + queueId, { at: Date.now(), data });
  return { ...quick, ...data, loading: false };
}
// Mismo orden que la pantalla de carga de LoL: TOP, JUNGLA, MEDIO, TIRADOR, SOPORTE.
const ROLE_ORDER = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
function normRole(r) { r = String(r || '').toUpperCase(); if (r === 'MID') return 'MIDDLE'; if (r === 'ADC' || r === 'BOT') return 'BOTTOM'; if (r === 'SUPPORT') return 'UTILITY'; return ROLE_ORDER.includes(r) ? r : ''; }
function sortByRole(team) {
  const C = require('../knowledge/champions');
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
  // Se anota la partida (número, tu rol y tu rival reales) para guardarla sin falta al terminar
  { const meT = allies.find(p => p.isMe); const oppT = meT && meT.selectedPosition && enemies.find(p => p.selectedPosition === meT.selectedPosition); R.trackGame(gameId, { queueId, role: (meT && meT.selectedPosition) || '', opp: oppT ? String(oppT.championId) : null, champ: meT ? String(meT.championId) : null }); S.queueId = queueId; }
  // Partida nueva: el rival de la anterior no se queda en el overlay
  if (S.lane) { S.lane = null; S._laneFor = null; emit('lane', null); }
  if (require('../store').get().settings.laneTips !== false) {
    const meS = allies.find(p => p.isMe);
    if (meS) { S._laneFor = null; R.buildLane(champByKey(meS.championId), (meS.selectedPosition || '').toUpperCase() || (S.champSelect && S.champSelect.myRole) || require('../store').get().settings.role, enemies.map(p => ({ champion: champByKey(p.championId), position: p.selectedPosition }))).catch(() => {}); }
  }
  const blank = (p) => ({ ...p, position: (p.selectedPosition || '').toUpperCase(), champion: lite(champByKey(p.championId)), loading: true });
  S.scout = { gameId, queueId, status: 'cargando', at: Date.now(), alliesTop: mineIsOne, myPos: ((allies.find(p => p.isMe) || {}).selectedPosition || '').toUpperCase(), allies: allies.map(blank), enemies: enemies.map(blank) };
  // Tu historial contra tu rival de línea (se ve en su tarjeta)
  { const r = S.scout.enemies.find(p => p.position && p.position === S.scout.myPos); if (r) { const gs = R.ownGames().filter(x => String(x.laneOpponent) === String(r.championId)); if (gs.length) r.vsMe = { games: gs.length, wins: gs.filter(x => x.win).length }; } }
  emit('scout', S.scout);
  const L = require('../log');
  L.log('Analizando jugadores de la partida', gameId, 'cola', queueId, 'aliados', allies.map(p => p.selectedPosition).join(','), 'rivales', enemies.map(p => p.selectedPosition).join(','));
  const live = () => S.scout && S.scout.gameId === gameId;
  // Fase 1: rango y nivel de los 10 a la vez → se ve en 1-2 s
  const all = [...enemies.map((p, i) => ['enemies', i, p]), ...allies.map((p, i) => ['allies', i, p])];
  const quick = await Promise.all(all.map(([, , p]) => scoutQuick(p, queueId).catch(e => ({ ...blank(p), error: e.message }))));
  if (!live()) return;
  all.forEach(([side, i], k) => { S.scout[side][i] = { ...S.scout[side][i], ...quick[k] }; });
  S.scout.status = 'rangos'; emit('scout', S.scout);
  L.log('Pantalla de carga: rangos listos en ' + (Date.now() - S.scout.at) + ' ms');
  // Fase 2: historial reciente. Tu rival va primero, luego los demás rivales y al final tus aliados
  const order = all.map((_, i) => i).sort((a, b) => rank2(a) - rank2(b));
  function rank2(i) { const [side, , p] = all[i]; return (side === 'enemies' && p.selectedPosition === S.scout.myPos ? 0 : side === 'enemies' ? 1 : 2) * 10 + i; }
  let idx = 0; let lastEmit = 0;
  const worker = async () => {
    while (idx < all.length) {
      const k = order[idx++]; const [side, i, p] = all[k];
      let r; try { r = await scoutHistory(p, quick[k], queueId); } catch (e) { r = { ...quick[k], loading: false, error: e.message }; }
      if (!live()) return;
      S.scout[side][i] = { ...S.scout[side][i], ...r };
      if (Date.now() - lastEmit > 400) { lastEmit = Date.now(); emit('scout', S.scout); }
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(() => worker()));
  if (live()) { S.scout.status = 'listo'; emit('scout', S.scout); L.log('Pantalla de carga: todo listo en ' + (Date.now() - S.scout.at) + ' ms'); }
}

async function importItems(b) {
  R.needLcu();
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

module.exports = { scoutCache, scoutQuick, scoutHistory, ROLE_ORDER, normRole, sortByRole, startScout, importItems };
