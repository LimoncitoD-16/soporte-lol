// Servicios: análisis de tu historial (builds por resultados, resumen semanal, duplas y diagnóstico)
const { dd, A, builds, S, coach, champByKey, champById, lite, app, fs, path } = require('./core');
const R = require('./registro');
const store = require('../store');
const DAY = 86400000;

const isLeg = (id) => { const it = dd.state.items[String(id)]; return it && !builds.isBoots(it) && builds.isLegendary(it); };
// Con pocas partidas los porcentajes engañan: se acercan al 50 % hasta juntar suficientes
const fair = (w, n) => (w + 2) / (n + 4);

// ---------- Tus objetos y parejas de objetos con cada campeón, por victorias ----------
function buildResults(champId, role) {
  const c = champById(champId); if (!c) return null;
  let games = R.ownGames().filter(g => String(g.championId) === String(c.key) && (g.items || []).length && g.duration >= 900);
  const inRole = role ? games.filter(g => g.role === role) : []; if (inRole.length >= 4) games = inRole;
  if (games.length < 4) return { champion: lite(c), games: games.length, need: 4, items: [], pairs: [] };
  const it = {}; const pr = {};
  for (const g of games) {
    const legs = [...new Set(g.items.filter(isLeg).map(Number))].sort((a, b) => a - b);
    for (const id of legs) { const o = it[id] = it[id] || [0, 0]; o[0]++; if (g.win) o[1]++; }
    for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) { const k = legs[i] + ',' + legs[j]; const o = pr[k] = pr[k] || [0, 0]; o[0]++; if (g.win) o[1]++; }
  }
  const row = (o) => ({ games: o[0], wins: o[1], wr: o[1] / o[0], score: fair(o[1], o[0]) });
  const items = Object.entries(it).filter(([, o]) => o[0] >= 2).map(([id, o]) => ({ item: builds.itemLite(dd.state, Number(id)), ...row(o) })).sort((a, b) => b.score - a.score || b.games - a.games);
  const pairs = Object.entries(pr).filter(([, o]) => o[0] >= 2).map(([k, o]) => ({ items: k.split(',').map(x => builds.itemLite(dd.state, Number(x))), ...row(o) })).sort((a, b) => b.score - a.score || b.games - a.games);
  const wins = games.filter(g => g.win).length;
  return { champion: lite(c), games: games.length, wins, wr: wins / games.length, items: items.slice(0, 8), pairs: pairs.slice(0, 5) };
}
// La build armada con lo que más victorias te da (solo si de verdad mejora tu promedio con ese campeón)
function bestBuildIds(champId, role) {
  const r = buildResults(champId, role); if (!r || !r.items.length) return null;
  const good = r.items.filter(x => x.wr >= 0.5 && x.score >= 0.5); const pair = r.pairs.find(p => p.wr > r.wr && p.wins >= 2);
  if (!pair) return null;
  const ids = pair.items.map(x => x.id); for (const x of good) if (!ids.includes(x.item.id)) ids.push(x.item.id);
  return { ids, pair, games: r.games, wr: r.wr };
}

// ---------- Resumen semanal ----------
function weekly() {
  const now = Date.now(); const all = R.ownGames();
  const cut = (from, to) => all.filter(g => g.creation >= now - from * DAY && g.creation < now - to * DAY);
  let cur = cut(7, 0); const prev = cut(14, 7); let label = 'Últimos 7 días'; let old = false;
  if (!cur.length && all.length) { const last = Math.max(...all.map(g => g.creation)); cur = all.filter(g => g.creation > last - 7 * DAY); label = 'Tu última semana jugada'; old = true; }
  if (!cur.length) return { games: 0 };
  const a = A.aggregate(cur); const b = !old && prev.length >= 3 ? A.aggregate(prev) : null;
  const champs = a.topChamps.map(x => ({ ...x, champion: lite(champByKey(x.key)), wr: x.wins / x.games })).filter(x => x.champion);
  const best = [...champs].filter(x => x.games >= 2).sort((x, y) => fair(y.wins, y.games) - fair(x.wins, x.games))[0] || null;
  const riv = {}; for (const g of cur) if (g.laneOpponent) { const o = riv[g.laneOpponent] = riv[g.laneOpponent] || { games: 0, wins: 0, lost: 0 }; o.games++; if (g.win) o.wins++; if (g.duel && g.duel.verdict === 'perdida') o.lost++; }
  const worst = Object.entries(riv).map(([k, o]) => ({ ...o, champion: lite(champByKey(k)) })).filter(o => o.champion && o.wins < o.games).sort((x, y) => ((y.games - y.wins) * 2 + y.lost) - ((x.games - x.wins) * 2 + x.lost))[0] || null;
  // LP ganado en la ventana
  const H = store.get().lpHistory || {}; const list = (S.lcu.me ? H[S.lcu.me.puuid] : Object.values(H).sort((x, y) => (y[y.length - 1] || {}).at - (x[x.length - 1] || {}).at)[0]) || [];
  const from = Math.min(...cur.map(g => g.creation)); const lp = {};
  for (const q of ['solo', 'flex']) { const s = list.filter(x => x.queue === q && x.abs != null); const before = [...s].reverse().find(x => x.at <= from) || s.find(x => x.at > from); const last = s[s.length - 1]; if (before && last && last.at > from) lp[q] = last.abs - before.abs; }
  const plan = a.plan[0]; const gh = (store.get().goalHist || []).filter(x => x.at >= from);
  return { label, games: a.games, wins: a.wins, wr: a.winrate, prevWr: b ? b.winrate : null, kda: a.avg.kda, prevKda: b ? b.avg.kda : null, deaths: a.avg.d, best, worst, lp, improve: plan ? { area: plan.area, title: plan.title, step: plan.steps[0] } : null, goals: gh.length ? { done: gh.filter(x => x.ok).length, total: gh.length } : null, minutes: Math.round(cur.reduce((x, g) => x + g.duration, 0) / 60) };
}

// ---------- Duplas: con quién y con qué campeones ganas más ----------
function duos() {
  const games = R.ownGames().filter(g => g.allies && g.allies.length); const by = {}; const combo = {};
  for (const g of games) for (const m of g.allies) {
    if (!m.id || /^0+(-0+)*$/.test(m.id)) continue;
    const o = by[m.id] = by[m.id] || { id: m.id, name: m.name, at: 0, games: 0, wins: 0, pairs: {} };
    if (g.creation > o.at) { o.at = g.creation; o.name = m.name || o.name; }
    o.games++; if (g.win) o.wins++;
    const k = g.championId + ',' + m.champ; const p = o.pairs[k] = o.pairs[k] || [0, 0]; p[0]++; if (g.win) p[1]++;
  }
  const mk = ([k, v]) => { const [a, b] = k.split(','); return { me: lite(champByKey(a)), ally: lite(champByKey(b)), games: v[0], wins: v[1], wr: v[1] / v[0], score: fair(v[1], v[0]) }; };
  const list = Object.values(by).filter(o => o.games >= 3).map(o => ({ name: o.name || 'Jugador', games: o.games, wins: o.wins, wr: o.wins / o.games, pairs: Object.entries(o.pairs).map(mk).filter(p => p.me && p.ally).sort((a, b) => b.score - a.score || b.games - a.games).slice(0, 4) })).sort((a, b) => b.games - a.games).slice(0, 8);
  // Sin amigos fijos: qué campeón aliado te funciona mejor
  for (const g of games) for (const m of g.allies) { const p = combo[m.champ] = combo[m.champ] || [0, 0]; p[0]++; if (g.win) p[1]++; }
  const allies = Object.entries(combo).filter(([, v]) => v[0] >= 3).map(([k, v]) => ({ champion: lite(champByKey(k)), games: v[0], wins: v[1], wr: v[1] / v[0], score: fair(v[1], v[0]) })).filter(x => x.champion).sort((a, b) => b.score - a.score).slice(0, 5);
  return { known: games.length, total: R.ownGames().length, list, allies };
}

// ---------- Diagnóstico para pedir ayuda (sin datos personales ni claves) ----------
function diagnostic() {
  const d = store.get(); const s = { ...d.settings }; const os = require('os');
  for (const k of ['apiKey', 'riotId', 'leaguePath', 'favorites']) delete s[k];
  const h = Object.values(d.history || {}); let log = '';
  try { const f = path.join(app.getPath('userData'), 'soporte-lol.log'); const t = fs.readFileSync(f, 'utf8').split('\n'); const bad = t.filter(l => /error|fall[oó]|rechazada|TypeError|dañad/i.test(l)).slice(-25); log = 'ERRORES RECIENTES\n' + (bad.join('\n') || 'ninguno') + '\n\nÚLTIMAS LÍNEAS\n' + t.slice(-90).join('\n'); } catch { log = 'sin registro'; }
  const me = S.lcu.me; const names = [me && me.gameName, d.settings.riotId && d.settings.riotId.split('#')[0]].filter(x => x && x.length > 2);
  let out = ['Soporte LoL ' + app.getVersion() + ' · diagnóstico', new Date().toISOString(),
    `Windows ${os.release()} · Electron ${process.versions.electron} · ${Math.round(os.totalmem() / 2 ** 30)} GB RAM`,
    `Cliente: ${S.lcu.connected ? 'conectado, fase ' + S.lcu.phase : S.lcu.error} · Datos: parche ${dd.state.version} (${dd.state.source})`,
    `Partidas guardadas: ${h.length} · con rol: ${h.filter(g => g.role).length} · con rival: ${h.filter(g => g.laneOpponent).length} · pendientes: ${Object.keys(d.pending || {}).length} · respaldos: ${store.backups().length}`,
    'Ajustes: ' + JSON.stringify(s), '', log].join('\n');
  out = out.replace(/([A-Z]:\\Users\\)[^\\\s"]+/gi, '$1…').replace(/RGAPI-[\w-]+/g, 'RGAPI-…').replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, 'id…');
  for (const n of names) out = out.split(n).join('Jugador');
  return out;
}

module.exports = { buildResults, bestBuildIds, weekly, duos, diagnostic };
