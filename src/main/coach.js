// Coach personal: objetivo por partida, pool ideal y consejos contra tu rival de línea.
// Todo sale de tu historial guardado + Data Dragon + lo que juegan los mejores (meta.js). Sin API key.
const A = require('./knowledge/analysis');
const C = require('./knowledge/champions');
const K = require('./knowledge/counters');

const ROLE_NAMES = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Medio', BOTTOM: 'Tirador', UTILITY: 'Soporte' };
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;

// ---------------- Objetivo por partida ----------------
const GOALS = {
  deaths: {
    label: 'Muertes', lower: true, unit: '',
    text: (t) => `Muere ${t} veces o menos`,
    tip: 'Antes de avanzar, mira el minimapa: si faltan 2 o más rivales, juega más atrás.',
    live: (me) => me.deaths, game: (g) => g.deaths, fmt: (v) => String(v)
  },
  cs: {
    label: 'Farmeo', lower: false, unit: ' CS/min',
    text: (t) => `Llega a ${t} CS por minuto`,
    tip: (t) => `Al minuto 10 deberías ir en unos ${Math.round(t * 10)} CS. Vuelve a la oleada después de cada pelea.`,
    live: (me, ctx) => ctx.min >= 1 ? me.cs / ctx.min : null, game: (g) => g.cs / Math.max(1, g.duration / 60), fmt: (v) => v.toFixed(1)
  },
  vision: {
    label: 'Visión', lower: false, unit: '/min',
    text: (t) => `Visión de ${t} por minuto`,
    tip: 'Usa tu baratija cada vez que esté lista y compra una Guardia de control en cada regreso.',
    live: (me, ctx) => ctx.min >= 2 ? me.ward / ctx.min : null, game: (g) => g.vision / Math.max(1, g.duration / 60), fmt: (v) => v.toFixed(2)
  },
  kp: {
    label: 'Participación', lower: false, unit: '%',
    text: (t) => `Participa en el ${t}% de las bajas de tu equipo`,
    tip: 'Muévete a los objetivos (dragón, heraldo, barón) 30 s antes de que aparezcan.',
    live: (me, ctx) => ctx.teamKills >= 3 ? Math.round((me.kills + me.assists) / ctx.teamKills * 100) : null, game: (g) => g.kp != null ? Math.round(g.kp * 100) : null, fmt: (v) => String(v)
  }
};

function recentGames(games, role) {
  const list = games.filter(g => g && !g.remake).sort((a, b) => b.creation - a.creation);
  const inRole = role ? list.filter(g => g.role === role) : list;
  return (inRole.length >= 5 ? inRole : list).slice(0, 20);
}

// Elige UN objetivo concreto: lo que más te aleja de la referencia de tu rol, con una meta alcanzable
function pickGoal(games, role, goalHist = [], exclude = null) {
  const recent = recentGames(games, role);
  const agg = recent.length >= 3 ? A.aggregate(recent) : null;
  role = role || (agg && agg.role) || '';
  const b = A.BENCH[role] || A.BENCH[''];
  const cands = [];
  if (agg) {
    const v = agg.avg;
    cands.push({ metric: 'deaths', avg: v.d, gap: (v.d - (b.deaths - 1)) / b.deaths, target: Math.max(2, Math.min(b.deaths, Math.round(v.d - Math.max(1, (v.d - b.deaths + 1) * 0.5)))) });
    if (role !== 'UTILITY') cands.push({ metric: 'cs', avg: v.csMin, gap: (b.cs - v.csMin) / b.cs, target: r1(Math.max(v.csMin + 0.4, v.csMin + (b.cs - v.csMin) * 0.4)) });
    cands.push({ metric: 'vision', avg: v.visMin, gap: (b.vis - v.visMin) / b.vis * 0.9, target: r2(Math.max(v.visMin + 0.1, v.visMin + (b.vis - v.visMin) * 0.4)) });
    if (v.kp != null) cands.push({ metric: 'kp', avg: Math.round(v.kp * 100), gap: (b.kp - v.kp) / b.kp * 0.8, target: Math.min(75, Math.round(Math.max(v.kp * 100 + 4, (v.kp + (b.kp - v.kp) * 0.4) * 100))) });
  }
  if (!cands.length) {
    // Sin historial suficiente: objetivo base según el rol
    const base = role === 'UTILITY' ? { metric: 'vision', target: b.vis } : { metric: 'deaths', target: b.deaths };
    return build(base.metric, base.target, null, role, 'Aún no hay suficientes partidas tuyas; empezamos con lo básico de tu rol.');
  }
  cands.sort((x, y) => y.gap - x.gap);
  if (exclude && cands.length > 1) { const i = cands.findIndex(c => c.metric === exclude); if (i >= 0) cands.push(cands.splice(i, 1)[0]); }
  // Si ya cumpliste 3 veces seguidas el mismo objetivo, toca otro
  const last = goalHist.slice(-3);
  let pick = cands[0];
  if (last.length === 3 && last.every(h => h.metric === pick.metric && h.ok) && cands[1]) pick = cands[1];
  // Si ya estás arriba de la referencia en todo, pide un poco más en tu punto más flojo
  const G = GOALS[pick.metric];
  const ref = pick.metric === 'kp' ? Math.round(b.kp * 100) : pick.metric === 'deaths' ? b.deaths : pick.metric === 'cs' ? b.cs : b.vis;
  const avgTxt = G.fmt(pick.metric === 'deaths' ? r1(pick.avg) : pick.avg) + G.unit;
  const atRef = G.lower ? pick.avg <= ref : pick.avg >= ref;
  const why = atRef
    ? `Promedias ${avgTxt} en tus últimas ${recent.length} partidas (la referencia de tu rol es ${ref}${G.unit}). Ya vas bien: este es tu punto con más margen para subir de nivel.`
    : `Promedias ${avgTxt} en tus últimas ${recent.length} partidas; la referencia de tu rol es ${ref}${G.unit}. Vamos paso a paso.`;
  return build(pick.metric, pick.target, pick.avg, role, why);
}
function build(metric, target, avg, role, why) {
  const G = GOALS[metric];
  return { metric, label: G.label, target, unit: G.unit, lower: G.lower, text: G.text(target), tip: typeof G.tip === 'function' ? G.tip(target) : G.tip, why, avg, role, at: Date.now() };
}

// Progreso en vivo (desde la Live Client API)
function goalProgress(goal, lg) {
  if (!goal || !lg) return null;
  const meP = lg.players.find(p => p.isMe); if (!meP) return null;
  const [k, d, a] = (meP.kda || '0/0/0').split('/').map(Number);
  const teamKills = lg.players.filter(p => p.ally).reduce((s, p) => s + (+(p.kda || '0').split('/')[0] || 0), 0);
  const me = { kills: k, deaths: d, assists: a, cs: meP.cs || 0, ward: meP.ward || 0 };
  const ctx = { min: (lg.gameTime || 0) / 60, teamKills };
  const G = GOALS[goal.metric];
  const v = G.live(me, ctx);
  if (v == null) return { value: null, text: 'Aún es pronto', state: 'wait' };
  const t = goal.target;
  let state;
  if (G.lower) state = v > t ? 'bad' : v === t ? 'near' : 'good';
  else state = v >= t ? 'good' : v >= t * 0.88 ? 'near' : 'bad';
  const shown = G.lower ? `${v} de ${t} máx.` : `${G.fmt(v)} de ${G.fmt(t)}${G.unit}`;
  return { value: v, text: shown, state };
}

// Evaluación al terminar la partida
function evaluate(goal, g) {
  if (!goal || !g) return null;
  const G = GOALS[goal.metric]; const v = G.game(g); if (v == null) return null;
  const ok = G.lower ? v <= goal.target : v >= goal.target;
  const value = goal.metric === 'cs' ? r1(v) : goal.metric === 'vision' ? r2(v) : v;
  return { metric: goal.metric, label: goal.label, text: goal.text, target: goal.target, value, shown: G.fmt(value) + G.unit, ok, win: !!g.win, champ: g.championId, gameId: g.id, at: Date.now() };
}
function goalSummary(hist = []) {
  let streak = 0; for (let i = hist.length - 1; i >= 0; i--) { if (hist[i].ok) streak++; else break; }
  const last = hist.slice(-20);
  return { streak, done: last.filter(h => h.ok).length, total: last.length, recent: hist.slice(-8).reverse() };
}

// ---------------- Pool ideal ----------------
// 2-3 campeones por rol: los tuyos que mejor te funcionan + lo fuerte del meta si te faltan opciones.
function idealPool(dd, games, { roles = null, metaFor = null, byKey }) {
  const list = games.filter(g => g && !g.remake && g.role);
  const roleCount = {}; list.forEach(g => { roleCount[g.role] = (roleCount[g.role] || 0) + 1; });
  const rs = roles && roles.length ? roles : Object.entries(roleCount).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
  if (!rs.length) rs.push('MIDDLE');
  const out = [];
  for (const role of rs) {
    const per = {};
    for (const g of list.filter(x => x.role === role)) {
      const c = per[g.championId] = per[g.championId] || { key: String(g.championId), games: 0, wins: 0, k: 0, d: 0, a: 0 };
      c.games++; if (g.win) c.wins++; c.k += g.kills; c.d += g.deaths; c.a += g.assists;
    }
    let meta = {}; try { meta = (metaFor && metaFor(role)) || {}; } catch { meta = {}; }
    const mine = Object.values(per).map(c => {
      const ch = byKey(c.key); if (!ch) return null;
      const wr = c.wins / c.games; const score = (c.wins + 2) / (c.games + 4); // estimación prudente con pocas partidas
      const m = meta[ch.id];
      return { champion: { id: ch.id, key: ch.key, name: ch.name, image: ch.image.full }, games: c.games, wr, kda: (c.k + c.a) / Math.max(1, c.d), score: score + (m && m.wr ? (m.wr - 0.5) * 0.5 : 0), meta: m || null };
    }).filter(Boolean);
    // un campeón fuera de su posición habitual necesita más partidas para recomendarse (suele ser un rol mal detectado)
    const natural = (c) => { try { return require('./knowledge/champions').rolesOf(dd.champions[c.champion.id]).includes(role); } catch { return true; } };
    const keep = mine.filter(c => c.games >= (natural(c) ? 2 : 5) && c.wr >= 0.45).sort((a, b) => b.score - a.score).slice(0, 3)
      .map(c => ({ ...c, source: 'tuyo', reason: `${Math.round(c.wr * 100)}% en ${c.games} partidas` + (c.meta && c.meta.wr >= 0.52 ? ' · fuerte en el meta' : '') }));
    const avoid = mine.filter(c => c.games >= 5 && c.wr < 0.45).sort((a, b) => a.wr - b.wr).slice(0, 3)
      .map(c => ({ ...c, reason: `${Math.round(c.wr * 100)}% en ${c.games} partidas` }));
    // Completar con campeones fuertes entre los mejores jugadores (si hay datos suficientes)
    if (keep.length < 3) {
      const have = new Set(keep.map(c => c.champion.id).concat(avoid.map(c => c.champion.id)));
      const metaPicks = Object.entries(meta).filter(([id, m]) => !have.has(id) && m.g >= 8 && m.wr >= 0.5).sort((a, b) => (b[1].wr * Math.log(b[1].g)) - (a[1].wr * Math.log(a[1].g)));
      for (const [id, m] of metaPicks) {
        if (keep.length >= 3) break;
        const ch = dd.champions[id]; if (!ch) continue;
        const own = per[ch.key];
        keep.push({ champion: { id: ch.id, key: ch.key, name: ch.name, image: ch.image.full }, games: own ? own.games : 0, wr: own ? own.wins / own.games : null, source: 'meta', reason: `${Math.round(m.wr * 100)}% entre los mejores (${m.g} partidas)` });
      }
    }
    out.push({ role, roleName: ROLE_NAMES[role] || role, games: roleCount[role] || 0, picks: keep, avoid });
  }
  return out;
}
// ¿El campeón que estás mirando te va mal? (para avisar en la selección)
function poolWarning(games, champKey, role, pool) {
  const mine = games.filter(g => g && !g.remake && String(g.championId) === String(champKey));
  if (mine.length < 5) return null;
  const wins = mine.filter(g => g.win).length; const wr = wins / mine.length;
  if (wr >= 0.45) return null;
  const roleBlock = (pool || []).find(p => p.role === role) || (pool || [])[0];
  const alts = roleBlock ? roleBlock.picks.filter(p => String(p.champion.key) !== String(champKey)).slice(0, 3).map(p => p.champion) : [];
  return { games: mine.length, wins, wr, alts };
}

// ---------------- Rival de línea ----------------
function guessOpponent(myRole, enemies) {
  // enemies: [{ champion (objeto completo de DD), position }]
  if (!myRole) return null;
  const byPos = enemies.find(e => e.position && e.position.toUpperCase() === myRole);
  if (byPos) return byPos.champion;
  const main = enemies.find(e => e.champion && C.rolesOf(e.champion)[0] === myRole);
  if (main) return main.champion;
  const any = enemies.find(e => e.champion && C.rolesOf(e.champion).includes(myRole));
  return any ? any.champion : null;
}
const clean = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
function laneTips(dd, me, opp, oppDetail, record) {
  if (!opp) return null;
  const tips = [];
  const meRanged = me ? C.isRanged(me) : null; const oppRanged = C.isRanged(opp);
  let verdict = null;
  if (me && K.beats(me.id, opp.id)) verdict = { k: 'good', t: `${me.name} le suele ganar a ${opp.name}: juega agresivo cuando tengas ventaja de nivel.` };
  else if (me && K.beats(opp.id, me.id)) verdict = { k: 'bad', t: `${opp.name} le suele ganar a ${me.name}: juega seguro hasta nivel 6 y farmea cerca de tu torre.` };
  else verdict = { k: 'even', t: 'Línea pareja: gana quien aproveche mejor los momentos en que el otro gasta habilidades.' };
  if (me && meRanged === false && oppRanged) tips.push('Te va a pegar desde lejos: entra solo cuando falle o gaste su habilidad principal.');
  if (me && meRanged && !oppRanged) tips.push('Tienes más alcance: castígalo cada vez que se acerque a farmear.');
  if (oppDetail) {
    const R = oppDetail.spells && oppDetail.spells[3];
    if (R) { const cd = (R.cooldown || [])[0]; tips.push(`Su definitiva (${R.name}) tarda ${cd ? Math.round(cd) + ' s' : 'bastante'} en volver: cuando la gaste, es tu momento de pelear.`); }
    for (const t of (oppDetail.enemytips || []).slice(0, 3)) tips.push(clean(t));
    if (oppDetail.passive && oppDetail.passive.name) tips.push(`Pasiva: ${oppDetail.passive.name}. ${clean(oppDetail.passive.description).split('. ')[0]}.`);
  }
  for (const r of Object.values(K.POPULAR)) if (r[opp.id]) { tips.unshift(r[opp.id] + '.'); break; }
  let rec = null;
  if (record && record.games) rec = { games: record.games, wins: record.wins, text: `Llevas ${record.wins}-${record.games - record.wins} contra ${opp.name}` };
  return { opponent: { id: opp.id, key: opp.key, name: opp.name, image: opp.image.full, title: opp.title }, verdict, tips: tips.slice(0, 6), record: rec };
}

module.exports = { pickGoal, goalProgress, evaluate, goalSummary, idealPool, poolWarning, guessOpponent, laneTips, GOALS };
