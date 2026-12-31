// "Lo que usan los mejores": estadísticas reales sin API key.
// El propio cliente de LoL (LCU) da la clasificación de Retador / Gran Maestro / Maestro de tu región
// y el historial de partidas de cualquier jugador. Con eso la app junta, poco a poco y en segundo plano,
// las partidas clasificatorias recientes de los mejores y calcula qué runas, ítems y hechizos usan más
// por campeón y posición, y con qué % de victorias. Si el cliente no da la clasificación y tienes
// una API key, se usa como respaldo.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const lcu = require('./lcu');
const L = require('./log');

const FILE = () => path.join(app.getPath('userData'), 'meta-stats.json');
const MAX_PLAYERS = 600;           // jugadores revisados por actualización
const GAP_MS = 900;               // pausa entre jugadores (no satura el cliente)
const REFRESH_H = 12;              // cada cuánto se vuelve a juntar (solo suma partidas nuevas)
const MIN_GAMES = 10;               // con menos partidas no se muestra como build de los mejores
const PAGES = 3;                   // hasta 60 partidas por jugador (20 por página)
let DB = null; let running = false; let progress = null;
let deps = null; // { dd, canRun, riot, getSettings, onUpdate }

function load() {
  if (DB) return DB;
  try { DB = JSON.parse(fs.readFileSync(FILE(), 'utf8')); } catch { DB = null; }
  if (!DB || !DB.data) DB = { patch: null, updatedAt: 0, players: 0, games: 0, tiers: [], data: {}, seen: {} };
  return DB;
}
function save() { try { fs.writeFileSync(FILE(), JSON.stringify(DB)); } catch (e) { L.log('meta: no se pudo guardar', e.message); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const patchOf = (v) => String(v || '').split('.').slice(0, 2).join('.');

// Busca jugadores (con puuid) en la respuesta del cliente, sin depender de su forma exacta
function findPlayers(obj, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) { obj.forEach(x => findPlayers(x, out)); return out; }
  if (typeof obj.puuid === 'string' && obj.puuid.length > 20) out.push({ puuid: obj.puuid, lp: obj.leaguePoints || obj.lp || 0 });
  for (const k of Object.keys(obj)) if (obj[k] && typeof obj[k] === 'object') findPlayers(obj[k], out);
  return out;
}
async function apexPlayers() {
  const got = []; const tiers = [];
  for (const tier of ['CHALLENGER', 'GRANDMASTER', 'MASTER']) {
    if (got.length >= MAX_PLAYERS) break;
    try {
      const r = await lcu.request(`/lol-ranked/v1/apex-leagues/RANKED_SOLO_5x5/${tier}`);
      const list = findPlayers(r).sort((a, b) => b.lp - a.lp);
      if (list.length) { tiers.push(tier); got.push(...list); }
    } catch (e) { L.log('meta: el cliente no dio la liga', tier, e.message); }
  }
  if (!got.length && deps.riot && deps.getSettings().apiKey) {
    try {
      const r = await deps.riot.api.challengerLeague('RANKED_SOLO_5x5');
      const list = findPlayers(r).sort((a, b) => b.lp - a.lp);
      if (list.length) { tiers.push('CHALLENGER (API key)'); got.push(...list); }
    } catch (e) { L.log('meta: respaldo con API key falló', e.message); }
  }
  const uniq = []; const s = new Set(); for (const p of got) if (!s.has(p.puuid)) { s.add(p.puuid); uniq.push(p); }
  return { players: uniq.slice(0, MAX_PLAYERS), tiers };
}

const ROLE_OF = (p) => {
  const t = p.timeline || {}; const lane = t.lane; const role = t.role;
  if (lane === 'TOP') return 'TOP';
  if (lane === 'JUNGLE') return 'JUNGLE';
  if (lane === 'MIDDLE' || lane === 'MID') return 'MIDDLE';
  if (lane === 'BOTTOM' || lane === 'BOT') return role === 'DUO_SUPPORT' ? 'UTILITY' : 'BOTTOM';
  return null;
};
function bump(map, key, win) { if (key == null || key === '') return; const v = map[key] || (map[key] = [0, 0]); v[0]++; if (win) v[1]++; }

function addGame(g, patch, puuid) {
  if (!g || g.queueId !== 420) return false;              // solo Clasificatoria Solo/Dúo
  const gp = patchOf(g.gameVersion);
  let store = null;
  if (gp === patch) store = DB.data;
  else if (DB.prev && gp === DB.prev.patch) store = DB.prev.data;  // parche anterior: cuenta con menos peso
  if (!store) return false;
  if (g.gameDuration && g.gameDuration < 900) return false; // ignora rendiciones tempranas
  const idt = (g.participantIdentities || []).find(i => i.player && i.player.puuid === puuid);
  const p = (idt && (g.participants || []).find(x => x.participantId === idt.participantId)) || (g.participants || [])[0]; if (!p || !p.stats) return false;
  const role = ROLE_OF(p); if (!role) return false;
  const key = String(p.championId) + ':' + role;
  const st = p.stats; const win = !!st.win;
  const d = store[key] || (store[key] = { g: 0, w: 0, key: {}, page: {}, items: {}, boots: {}, spells: {}, shards: {} });
  d.g++; if (win) d.w++;
  bump(d.key, st.perk0, win);
  const page = [st.perkPrimaryStyle, st.perk0, st.perk1, st.perk2, st.perk3, st.perkSubStyle, st.perk4, st.perk5].join(',');
  bump(d.page, page, win);
  bump(d.shards, [st.statPerk0, st.statPerk1, st.statPerk2].join(','), win);
  const items = [st.item0, st.item1, st.item2, st.item3, st.item4, st.item5].filter(Boolean);
  for (const id of new Set(items)) {
    const it = deps.dd().items[String(id)]; if (!it || !it.gold) continue;
    const boots = (it.tags || []).includes('Boots') && it.gold.total >= 900 && it.gold.total <= 1500;
    if (boots) bump(d.boots, id, win);
    else if (it.gold.total >= 2200 && !(it.into && it.into.length)) bump(d.items, id, win);
  }
  bump(d.spells, [p.spell1Id, p.spell2Id].sort((a, b) => a - b).join(','), win);
  return true;
}

async function refresh(force = false) {
  load();
  if (running || !deps) return;
  const dd = deps.dd(); const patch = patchOf(dd.version);
  if (!patch) return;
  if (!force && DB.patch === patch && Date.now() - DB.updatedAt < REFRESH_H * 3600000) return;
  running = true;
  try {
    if (DB.patch !== patch) {
      const prevPatch = DB.patch && DB.games ? { patch: DB.patch, data: DB.data } : (DB.prev || null);
      DB = { patch, updatedAt: 0, players: 0, games: 0, tiers: [], data: {}, seen: DB.seen || {}, prev: prevPatch, chk: {} };
    }
    if (!DB.prev) { const [ma, mi] = patch.split('.').map(Number); DB.prev = { patch: ma + '.' + Math.max(1, mi - 1), data: {} }; }
    if (!DB.pls) { DB.pls = {}; DB.plBase = DB.players || 0; }
    if (!DB.chk) DB.chk = {};
    const got = await apexPlayers(); const tiers = got.tiers; const since = Date.now() - REFRESH_H * 3600000;
    // Primero los que nunca se han revisado y luego los más viejos: así, aunque cierres la app, la siguiente vez sigue donde se quedó
    const pid = (p) => p.puuid.slice(0, 16);
    const players = got.players.filter(p => (DB.chk[pid(p)] || 0) < since || force).sort((a, b) => (DB.chk[pid(a)] || 0) - (DB.chk[pid(b)] || 0));
    if (got.players.length && !players.length) { DB.updatedAt = Date.now(); save(); return; }
    if (!players.length) { L.log('meta: sin jugadores de élite disponibles'); progress = { done: 0, total: 0, error: 'El cliente no dio la clasificación de los mejores jugadores.' }; return; }
    DB.tiers = tiers;
    progress = { done: 0, total: players.length };
    L.log('meta: revisando partidas de', players.length, 'jugadores (de', got.players.length, 'en', tiers.join(', ') + ')');
    for (const pl of players) {
      while (!deps.canRun()) await sleep(15000);      // nunca durante una partida o la selección
      try {
        let added = 0;
        for (let pg = 0; pg < PAGES; pg++) {
          const list = await lcu.request(`/lol-match-history/v1/products/lol/${encodeURIComponent(pl.puuid)}/matches?begIndex=${pg * 20}&endIndex=${pg * 20 + 19}`);
          const games = (list && list.games && list.games.games) || [];
          let recent = 0;
          for (const g of games) {
            const gp = patchOf(g.gameVersion); if (gp === patch || (DB.prev && gp === DB.prev.patch)) recent++;
            const id = g.gameId + ':' + pl.puuid.slice(0, 6); if (DB.seen[id] || DB.seen[String(g.gameId)]) continue;   // por jugador: la misma partida puede traer a varios
            if (addGame(g, patch, pl.puuid)) { DB.seen[id] = 1; if (gp === patch) DB.games++; added++; }
          }
          if (games.length < 20 || recent === 0) break;   // ya no hay partidas recientes
          await sleep(300);
        }
        if (added) { DB.pls[pl.puuid.slice(0, 16)] = 1; DB.players = (DB.plBase || 0) + Object.keys(DB.pls).length; }
        DB.chk[pid(pl)] = Date.now();
      } catch (e) { if (/ECONN|conectado/.test(e.message)) { L.log('meta: pausa, se cerró el cliente'); save(); return; } DB.chk[pid(pl)] = Date.now(); /* jugador sin historial visible */ }
      progress.done++;
      if (progress.done % 5 === 0) { trimSeen(); save(); deps.onUpdate && deps.onUpdate(status()); }
      await sleep(GAP_MS);
    }
    DB.updatedAt = Date.now(); save();
    L.log('meta: listo,', DB.games, 'partidas de', DB.players, 'jugadores');
  } catch (e) { L.log('meta: error', e.message); }
  finally { running = false; progress = progress && { ...progress, finished: true }; deps.onUpdate && deps.onUpdate(status()); }
}

function trimSeen() { const k = Object.keys(DB.seen); if (k.length > 60000) for (const x of k.slice(0, k.length - 50000)) delete DB.seen[x]; }
// Datos del parche actual + parche anterior a la mitad de peso
function merged(key) {
  const a = DB.data[key]; const b = DB.prev && DB.prev.data && DB.prev.data[key];
  if (!b) return a ? { ...a, prevGames: 0 } : null;
  const W = 0.5; const out = { g: 0, w: 0, key: {}, page: {}, items: {}, boots: {}, spells: {}, shards: {}, prevGames: b.g };
  for (const [src, w] of [[a, 1], [b, W]]) {
    if (!src) continue;
    out.g += src.g * w; out.w += src.w * w;
    for (const f of ['key', 'page', 'items', 'boots', 'spells', 'shards']) for (const [k, v] of Object.entries(src[f] || {})) { const o = out[f][k] || (out[f][k] = [0, 0]); o[0] += v[0] * w; o[1] += v[1] * w; }
  }
  out.g = Math.round(out.g); out.w = Math.round(out.w);
  return out;
}
function status() {
  load();
  const prevGames = DB.prev && DB.prev.data ? Object.values(DB.prev.data).reduce((a, x) => a + x.g, 0) : 0;
  return { patch: DB.patch, updatedAt: DB.updatedAt, players: DB.players, games: DB.games, prevPatch: DB.prev && DB.prev.patch, prevGames, tiers: DB.tiers, champs: Object.keys(DB.data).length, running, progress };
}

const top = (map, min = 1) => Object.entries(map).filter(([, v]) => v[0] >= min).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]);
const pct = (v, total) => total ? Math.round(v / total * 100) : 0;

// Build "de los mejores" con la misma forma que las builds normales (para importarla igual)
function proBuild(champ, role) {
  load();
  const dd = deps.dd(); const B = require('./knowledge/builds'); const C = require('./knowledge/champions');
  const d = merged(String(champ.key) + ':' + role);
  if (!d || d.g < MIN_GAMES) return { available: false, games: d ? d.g : 0, need: MIN_GAMES, status: status() };
  const page = top(d.page)[0]; const ids = page[0].split(',').map(Number);
  const runes = B.resolveRunes(dd, ids);
  const sh = (top(d.shards)[0] || [''])[0].split(',').map(Number).filter(Boolean);
  const sp = (top(d.spells)[0] || [''])[0].split(',').map(k => (dd.spellByKey[k] || {}).id).filter(Boolean);
  const spells = B.resolveSpells(dd, sp.includes('SummonerFlash') ? ['SummonerFlash', ...sp.filter(x => x !== 'SummonerFlash')] : sp);
  const itemsRanked = top(d.items).slice(0, 9); const slots = B.slotsFor(role);
  // Si el historial no trae las botas (en bot van en su propio espacio), se usan las de la build recomendada
  const own = B.build(dd, champ, role).core.map(x => x.id); const isB = (id) => B.isBoots(dd.items[String(id)] || {});
  const boots = (top(d.boots)[0] || [])[0] || own.find(isB);
  const ids2 = B.legal([...itemsRanked.map(([id]) => id), ...own.filter(id => !isB(id))]);
  const core = ids2.slice(0, boots ? slots - 1 : slots).map(id => B.itemLite(dd, id)).filter(Boolean);
  if (boots) core.splice(Math.min(1, core.length), 0, B.itemLite(dd, Number(boots)));
  const allGames = Object.values(DB.data).reduce((a, x) => a + x.g, 0);
  return {
    available: true, pro: true,
    champion: { id: champ.id, name: champ.name, image: champ.image.full, title: champ.title },
    role, roleName: C.ROLE_NAMES[role], archetype: 'pro', archetypeName: 'De los mejores', patch: dd.version,
    runes, shards: B.shardLite(sh.length === 3 ? sh : [5008, 5008, 5011]), spells, start: [], core: core.filter(Boolean).slice(0, slots), situational: [],
    stats: {
      games: d.g, winrate: pct(d.w, d.g), pickrate: allGames ? Math.round(d.g / allGames * 1000) / 10 : 0,
      page: { games: page[1][0], usage: pct(page[1][0], d.g), winrate: pct(page[1][1], page[1][0]) },
      keystones: top(d.key).slice(0, 3).map(([id, v]) => ({ id: Number(id), name: (dd.runeById[id] || {}).name || id, icon: (dd.runeById[id] || {}).icon, usage: pct(v[0], d.g), winrate: pct(v[1], v[0]) })),
      items: itemsRanked.map(([id, v]) => ({ ...B.itemLite(dd, Number(id)), usage: pct(v[0], d.g), winrate: pct(v[1], v[0]) })).filter(x => x.name),
      spells: top(d.spells).slice(0, 2).map(([k, v]) => ({ ids: k.split(',').map(x => (dd.spellByKey[x] || {}).id).filter(Boolean), usage: pct(v[0], d.g), winrate: pct(v[1], v[0]) }))
    },
    source: { tiers: DB.tiers, players: DB.players, totalGames: DB.games, updatedAt: DB.updatedAt, prevPatch: d.prevGames ? DB.prev.patch : null, prevGames: Math.round(d.prevGames || 0) },
    verification: { patch: dd.version, ok: true, runeNotes: runes.notes || [] }, tips: [], reasons: []
  };
}
// Para el Draft: qué tan jugado y ganador es cada campeón entre los mejores, por posición
function champMeta(role) {
  load();
  const keys = new Set([...Object.keys(DB.data), ...Object.keys((DB.prev && DB.prev.data) || {})]);
  const out = {}; const rows = [...keys].filter(k => k.endsWith(':' + role)).map(k => [k, merged(k)]).filter(([, v]) => v);
  const total = rows.reduce((a, [, v]) => a + v.g, 0);
  for (const [k, v] of rows) out[k.split(':')[0]] = { games: v.g, winrate: v.g ? v.w / v.g : 0, share: total ? v.g / total : 0 };
  return { total, champs: out };
}

function init(d) { deps = d; }
module.exports = { init, refresh, status, proBuild, champMeta };
