// Orden de habilidades "según la partida" y guía de combos.
// Base: tabla de combos.js. Ajustes: rival de línea, si vas perdiendo o ganando, y nivel actual (en vivo).
const C = require('./champions');
const { RAW, parse } = require('./combos');

const KEYS = ['Q', 'W', 'E'];
const LETTER = { 0: 'Q', 1: 'W', 2: 'E', 3: 'R' };

function strip(s) { return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }

// Detecta rasgos de una habilidad a partir de su descripción oficial (para campeones sin guía escrita)
function traits(sp) {
  const d = strip(sp.description).toLowerCase();
  return {
    cc: /(aturd|inmoviliz|enraiz|atrae|lanza por los aires|derriba|suprim|silenci|encant|asust|provoca|ata a)/.test(d),
    slow: /ralentiz/.test(d),
    dash: /(salta|embiste|se desplaza|se impulsa|carga hacia|teletransport|se lanza|avanza rápidamente)/.test(d),
    shield: /(escudo|reduce el daño|invulnerable|inmune|se cura|recupera vida)/.test(d),
    dmg: /(inflige|daño)/.test(d),
    cd: Array.isArray(sp.cooldown) ? sp.cooldown[0] : 10
  };
}

function generated(detail) {
  const sp = detail.spells.slice(0, 4).map((s, i) => ({ k: LETTER[i], t: traits(s), name: s.name }));
  const basics = sp.slice(0, 3);
  const dmgOrder = [...basics].sort((a, b) => (b.t.dmg - a.t.dmg) || (a.t.cd - b.t.cd));
  const max = dmgOrder.map(x => x.k).join('>');
  const cc = basics.find(x => x.t.cc) || basics.find(x => x.t.slow);
  const dash = basics.find(x => x.t.dash);
  const safe = (basics.find(x => x.t.shield) || dash || basics[1]).k;
  const main = dmgOrder[0];
  const easy = `${main.k} → AA`;
  const medium = cc && cc !== main ? `${cc.k} → ${main.k} → AA` : `${main.k} → ${dmgOrder[1].k} → AA`;
  const used = new Set(); const parts = [];
  if (dash && dash !== cc) { parts.push(dash.k + ' para entrar'); used.add(dash.k); }
  if (cc) { parts.push(cc.k); used.add(cc.k); }
  parts.push('R');
  for (const x of dmgOrder) if (!used.has(x.k)) { parts.push(x.k); used.add(x.k); }
  const hard = parts.join(' → ');
  return { max, start: dmgOrder.map(x => x.k).join(''), safe, combos: { facil: easy, medio: medium, dificil: hard }, generated: true };
}

function guideFor(champ, detail) {
  const g = parse(RAW[champ.id]) || (detail ? generated(detail) : null);
  if (!g) return null;
  const spells = detail ? detail.spells.slice(0, 4).map((s, i) => ({ key: LETTER[i], name: s.name, image: s.image.full, cooldown: s.cooldownBurn, desc: strip(s.description).slice(0, 220) })) : [];
  const passive = detail && detail.passive ? { name: detail.passive.name, image: detail.passive.image.full, desc: strip(detail.passive.description).slice(0, 220) } : null;
  return { ...g, spells, passive };
}

// Plan de subida de habilidades para TU partida
function plan(champ, g, { role, enemies = [], laneOpponent = null, behind = false, ahead = false } = {}) {
  const order = g.max.split('>').filter(k => KEYS.includes(k));
  for (const k of KEYS) if (!order.includes(k)) order.push(k);
  const notes = [];
  let first = order[0];
  let second = order[1];
  const safe = KEYS.includes(g.safe) ? g.safe : null;
  const opp = laneOpponent;
  // Ajustes por la partida
  if (opp) {
    const meleeVsRanged = !C.isRanged(champ) && C.isRanged(opp);
    const dangerous = (opp.tags || []).includes('Assassin') || C.has('early', opp);
    if ((meleeVsRanged || dangerous) && safe && safe !== first) {
      second = safe;
      notes.push(`Contra ${opp.name} ${meleeVsRanged ? '(te va a castigar a distancia)' : '(es fuerte temprano)'}: pon 2 puntos en ${safe} antes de los niveles 7-8 para aguantar la línea.`);
    } else if (opp && (C.isFrontline(opp)) && !(champ.tags || []).includes('Tank')) {
      notes.push(`${opp.name} es resistente: el orden de daño normal funciona; cambia ${order[0]} solo si no le haces daño.`);
    }
  }
  if (behind && safe && safe !== first) { second = safe; notes.push(`Vas perdiendo: prioriza ${safe} (supervivencia) hasta recuperar la línea.`); }
  if (ahead) notes.push(`Vas ganando: sigue maximizando ${first} para cerrar la partida más rápido.`);
  if (role === 'JUNGLE') notes.push(`En jungla, empieza con ${g.start[0] || first} para limpiar más rápido el primer campamento.`);
  if (role === 'UTILITY' && safe) notes.push(`Como support, si tu tirador recibe mucho daño, sube ${safe} antes.`);
  const final = [first, second, KEYS.find(k => k !== first && k !== second)];
  // Secuencia 1-18 (R en 6, 11, 16)
  const seq = []; const lv = { Q: 0, W: 0, E: 0, R: 0 };
  const start = (g.start || '').split('').filter(k => KEYS.includes(k));
  for (let level = 1; level <= 18; level++) {
    let pick = null;
    if ([6, 11, 16].includes(level)) pick = 'R';
    else if (level <= 3 && start[level - 1] && lv[start[level - 1]] === 0) pick = start[level - 1];
    else {
      for (const k of final) if (lv[k] < 5 && lv[k] < Math.ceil(level / 2)) { pick = k; break; }
      if (!pick) pick = final.find(k => lv[k] < 5) || 'Q';
    }
    lv[pick]++; seq.push(pick);
  }
  return { max: final, sequence: seq, notes };
}

// En partida: siguiente habilidad a subir según el nivel y lo que ya tienes
function nextSkill(p, levels, level, startStr = '') {
  if (!p) return null;
  const have = { Q: levels.Q || 0, W: levels.W || 0, E: levels.E || 0, R: levels.R || 0 };
  const spent = have.Q + have.W + have.E + have.R;
  if (spent >= level) return null; // no hay puntos disponibles
  const L = spent + 1; // el punto que toca
  const rAllowed = level >= 16 ? 3 : level >= 11 ? 2 : level >= 6 ? 1 : 0;
  if (have.R < rAllowed) return { key: 'R', why: 'Definitiva disponible' };
  const start = startStr.split('').filter(k => KEYS.includes(k));
  if (L <= 3) { const k = start.find(x => have[x] === 0); if (k) return { key: k, why: 'Desbloquea tus 3 habilidades' }; }
  for (const k of p.max) if (have[k] < 5 && have[k] < Math.ceil(level / 2)) return { key: k, why: k === p.max[0] ? 'Tu habilidad principal' : 'Siguiente prioridad' };
  const k = p.max.find(x => have[x] < 5);
  return k ? { key: k, why: 'Siguiente prioridad' } : null;
}

module.exports = { guideFor, plan, nextSkill };
