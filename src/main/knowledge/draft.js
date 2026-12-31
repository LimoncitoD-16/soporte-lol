// Sugerencias de picks y bans. Combina: rol, composición aliada, composición rival,
// ventajas de clase (counters), tu historial personal (comodidad) y una tabla de meta editable.
// Nota honesta: Riot no publica winrates globales por parche; si quieres ajustar el "meta"
// edita meta.json (ver README) y la app lo aplica sin recompilar.
const C = require('./champions');
const K = require('./counters');
const SY = require('./synergy');

const CLASS_ES = { Assassin: 'asesino', Marksman: 'tirador', Mage: 'mago', Fighter: 'luchador', Tank: 'tanque', Support: 'support' };
const M = {
  Assassin: { Marksman: 2, Mage: 1.5, Support: 1, Tank: -2, Fighter: -1, Assassin: 0 },
  Marksman: { Tank: 2, Fighter: 0.5, Assassin: -1.5, Mage: 0, Support: 0, Marksman: 0 },
  Mage:     { Fighter: 1, Tank: 0.5, Assassin: -1.5, Marksman: 0.5, Support: 0, Mage: 0 },
  Fighter:  { Marksman: 1.5, Assassin: 1, Mage: -0.5, Tank: 1, Support: 0.5, Fighter: 0 },
  Tank:     { Assassin: 2, Fighter: 0.5, Marksman: -1.5, Mage: -0.5, Support: 0, Tank: 0 },
  Support:  { Assassin: -1, Fighter: -0.5, Marksman: 0.5, Mage: 0, Tank: 0, Support: 0 }
};
const cls = (c) => (c.tags && c.tags[0]) || 'Fighter';
const matchup = (a, b) => (M[cls(a)] && M[cls(a)][cls(b)]) || 0;

function tierBonus(meta, id) {
  const t = meta && meta.tiers && meta.tiers[id];
  return t === 'S' ? 3 : t === 'A' ? 2 : t === 'B' ? 1 : t === 'C' ? -0.5 : 0;
}

// pool: { [championKey]: { games, wins } }
function suggest(dd, { role, pro = null, me = null, partner = null, allies = [], enemies = [], bans = [], pool = {}, meta = {}, favorites = [] }) {
  const favSet = new Set(favorites);
  const all = Object.values(dd.champions);
  const taken = new Set([...allies, ...enemies].map(c => c.id).filter(id => !me || id !== me.id).concat(bans.map(b => b.id || b)));
  const A = allies.filter(c => !me || c.id !== me.id); const E = enemies;
  const apAllies = A.filter(c => C.damageType(c) === 'AP').length;
  const adAllies = A.length - apAllies;
  const frontAllies = A.filter(C.isFrontline).length;
  const engageAllies = A.filter(c => C.has('engage', c)).length;
  const laneEnemies = E.filter(e => C.rolesOf(e).includes(role));
  const frontEnemies = E.filter(C.isFrontline).length;
  const healEnemies = E.filter(c => C.has('heal', c));
  const assassinsEnemy = E.filter(c => cls(c) === 'Assassin').length;
  const lane = laneEnemies[0] || null;
  // Línea inferior: ¿ya está tu pareja (ADC o support)?
  const isBot = role === 'BOTTOM' || role === 'UTILITY';
  const partnerRole = role === 'BOTTOM' ? 'UTILITY' : role === 'UTILITY' ? 'BOTTOM' : null;
  if (isBot && !partner) partner = A.find(c => C.rolesOf(c).includes(partnerRole) && !C.rolesOf(c).includes(role)) || null;

  // Lo que le falta a tu equipo (en palabras simples)
  const needs = [];
  if (A.length >= 2 && apAllies <= 1 && adAllies >= 2) needs.push('daño mágico (AP)');
  if (A.length >= 2 && adAllies <= 1 && apAllies >= 2) needs.push('daño físico (AD)');
  if (A.length >= 2 && frontAllies === 0) needs.push('un tanque o línea delantera');
  if (A.length >= 2 && engageAllies === 0) needs.push('alguien que inicie peleas');
  if (assassinsEnemy >= 2) needs.push('protección contra asesinos');

  const picks = [];
  for (const c of all) {
    if (taken.has(c.id)) continue;
    const roles = C.rolesOf(c);
    if (!roles.includes(role)) continue;
    let score = 3; const pros = []; const cons = []; const tags = [];
    const dmg = C.damageType(c);
    if (A.length >= 2 && apAllies <= 1 && dmg === 'AP' && adAllies >= 2) { score += 2; pros.push('Le da a tu equipo el daño mágico que le falta'); tags.push('Equilibra daño'); }
    if (A.length >= 2 && adAllies <= 1 && dmg === 'AD' && apAllies >= 2) { score += 2; pros.push('Le da a tu equipo el daño físico que le falta'); tags.push('Equilibra daño'); }
    if (A.length >= 2 && frontAllies === 0 && C.isFrontline(c)) { score += 2; pros.push('Aguanta daño al frente: tu equipo no tiene tanque'); tags.push('Tanque'); }
    if (A.length >= 2 && engageAllies === 0 && C.has('engage', c)) { score += 1.5; pros.push('Puede iniciar las peleas'); tags.push('Inicia peleas'); }
    if (assassinsEnemy >= 2 && (C.has('peel', c) || cls(c) === 'Tank')) { score += 1; pros.push('Protege a tu equipo de ' + assassinsEnemy + ' asesinos rivales'); }
    if (E.length >= 3 && frontEnemies <= 1 && ['Assassin', 'Mage'].includes(cls(c))) { score += 1; pros.push('El rival es frágil: lo castigas con daño rápido'); }
    if (frontEnemies >= 2 && (cls(c) === 'Marksman' || C.has('scaling', c))) { score += 1; pros.push('Bueno contra los ' + frontEnemies + ' tanques rivales'); }

    // Enfrentamientos de clase (doble peso contra tu rival de línea)
    let mu = 0; let worst = null;
    for (const e of E) {
      const w = laneEnemies.includes(e) ? 2 : 0.6;
      const v = matchup(c, e) * w; mu += v;
      if (!worst || v < worst.v) worst = { e, v };
    }
    score += mu * 0.6;
    let vsLane = null;
    if (lane) {
      let v = matchup(c, lane);
      if (K.beats(c.id, lane.id)) { score += 3; v += 3; pros.unshift('Suele ganarle a ' + lane.name + ' en línea'); tags.unshift('Counter'); }
      if (K.beats(lane.id, c.id)) { score -= 3; v -= 3; cons.unshift(lane.name + ' le suele ganar en línea'); }
      if (role === 'TOP' && C.isRanged(c) && !C.isRanged(lane)) { score += 1; v += 1; pros.push('Su rango castiga a ' + lane.name + ' (cuerpo a cuerpo)'); }
      vsLane = { name: lane.name, id: lane.id, verdict: v >= 1 ? 'ventaja' : v <= -1 ? 'desventaja' : 'parejo' };
      if (vsLane.verdict === 'desventaja' && !cons.length) cons.push(lane.name + ' (' + CLASS_ES[cls(lane)] + ') te puede presionar en línea');
    }
    if (worst && worst.v <= -1.5 && (!lane || worst.e.id !== lane.id)) cons.push('Cuidado con ' + worst.e.name);

    // Comodidad: lo que tú juegas
    const p = pool[c.key];
    if (p && p.games) {
      const wr = p.wins / p.games;
      score += Math.min(4, p.games * 0.6) + (p.games >= 3 ? (wr - 0.5) * 4 : 0);
      pros.push('Lo juegas seguido: ' + p.games + ' partidas, ' + Math.round(wr * 100) + '% ganadas');
      tags.push('Tu pool');
    } else if (!(p && p.mastery > 20000) && c.info && c.info.difficulty >= 8) { score -= 0.6; cons.push('Difícil si no lo has practicado'); }
    if (p && p.mastery > 10000) { score += Math.min(3, p.mastery / 25000); if (!(p && p.games)) { pros.push('Tienes ' + Math.round(p.mastery / 1000) + 'k de maestría'); tags.push('Tu pool'); } }
    const tb = tierBonus(meta, c.id);
    if (tb) { score += tb; pros.push('Tier ' + meta.tiers[c.id] + ' en tu tabla de meta'); }
    const pm = pro && pro.total >= 150 && pro.champs[c.key];
    if (pm && pm.games >= 12) {
      const wr = Math.round(pm.winrate * 100);
      if (pm.share >= 0.025) { score += Math.min(2, pm.share * 25) + (wr - 50) * 0.06; pros.push('Muy usado por los mejores: ' + pm.games + ' partidas, ' + wr + '% ganadas'); tags.push('Pro'); }
      else if (wr >= 55) { score += 0.8; pros.push('Gana ' + wr + '% entre los mejores (' + pm.games + ' partidas)'); }
    }
    if (favSet.has(c.id)) { score += 2.5; tags.unshift('★ Tuyo'); }
    let duo = null;
    if (isBot && partner) {
      const r = role === 'BOTTOM' ? SY.pair(c.id, partner.id) : SY.pair(partner.id, c.id);
      if (r.score >= 1.5) { score += r.score * 0.9; pros.unshift('Gran pareja con ' + partner.name + ': ' + r.reason.charAt(0).toLowerCase() + r.reason.slice(1)); tags.unshift('Sinergia'); }
      else if (r.score === 0 && r.reason) cons.push('Con ' + partner.name + ': ' + r.reason.charAt(0).toLowerCase() + r.reason.slice(1));
      duo = { with: partner.name, score: r.score };
    } else if (isBot) {
      const best = SY.bestFor(dd, c.id, role, taken)[0];
      if (best && best.classic) { score += 0.5; pros.push('Combina muy bien con ' + best.name + ' (si tu ' + (role === 'BOTTOM' ? 'support' : 'ADC') + ' lo elige)'); }
    }

    if (C.has('scaling', c)) pros.push('Se vuelve muy fuerte en partidas largas');
    else if (C.has('early', c)) pros.push('Fuerte desde el inicio');
    if (!pros.length) pros.push('Opción estable para ' + C.ROLE_NAMES[role]);
    picks.push({ fav: favSet.has(c.id), id: c.id, key: c.key, name: c.name, image: c.image.full, score: Math.round(score * 10) / 10, pros: [...new Set(pros)].slice(0, 3), cons: [...new Set(cons)].slice(0, 2), tags: [...new Set(tags)].slice(0, 3), vsLane, cls: CLASS_ES[cls(c)], dmg, duo, why: pros.slice(0, 4) });
  }
  picks.sort((a, b) => b.score - a.score);

  // ---- Tu pool: el mejor contra tu línea, contra su equipo y para ambas ----
  const poolPicks = poolBest(all, { role, lane, E, taken, pool, favSet });

  const top = picks[0] ? picks[0].score : 1; const base = picks.length ? picks[Math.min(picks.length - 1, 9)].score : 0;
  picks.forEach((x, i) => {
    const rel = top > base ? (x.score - base) / (top - base) : 1;
    x.verdict = i === 0 ? 'mejor' : rel >= 0.6 ? 'muy' : rel >= 0.3 ? 'buena' : 'situacional';
    x.headline = x.vsLane && x.vsLane.verdict === 'ventaja' && x.pros[0].startsWith('Suele') ? x.pros[0] : x.pros[0];
  });

  // ---- Bans ----
  const myChamps = Object.entries(pool).filter(([k]) => k !== '__lostVs').sort((a, b) => (b[1].games * 30000 + (b[1].mastery || 0)) - (a[1].games * 30000 + (a[1].mastery || 0))).slice(0, 3).map(([k]) => dd.byKey[k]).filter(Boolean);
  const favChamps = favorites.map(id => dd.champions[id]).filter(Boolean);
  // A quién proteger: tu campeón elegido/declarado primero, luego tus favoritos y los que más juegas
  const protect = []; for (const c of [me, ...favChamps, ...myChamps]) if (c && !protect.find(x => x.id === c.id) && C.rolesOf(c).includes(role)) protect.push(c);
  const reference = (protect.length ? protect : picks.slice(0, 3).map(p => dd.champions[p.id])).slice(0, 4);
  const lostVs = pool.__lostVs || {};
  const popular = (K.POPULAR[role] || {});
  const banList = [];
  const mine = new Set([...favSet, ...myChamps.map(c => c.id), ...(me ? [me.id] : []), ...reference.map(c => c.id)]); // nunca sugerir banear tus propios campeones
  for (const c of all) {
    if (taken.has(c.id) || mine.has(c.id)) continue;
    const roles = C.rolesOf(c);
    const sameLane = roles.includes(role);
    if (!sameLane && !roles.includes('JUNGLE') && !lostVs[c.key]) continue;
    let s = 0; const why = []; const tags = [];
    const beaten = reference.filter(m => K.beats(c.id, m.id));
    if (beaten.length && sameLane) { s += 3 + beaten.length; why.push('Le suele ganar a ' + beaten.map(m => m.name).join(' y ') + (me && beaten.some(m => m.id === me.id) ? ' (tu campeón)' : '')); tags.push('Counter de tu campeón'); }
    for (const m of reference) { const v = matchup(c, m); s += v * (sameLane ? 0.6 : 0.3); }
    if (lostVs[c.key]) { s += Math.min(4, lostVs[c.key] * 1.2); why.push('Perdiste ' + lostVs[c.key] + (lostVs[c.key] === 1 ? ' partida reciente' : ' partidas recientes') + ' contra él'); tags.push('Te ha ganado'); }
    if (popular[c.id]) { s += 2.5; why.push(popular[c.id]); tags.push('Ban popular'); }
    else if (roles.includes('JUNGLE') && K.POPULAR.JUNGLE[c.id] && role !== 'JUNGLE') { s += 1; why.push(K.POPULAR.JUNGLE[c.id]); tags.push('Jungla peligrosa'); }
    const tb = tierBonus(meta, c.id); if (tb > 0) { s += tb; why.push('Tier ' + meta.tiers[c.id] + ' en tu tabla de meta'); tags.push('Meta'); }
    if (C.has('early', c) && sameLane) { s += 0.5; if (why.length < 2) why.push('Presiona fuerte desde el inicio en tu línea'); }
    if (!why.length) continue;
    if (sameLane) s += 1;
    banList.push({ id: c.id, name: c.name, image: c.image.full, score: Math.round(s * 10) / 10, why: [...new Set(why)].slice(0, 3), headline: why[0], tags: [...new Set(tags)].slice(0, 2), lane: sameLane ? C.ROLE_NAMES[role] : 'Jungla' });
  }
  banList.sort((a, b) => b.score - a.score);
  banList.forEach(b => { b.priority = b.score >= 6.5 ? 'alta' : b.score >= 3.5 ? 'media' : 'opcional'; });

  // Resumen de composición
  const comp = [];
  if (A.length) comp.push(`Tu equipo: ${adAllies} AD / ${apAllies} AP, ${frontAllies} tanque(s), ${engageAllies} iniciador(es)`);
  if (E.length) comp.push(`Rival: ${E.filter(c => C.damageType(c) === 'AD').length} AD / ${E.filter(c => C.damageType(c) === 'AP').length} AP, ${frontEnemies} tanque(s), ${healEnemies.length} con curación`);

  // Sinergia ADC + support para mostrar aparte
  let bot = null;
  if (isBot) {
    const takenAll = new Set([...taken, ...(me ? [me.id] : [])]);
    bot = { role, partnerRole, partner: partner ? { id: partner.id, name: partner.name } : null };
    const fill = (list, wantRole, ofName) => {
      const SAFE = wantRole === 'UTILITY' ? ['Thresh', 'Lulu', 'Nautilus', 'Braum', 'Karma'] : ['Jinx', 'Kaisa', 'Ezreal', 'Caitlyn', 'MissFortune'];
      for (const id of SAFE) { if (list.length >= 3) break; if (takenAll.has(id) || !dd.champions[id] || list.find(y => y.id === id)) continue; list.push({ id, name: dd.champions[id].name, score: 0.5, reason: 'Opción segura: combina bien con ' + ofName }); }
      return list;
    };
    if (partner) bot.best = fill(SY.bestFor(dd, partner.id, partnerRole, takenAll).slice(0, 3), role, partner.name);
    else if (me) {
      // Ya tienes campeón (elegido o en hover) y tu pareja no: las 3 mejores opciones para que se las digas
      bot.me = { id: me.id, name: me.name };
      bot.forPartner = SY.bestFor(dd, me.id, role, takenAll).slice(0, 3);
      fill(bot.forPartner, partnerRole, me.name);
    }
    if (!partner) bot.duos = SY.topDuos(dd, takenAll, 3);
    if (me && partner) { const r = role === 'BOTTOM' ? SY.pair(me.id, partner.id) : SY.pair(partner.id, me.id); bot.current = { me: me.name, score: r.score, reason: r.reason }; }
  }
  return { poolPicks, bot, picks: picks.slice(0, 10), bans: banList.slice(0, 6), comp, needs, lane: lane ? { id: lane.id, name: lane.name } : null, protect: reference.map(c => ({ id: c.id, name: c.name })) };
}

// Para cada campeón de TU pool (lo que juegas, tu maestría o tus favoritos) calcula:
//  - vs línea: ventaja contra tu rival directo (counters conocidos + clase + rango)
//  - vs equipo: qué tan bien le va contra los 5 rivales (clases, tanques, fragilidad)
//  - ambas: las dos cosas juntas + qué tan bien lo juegas
function poolBest(all, { role, lane, E, taken, pool, favSet }) {
  const mine = all.filter(c => !taken.has(c.id) && C.rolesOf(c).includes(role) && ((pool[c.key] && (pool[c.key].games >= 1 || pool[c.key].mastery >= 20000)) || favSet.has(c.id)));
  if (!mine.length || (!lane && !E.length)) return null;
  const frontE = E.filter(e => C.isFrontline(e)).length;
  const rows = mine.map(c => {
    const p = pool[c.key] || {};
    const comfort = (p.games ? Math.min(2, p.games * 0.25) + (p.games >= 3 ? (p.wins / p.games - 0.5) * 3 : 0) : 0) + Math.min(1, (p.mastery || 0) / 60000) + (favSet.has(c.id) ? 0.5 : 0);
    // vs línea
    let ls = null; let lr = '';
    if (lane) {
      ls = matchup(c, lane) * 1.2;
      if (K.beats(c.id, lane.id)) { ls += 3; lr = 'Suele ganarle a ' + lane.name + ' en línea'; }
      if (K.beats(lane.id, c.id)) { ls -= 3; lr = lr || lane.name + ' le suele ganar'; }
      if (C.isRanged(c) && !C.isRanged(lane) && role !== 'UTILITY') { ls += 0.8; lr = lr || 'Su rango castiga a ' + lane.name + ' (cuerpo a cuerpo)'; }
      if (!lr) lr = matchup(c, lane) > 0 ? `Ventaja de clase: ${CLASS_ES[cls(c)]} contra ${CLASS_ES[cls(lane)]}` : matchup(c, lane) < 0 ? 'Línea difícil por clase' : 'Línea pareja';
    }
    // vs equipo
    let ts = null; let tr = '';
    if (E.length) {
      ts = 0; const good = []; const bad = [];
      for (const e of E) { let v = matchup(c, e); if (K.beats(c.id, e.id)) v += 1.5; if (K.beats(e.id, c.id)) v -= 1.5; ts += v; if (v >= 1) good.push(e.name); else if (v <= -1) bad.push(e.name); }
      ts = ts / Math.max(1, E.length) * 3;
      if (frontE >= 2 && (cls(c) === 'Marksman' || C.has('scaling', c))) { ts += 1; good.unshift(frontE + ' tanques'); }
      if (E.length >= 3 && frontE <= 1 && ['Assassin', 'Mage'].includes(cls(c))) { ts += 1; good.unshift('un equipo frágil'); }
      tr = good.length ? 'Bueno contra ' + [...new Set(good)].slice(0, 3).join(', ') : bad.length ? 'Sin ventajas claras; cuidado con ' + bad.slice(0, 2).join(' y ') : 'Neutral contra su composición';
    }
    const both = (ls == null ? 0 : ls) + (ts == null ? 0 : ts) + comfort * 1.2;
    const games = p.games || 0; const wr = games ? Math.round(p.wins / games * 100) : null;
    return { id: c.id, key: c.key, name: c.name, image: c.image.full, ls, lr, ts, tr, both, comfort, good: games >= 3 && wr >= 50, mine: games ? `${games} partida${games === 1 ? '' : 's'}, ${wr}% ganadas` : p.mastery ? Math.round(p.mastery / 1000) + 'k de maestría' : 'Favorito' };
  });
  const best = (k) => rows.filter(r => r[k] != null).sort((a, b) => (b[k] + (k === 'both' ? 0 : b.comfort * 0.1)) - (a[k] + (k === 'both' ? 0 : a.comfort * 0.1)))[0] || null;
  const pick = (r, why) => r && { id: r.id, key: r.key, name: r.name, image: r.image, why, mine: r.mine };
  const L = best('ls'); const T = best('ts'); const B = best('both');
  return {
    size: mine.length, lane: lane ? { id: lane.id, name: lane.name } : null,
    vsLane: L ? pick(L, L.lr) : null,
    vsTeam: T ? pick(T, T.tr) : null,
    both: B ? pick(B, [B.ls != null && B.ls > 0.5 ? 'gana la línea' : null, B.ts != null && B.ts > 0.5 ? 'bueno contra su equipo' : null, B.good ? 'lo juegas bien (' + B.mine + ')' : B.mine === 'Favorito' ? 'es de tus favoritos' : 'tu récord: ' + B.mine].filter(Boolean).join(', ').replace(/^./, m => m.toUpperCase())) : null
  };
}

module.exports = { suggest };
