// Normaliza partidas (del cliente local o de la API de Riot) y genera retroalimentación.
const ROLE_FROM_LCU = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MIDDLE', MID: 'MIDDLE', BOTTOM: 'BOTTOM', UTILITY: 'UTILITY', SUPPORT: 'UTILITY', DUO_SUPPORT: 'UTILITY', DUO_CARRY: 'BOTTOM', ADC: 'BOTTOM' };
const ROLE_NAMES = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support', '': '—' };
const QUEUES = { 420: 'SoloQ', 440: 'Flex', 400: 'Normal (reclutamiento)', 430: 'Normal', 490: 'Normal (rápida)', 450: 'ARAM', 1700: 'Arena', 1900: 'URF', 0: 'Personalizada', 480: 'Partida rápida', 2400: 'ARAM: Caos' };

// Metas orientativas por rol (nivel Platino/Esmeralda aprox.)
const BENCH = {
  TOP:     { cs: 7.0, vis: 0.7, kp: 0.45, deaths: 5 },
  JUNGLE:  { cs: 5.5, vis: 1.0, kp: 0.60, deaths: 5 },
  MIDDLE:  { cs: 7.5, vis: 0.7, kp: 0.55, deaths: 5 },
  BOTTOM:  { cs: 8.0, vis: 0.6, kp: 0.55, deaths: 5 },
  UTILITY: { cs: 1.2, vis: 2.0, kp: 0.60, deaths: 6 },
  '':      { cs: 6.5, vis: 0.8, kp: 0.50, deaths: 5 }
};

function fromRiot(m, puuid) {
  const info = m.info; if (!info) return null;
  const me = info.participants.find(p => p.puuid === puuid); if (!me) return null;
  const teamKills = info.participants.filter(p => p.teamId === me.teamId).reduce((a, p) => a + p.kills, 0);
  const dur = info.gameDuration > 100000 ? info.gameDuration / 1000 : info.gameDuration;
  return {
    id: m.metadata.matchId, source: 'riot', queueId: info.queueId, queue: QUEUES[info.queueId] || ('Cola ' + info.queueId),
    creation: info.gameCreation, duration: dur, win: me.win, remake: !!me.gameEndedInEarlySurrender,
    championId: String(me.championId), championName: me.championName, role: me.teamPosition || '',
    kills: me.kills, deaths: me.deaths, assists: me.assists, cs: me.totalMinionsKilled + me.neutralMinionsKilled,
    vision: me.visionScore, damage: me.totalDamageDealtToChampions, gold: me.goldEarned, teamKills,
    kp: me.challenges && me.challenges.killParticipation != null ? me.challenges.killParticipation : (teamKills ? (me.kills + me.assists) / teamKills : 0),
    teamDamageShare: me.challenges && me.challenges.teamDamagePercentage,
    items: [me.item0, me.item1, me.item2, me.item3, me.item4, me.item5, me.item6].filter(Boolean),
    enemies: info.participants.filter(p => p.teamId !== me.teamId).map(p => String(p.championId)),
    laneOpponent: (info.participants.find(p => p.teamId !== me.teamId && p.teamPosition && p.teamPosition === me.teamPosition) || {}).championId
  };
}

// El historial del cliente trae carriles aproximados; se corrigen con hechizos y súbditos
function lcuRole(me, g) {
  const t = me.timeline || {};
  const s = me.stats || {};
  const min = Math.max(1, (g.gameDuration || 1) / 60);
  const smite = me.spell1Id === 11 || me.spell2Id === 11;
  if (smite || (s.neutralMinionsKilled || 0) / min > 2.5) return 'JUNGLE';
  const csMin = ((s.totalMinionsKilled || 0)) / min;
  let lane = ROLE_FROM_LCU[t.lane] || '';
  if (lane === 'BOTTOM' || t.role === 'DUO_SUPPORT' || t.role === 'SUPPORT' || t.role === 'DUO') lane = csMin < 3.5 ? 'UTILITY' : (lane || 'BOTTOM');
  if (lane === 'JUNGLE') lane = csMin < 3.5 ? 'UTILITY' : '';
  if (!lane && csMin < 3) lane = 'UTILITY';
  return lane;
}

// Reparte los 5 roles de un equipo sin repetir: prueba cada combinación y se queda con la que mejor encaja
// (castigo, súbditos, carril que reporta el cliente y roles habituales del campeón).
let champLookup = () => null;
function setChampLookup(fn) { champLookup = fn; }
const ALL_ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
function teamRoles(g, teamId) {
  const C = require('./champions');
  const team = (g.participants || []).filter(p => p.teamId === teamId && p.stats);
  if (team.length !== 5) return null;
  const min = Math.max(1, (g.gameDuration || 1) / 60);
  const info = team.map(p => { const s = p.stats; const c = champLookup(p.championId); return { pid: p.participantId, smite: p.spell1Id === 11 || p.spell2Id === 11, jg: (s.neutralMinionsKilled || 0) / min, cs: (s.totalMinionsKilled || 0) / min, vis: (s.visionScore || 0) / min, lane: ROLE_FROM_LCU[(p.timeline || {}).lane] || '', tr: (p.timeline || {}).role || '', roles: c ? C.rolesOf(c) : [] }; });
  const lowest = info.filter(x => !x.smite).sort((a, b) => a.cs - b.cs)[0];
  const fit = (x, r) => {
    let v = 0;
    if (r === 'JUNGLE') v += x.smite ? 12 : x.jg > 2.5 ? 5 : -8; else if (x.smite) v -= 10;
    const i = x.roles.indexOf(r); v += i < 0 ? -1.5 : 3 - Math.min(i, 2) * 0.5;
    if (r === 'UTILITY') { v += x === lowest ? 4 : 0; v += x.cs < 2.5 ? 3 : x.cs > 4.5 ? -6 : 0; v += Math.min(1.5, x.vis * 0.6); if (x.tr === 'DUO_SUPPORT') v += 1; }
    else if (r !== 'JUNGLE' && x.cs < 2.5) v -= 2;
    if (x.lane === r) v += 2.5; else if (x.lane === 'BOTTOM' && r === 'UTILITY') v += 1.5;
    return v;
  };
  let best = null; let bs = -1e9;
  const go = (i, used, acc, sc) => { if (i === 5) { if (sc > bs) { bs = sc; best = acc.slice(); } return; } for (const r of ALL_ROLES) if (!used.has(r)) { used.add(r); acc.push(r); go(i + 1, used, acc, sc + fit(info[i], r)); acc.pop(); used.delete(r); } };
  go(0, new Set(), [], 0);
  return Object.fromEntries(info.map((x, i) => [x.pid, best[i]]));
}
// Rol de cada participante de una partida completa (o null si la partida viene resumida)
function gameRoles(g) {
  const out = {}; for (const t of [...new Set((g.participants || []).map(p => p.teamId))]) Object.assign(out, teamRoles(g, t) || {});
  return Object.keys(out).length ? out : null;
}
// Colas que sí cuentan para tus estadísticas: partidas contra personas en la Grieta del Invocador.
// Fuera: práctica (3140), personalizadas (0), bots, ARAM, Arena y modos temporales.
const RIFT_QUEUES = new Set([400, 420, 430, 440, 480, 490, 700]);
function counts(g) { return !!g && !g.remake && (g.source === 'manual' || RIFT_QUEUES.has(Number(g.queueId))); }

// Partida del cliente local (formato del historial del cliente).
// hint (opcional): lo que la app vio EN la partida { role, opp } — es más confiable que adivinarlo después.
function fromLcu(g, puuid, hint = null) {
  if (!g || !g.participants) return null;
  const idt = (g.participantIdentities || []).find(i => i.player && i.player.puuid === puuid);
  const me = idt ? g.participants.find(p => p.participantId === idt.participantId) : g.participants[0];
  if (!me || !me.stats) return null;
  const s = me.stats;
  const mates = g.participants.filter(p => p.teamId === me.teamId);
  const teamKills = mates.length > 1 ? mates.reduce((a, p) => a + (p.stats ? p.stats.kills : 0), 0) : null;
  const roles = gameRoles(g);
  const lane = (hint && hint.role) || (roles && roles[me.participantId]) || lcuRole(me, g);
  const enemies = g.participants.filter(p => p.teamId !== me.teamId).map(p => String(p.championId));
  // Rival de línea: el enemigo con tu mismo rol (calculado igual que el tuyo); si hay empate, el de tu misma línea
  let opp = null;
  const foes = g.participants.filter(p => p.teamId !== me.teamId && p.stats);
  if (hint && hint.opp) opp = foes.find(p => String(p.championId) === String(hint.opp)) || null;
  if (!opp && roles && lane) opp = foes.find(p => roles[p.participantId] === lane) || null;
  // Con quién jugaste (para el análisis de duplas)
  const who = new Map((g.participantIdentities || []).map(i => [i.participantId, i.player || {}]));
  const allies = mates.filter(p => p !== me).map(p => { const w = who.get(p.participantId) || {}; return { id: w.puuid || '', name: w.gameName || w.summonerName || '', champ: String(p.championId), role: (roles && roles[p.participantId]) || '' }; });
  return {
    id: String(g.gameId), source: 'cliente', queueId: g.queueId, queue: QUEUES[g.queueId] || ('Cola ' + g.queueId),
    creation: g.gameCreation, duration: g.gameDuration, win: !!s.win, remake: g.gameDuration < 300,
    championId: String(me.championId), role: lane,
    kills: s.kills, deaths: s.deaths, assists: s.assists, cs: (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0),
    vision: s.visionScore || 0, damage: s.totalDamageDealtToChampions || 0, gold: s.goldEarned || 0, teamKills,
    kp: teamKills ? (s.kills + s.assists) / teamKills : null,
    items: [s.item0, s.item1, s.item2, s.item3, s.item4, s.item5, s.item6].filter(Boolean),
    enemies, allies, laneOpponent: opp ? String(opp.championId) : null
  };
}

function fromManual(m) {
  const dur = (Number(m.minutes) || 0) * 60;
  return {
    id: m.id, source: 'manual', queueId: -1, queue: m.queue || 'Manual', creation: m.date || Date.now(), duration: dur, win: !!m.win, remake: false,
    championId: m.championKey || '', championName: m.championName || '', role: m.role || '',
    kills: +m.kills || 0, deaths: +m.deaths || 0, assists: +m.assists || 0, cs: +m.cs || 0, vision: +m.vision || 0,
    damage: +m.damage || 0, gold: 0, teamKills: +m.teamKills || null,
    kp: m.teamKills ? ((+m.kills || 0) + (+m.assists || 0)) / (+m.teamKills) : null, items: [], enemies: [], notes: m.notes || ''
  };
}

function metrics(g) {
  const min = Math.max(1, g.duration / 60);
  return {
    kda: (g.kills + g.assists) / Math.max(1, g.deaths), csMin: g.cs / min, visMin: g.vision / min,
    dmgMin: g.damage / min, min
  };
}

function feedback(g) {
  const m = metrics(g);
  const b = BENCH[g.role] || BENCH[''];
  const good = []; const bad = []; const tips = [];
  if (g.remake) return { ...m, grade: '—', good: [], bad: [], tips: ['Partida muy corta (remake): no se evalúa.'] };
  if (m.kda >= 3.5) good.push('KDA alto (' + m.kda.toFixed(2) + ')'); else if (m.kda < 1.8) bad.push('KDA bajo (' + m.kda.toFixed(2) + ')');
  if (g.role !== 'UTILITY') {
    if (m.csMin >= b.cs) good.push('Buen farmeo: ' + m.csMin.toFixed(1) + ' CS/min');
    else if (m.csMin < b.cs - 1.5) { bad.push('Farmeo bajo: ' + m.csMin.toFixed(1) + ' CS/min (meta ' + b.cs + ')'); tips.push(g.role === 'JUNGLE' ? 'Haz rutas completas de campamentos entre ganks; no dejes la jungla parada.' : 'Practica el último golpe y no abandones la oleada para pelear sin motivo; regresa a farmear después de cada pelea.'); }
  }
  if (m.visMin >= b.vis) good.push('Visión sólida: ' + m.visMin.toFixed(2) + '/min');
  else if (m.visMin < b.vis * 0.7) { bad.push('Poca visión: ' + m.visMin.toFixed(2) + '/min (meta ' + b.vis + ')'); tips.push(g.role === 'UTILITY' ? 'Compra Guardia de control en cada regreso y usa la mejora de tu objeto de support para poner más guardias.' : 'Usa tu baratija cada vez que esté lista y compra una Guardia de control por regreso.'); }
  if (g.deaths > b.deaths + 2) { bad.push(g.deaths + ' muertes'); tips.push('Antes de avanzar revisa el minimapa: si no ves a 2+ rivales, juega más atrás.'); }
  else if (g.deaths <= 2 && m.min > 20) good.push('Pocas muertes (' + g.deaths + ')');
  if (g.kp != null) {
    if (g.kp >= b.kp) good.push('Participación ' + Math.round(g.kp * 100) + '%');
    else if (g.kp < b.kp - 0.15) { bad.push('Participación baja: ' + Math.round(g.kp * 100) + '%'); tips.push(g.role === 'TOP' ? 'Usa Teleport para unirte a peleas de objetivos.' : 'Acércate a los objetivos (dragón/barón) antes de que aparezcan para llegar a las peleas.'); }
  }
  if (g.teamDamageShare != null) {
    if (g.teamDamageShare >= 0.28) good.push('Mucho daño: ' + Math.round(g.teamDamageShare * 100) + '% del equipo');
    else if (g.teamDamageShare < 0.15 && !['UTILITY', 'JUNGLE'].includes(g.role)) bad.push('Poco daño: ' + Math.round(g.teamDamageShare * 100) + '% del equipo');
  }
  if (!g.win && m.min < 22) tips.push('Derrota rápida: revisa en la repetición los primeros 10 minutos (posición de guardias y ganks recibidos).');
  if (!tips.length) tips.push(g.win ? 'Buena partida. Repite lo que te funcionó: revisa en qué momento ganaste la ventaja.' : 'Revisa la pelea decisiva en la repetición: ¿quién inició y dónde estabas tú?');
  const score = good.length - bad.length + (g.win ? 0.5 : 0);
  const grade = score >= 3 ? 'S' : score >= 2 ? 'A' : score >= 0.5 ? 'B' : score >= -1 ? 'C' : 'D';
  return { ...m, grade, good, bad, tips };
}

// Resumen de varias partidas (para "Mi perfil" y "Jugadores")
function aggregate(games) {
  const list = games.filter(g => g && !g.remake);
  if (!list.length) return null;
  const n = list.length;
  const sum = (f) => list.reduce((a, g) => a + f(g), 0);
  const wins = list.filter(g => g.win).length;
  const ms = list.map(metrics);
  const roleCount = {}; list.forEach(g => { if (g.role) roleCount[g.role] = (roleCount[g.role] || 0) + 1; });
  const mainRole = Object.entries(roleCount).sort((a, b) => b[1] - a[1])[0];
  const role = mainRole ? mainRole[0] : '';
  const b = BENCH[role] || BENCH[''];
  const champs = {};
  list.forEach(g => { const k = g.championId || g.championName; if (!champs[k]) champs[k] = { key: k, games: 0, wins: 0, k: 0, d: 0, a: 0 }; const c = champs[k]; c.games++; if (g.win) c.wins++; c.k += g.kills; c.d += g.deaths; c.a += g.assists; });
  const kps = list.filter(g => g.kp != null);
  const avg = {
    kda: (sum(g => g.kills) + sum(g => g.assists)) / Math.max(1, sum(g => g.deaths)),
    k: sum(g => g.kills) / n, d: sum(g => g.deaths) / n, a: sum(g => g.assists) / n,
    csMin: ms.reduce((a, m) => a + m.csMin, 0) / n, visMin: ms.reduce((a, m) => a + m.visMin, 0) / n,
    dmgMin: ms.reduce((a, m) => a + m.dmgMin, 0) / n,
    kp: kps.length ? kps.reduce((a, g) => a + g.kp, 0) / kps.length : null,
    duration: sum(g => g.duration) / n / 60
  };
  // racha
  const sorted = [...list].sort((x, y) => y.creation - x.creation);
  let streak = 0; const first = sorted[0].win;
  for (const g of sorted) { if (g.win === first) streak++; else break; }
  const strengths = []; const weaknesses = [];
  if (avg.kda >= 3) strengths.push('KDA alto (' + avg.kda.toFixed(2) + ')'); else if (avg.kda < 2) weaknesses.push('KDA bajo (' + avg.kda.toFixed(2) + ')');
  if (role !== 'UTILITY') { if (avg.csMin >= b.cs) strengths.push('Farmeo sólido (' + avg.csMin.toFixed(1) + ' CS/min)'); else if (avg.csMin < b.cs - 1.2) weaknesses.push('Farmeo flojo (' + avg.csMin.toFixed(1) + ' CS/min)'); }
  if (avg.visMin >= b.vis) strengths.push('Buena visión (' + avg.visMin.toFixed(2) + '/min)'); else if (avg.visMin < b.vis * 0.7) weaknesses.push('Poca visión (' + avg.visMin.toFixed(2) + '/min)');
  if (avg.d >= b.deaths + 1.5) weaknesses.push('Muere mucho (' + avg.d.toFixed(1) + ' por partida)'); else if (avg.d <= 3.5) strengths.push('Juega seguro (' + avg.d.toFixed(1) + ' muertes)');
  if (avg.kp != null) { if (avg.kp >= b.kp + 0.05) strengths.push('Mucha participación (' + Math.round(avg.kp * 100) + '%)'); else if (avg.kp < b.kp - 0.12) weaknesses.push('Poca participación (' + Math.round(avg.kp * 100) + '%)'); }
  const wr = wins / n;
  if (wr >= 0.6) strengths.push('En buena racha de resultados (' + Math.round(wr * 100) + '% victorias)'); else if (wr <= 0.35) weaknesses.push('Mala racha (' + Math.round(wr * 100) + '% victorias)');
  const topChamps = Object.values(champs).sort((a, b) => b.games - a.games).slice(0, 5);
  if (n >= 5 && topChamps[0] && topChamps[0].games >= n * 0.6) strengths.push('One-trick / muy cómodo con su campeón principal');
  const { plan, exploit } = improvementPlan({ avg, role, b, wr, topChamps, n, streak: { count: streak, win: first } });
  return { games: n, wins, losses: n - wins, winrate: wr, avg, role, roleName: ROLE_NAMES[role] || '—', streak: { count: streak, win: first }, topChamps, strengths, weaknesses, plan, exploit };
}

// Plan de mejora concreto (para el jugador) y cómo aprovechar sus puntos débiles (si es rival)
function improvementPlan({ avg, role, b, wr, topChamps, n, streak }) {
  const plan = []; const exploit = [];
  const add = (area, title, steps, vs) => { plan.push({ area, title, steps }); if (vs) exploit.push(vs); };
  if (role !== 'UTILITY' && avg.csMin < b.cs - 0.8) add('Farmeo', `Subir de ${avg.csMin.toFixed(1)} a ${b.cs} CS/min`, role === 'JUNGLE'
    ? ['Haz rutas completas: no dejes campamentos vivos al ir a ganquear.', 'Entre ganks, vuelve a limpiar el lado de la jungla más cercano.', 'Revisa en la repetición cuántos minutos pasaste sin hacer nada.']
    : ['Practica 10 minutos en Herramienta de práctica solo último golpe, sin habilidades.', 'Después de cada pelea o regreso, vuelve a la oleada más cercana antes que a otra pelea.', 'A partir del minuto 14, recoge las oleadas laterales que nadie toma.'],
    `Farmea poco (${avg.csMin.toFixed(1)} CS/min): si presionas su línea temprano, se quedará atrás en oro.`);
  if (avg.visMin < b.vis * 0.75) add('Visión', `Subir la visión a ${b.vis}/min`, [
    role === 'UTILITY' ? 'Compra 2 Guardias de control por regreso y mejora tu objeto de support cuanto antes.' : 'Usa la baratija cada vez que esté disponible (no la guardes).',
    'Compra una Guardia de control en cada regreso y colócala en río o tribush.', 'Antes de cada objetivo (dragón, barón), pon visión 60 segundos antes.'],
    `Pone poca visión: los ganks y emboscadas por los lados le funcionarán mal… a él.`);
  if (avg.d >= b.deaths + 1) add('Muertes', `Bajar de ${avg.d.toFixed(1)} a ${b.deaths} muertes por partida`, [
    'Antes de avanzar más allá del río, cuenta a los rivales visibles en el minimapa.', 'Si no ves al jungla rival, juega como si estuviera en el arbusto más cercano.', 'Regresa a base con la oleada empujada, no a media pelea con poca vida.'],
    `Muere mucho (${avg.d.toFixed(1)} por partida): juega agresivo contra él y busca emboscadas cuando avance solo.`);
  if (avg.kp != null && avg.kp < b.kp - 0.1) add('Participación', `Subir la participación a ${Math.round(b.kp * 100)}%`, [
    role === 'TOP' ? 'Guarda Teleport para peleas de dragón o barón en vez de solo volver a línea.' : 'Cuando tu oleada esté empujada, muévete hacia el objetivo más cercano.',
    'Mira el temporizador de dragón y llega 30 segundos antes.', 'Si tu equipo pelea a 2 líneas de ti, no vayas tarde: empuja y presiona el otro lado.'],
    `Participa poco en peleas (${Math.round(avg.kp * 100)}%): peleen por objetivos cuando él esté lejos dividiendo.`);
  if (avg.kda < 2) add('KDA', 'Peleas más inteligentes', ['Pelea solo cuando tu definitiva o tu hechizo clave estén listos.', 'En peleas grandes, ataca al objetivo más cercano y seguro, no al que está detrás de todos.', 'Si vas perdiendo, no fuerces peleas: farmea y espera errores del rival.'],
    'Tiene KDA bajo: suele pelear en malos momentos; provócalo para que entre sin su equipo.');
  if (topChamps[0] && n >= 5 && topChamps[0].games / n < 0.3) add('Campeones', 'Reducir el grupo de campeones', ['Elige 2-3 campeones por rol y juega solo esos durante 20 partidas.', 'Aprende los combos y matchups de esos campeones en la pestaña Guías.'],
    'No tiene un campeón principal claro: banear le afecta poco, enfócate en su rol.');
  if (streak.count >= 3 && !streak.win) add('Mentalidad', 'Cortar la racha negativa', ['Después de 2 derrotas seguidas, descansa 15 minutos.', 'Silencia el chat de todos si te distrae.', 'Revisa una sola repetición de la última derrota antes de jugar otra.'],
    `Viene de ${streak.count} derrotas seguidas: puede estar tenso, presiónalo temprano.`);
  if (topChamps[0] && topChamps[0].games >= Math.max(3, n * 0.5)) exploit.push('Juega mucho {champ:' + topChamps[0].key + '}: considera banearlo.');
  if (!plan.length) plan.push({ area: 'Constancia', title: 'Mantener el buen nivel', steps: ['Tus números están dentro de lo esperado para tu rol.', 'Para subir más, trabaja el control de oleadas y el timing de objetivos (pestaña Guías).'] });
  return { plan, exploit };
}

// Pool del jugador para el draft: partidas y victorias por campeón + rivales que más le ganan
function poolFrom(games) {
  const pool = {}; const lostVs = {};
  for (const g of games) {
    if (!g || g.remake) continue;
    const k = g.championId; if (!k) continue;
    pool[k] = pool[k] || { games: 0, wins: 0 }; pool[k].games++; if (g.win) pool[k].wins++;
    if (!g.win && g.laneOpponent) lostVs[g.laneOpponent] = (lostVs[g.laneOpponent] || 0) + 1;
  }
  pool.__lostVs = lostVs;
  return pool;
}

// Intenta leer partidas pegadas como texto (ej. "Ahri 7/2/9 210 CS 31 min Victoria")
function parsePasted(text) {
  const out = [];
  for (const line of text.split(/\n+/)) {
    const kda = /(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/.exec(line);
    if (!kda) continue;
    const cs = /(\d{1,4})\s*(cs|súbditos|minions)/i.exec(line);
    const min = /(\d{1,2})\s*(:\d{2})?\s*(min|m\b)/i.exec(line) || /(\d{1,2}):(\d{2})/.exec(line);
    const win = /(victoria|win|ganada|victory)/i.test(line) ? true : /(derrota|loss|lose|perdida|defeat)/i.test(line) ? false : null;
    const vis = /(\d{1,3})\s*(visi[oó]n|vision)/i.exec(line);
    const champ = line.slice(0, kda.index).replace(/[^\p{L}\s'.]/gu, ' ').trim().split(/\s+/).slice(-2).join(' ');
    out.push({ championName: champ, kills: +kda[1], deaths: +kda[2], assists: +kda[3], cs: cs ? +cs[1] : 0, minutes: min ? +min[1] : 0, win: win === null ? false : win, vision: vis ? +vis[1] : 0, raw: line.trim() });
  }
  return out;
}

module.exports = { ALL_ROLES, setChampLookup, gameRoles, counts, RIFT_QUEUES, fromRiot, fromLcu, fromManual, feedback, aggregate, poolFrom, parsePasted, metrics, lcuRole, QUEUES, ROLE_NAMES, BENCH };
