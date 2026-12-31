// Builds "por estilo": eliges campeón + estilo (letalidad, vida, velocidad de ataque…) y se arma
// una build COHERENTE: todos los objetos empujan en la misma dirección, las runas acompañan al
// estilo y se avisa si el estilo encaja poco con el campeón. Todo se valida contra Data Dragon.
const C = require('./champions');
const B = require('./builds');

// runas: [árbol, piedra, f1, f2, f3, árbol secundario, s1, s2]
const STYLES = {
  letalidad: {
    name: 'Letalidad', icon: 'sword', desc: 'Ráfaga física y penetración de armadura para borrar objetivos frágiles.',
    items: [3142, 6694, 3814, 6676, 6692, 6698, 3179, 3156], tags: ['ArmorPenetration', 'Damage', 'AbilityHaste'], exclude: ['CriticalStrike', 'AttackSpeed', 'SpellDamage', 'Health'],
    boots: [3158, 3047, 3111], shards: [5008, 5008, 5001],
    runes: { melee: [8100, 8112, 8143, 8140, 8106, 8000, 9111, 8014], ranged: [8100, 8112, 8126, 8140, 8106, 8300, 8304, 8345] },
    wants: 'AD'
  },
  critico: {
    name: 'Crítico', icon: 'sword', desc: 'Probabilidad de crítico y daño sostenido a distancia.',
    items: [3031, 6672, 3094, 3036, 3072, 3087, 3046, 3508, 3085], tags: ['CriticalStrike', 'AttackSpeed', 'Damage'], exclude: ['SpellDamage', 'Health', 'ArmorPenetration'],
    boots: [3006, 3047, 3111], shards: [5005, 5008, 5001],
    runes: { melee: [8000, 8010, 9101, 9104, 8014, 8100, 8139, 8135], ranged: [8000, 8008, 9101, 9104, 8014, 8300, 8304, 8345] },
    wants: 'AD'
  },
  velocidad_ataque: {
    name: 'Velocidad de ataque', icon: 'sword', desc: 'Ataques básicos rapidísimos con efectos al golpear.',
    items: [3153, 3124, 3091, 3302, 6672, 3085, 3087, 3046], apItems: [3124, 3115, 3091, 4633, 3302, 6653], tags: ['AttackSpeed', 'OnHit', 'Damage'], exclude: ['ArmorPenetration', 'SpellDamage'],
    boots: [3006, 3047, 3111], shards: [5005, 5008, 5001],
    runes: { melee: [8000, 8008, 9111, 9104, 8299, 8100, 8139, 8135], ranged: [8000, 8008, 9101, 9104, 8299, 8100, 8139, 8135] },
    wants: 'ANY'
  },
  poder: {
    name: 'Poder de habilidad (AP)', icon: 'build', desc: 'Máximo daño mágico y penetración mágica.',
    items: [6655, 3089, 3157, 3135, 4645, 3118, 3165, 3102, 4646, 6653], tags: ['SpellDamage', 'MagicPenetration', 'Mana'], exclude: ['Damage', 'CriticalStrike', 'AttackSpeed', 'Armor', 'Health'],
    boots: [3020, 3158], shards: [5008, 5008, 5001],
    runes: { melee: [8100, 8112, 8143, 8140, 8106, 8200, 8226, 8237], ranged: [8200, 8229, 8226, 8210, 8237, 8300, 8304, 8345] },
    wants: 'AP'
  },
  vida: {
    name: 'Vida / Tanque', icon: 'shield', desc: 'Montones de vida y resistencias para aguantar en primera línea.',
    items: [3068, 3083, 3075, 3065, 3143, 4401, 2502, 6665, 3742], tags: ['Health', 'Armor', 'SpellBlock'], exclude: ['CriticalStrike', 'AttackSpeed', 'ArmorPenetration', 'SpellDamage', 'Damage'],
    boots: [3047, 3111], shards: [5005, 5001, 5011],
    runes: { melee: [8400, 8437, 8446, 8444, 8451, 8300, 8304, 8345], ranged: [8400, 8439, 8463, 8444, 8451, 8300, 8304, 8345] },
    wants: 'ANY'
  },
  resistencias: {
    name: 'Resistencias', icon: 'shield', desc: 'Armadura y resistencia mágica para anular el daño rival.',
    items: [3110, 3075, 3143, 4401, 2504, 3065, 6665, 3742], tags: ['Armor', 'SpellBlock', 'Health'], exclude: ['CriticalStrike', 'AttackSpeed', 'ArmorPenetration', 'SpellDamage', 'Damage'],
    boots: [3047, 3111], shards: [5005, 5001, 5013],
    runes: { melee: [8400, 8439, 8401, 8444, 8242, 8300, 8304, 8345], ranged: [8400, 8439, 8401, 8444, 8242, 8300, 8304, 8345] },
    wants: 'ANY'
  },
  al_golpear: {
    name: 'Al golpear (on-hit)', icon: 'sword', desc: 'Efectos al golpear: cada ataque aplica daño extra (Teemo, Kayle, Kog\'Maw, Varus, Vayne…). Sin depender del crítico.',
    items: [3153, 3124, 3091, 3087, 3302, 6672, 3115, 3085], apItems: [3115, 3087, 3124, 3091, 4633, 6653, 3089], force: true,
    tags: ['OnHit', 'AttackSpeed'], exclude: ['ArmorPenetration'],
    boots: [3006, 3020, 3111], shards: [5005, 5008, 5001],
    runes: { melee: [8000, 8008, 9111, 9104, 8299, 8100, 8139, 8135], ranged: [8000, 8008, 9101, 9104, 8299, 8100, 8139, 8135] },
    wants: 'ANY'
  },
  luchador: {
    name: 'Luchador (daño + vida)', icon: 'sword', desc: 'Daño físico con vida para peleas largas.',
    items: [6610, 3071, 3053, 6333, 3078, 3161, 3748, 6631, 3074], tags: ['Damage', 'Health', 'AbilityHaste'], exclude: ['CriticalStrike', 'SpellDamage', 'ArmorPenetration'],
    boots: [3047, 3111], shards: [5008, 5001, 5011],
    runes: { melee: [8000, 8010, 9111, 9104, 8299, 8400, 8444, 8451], ranged: [8000, 8010, 9111, 9104, 8299, 8400, 8444, 8451] },
    wants: 'AD'
  },
  aceleracion: {
    name: 'Aceleración de habilidades', icon: 'timer', desc: 'Habilidades disponibles todo el tiempo.',
    items: [3071, 3161, 6692, 3508, 6694, 3110], apItems: [3165, 3118, 4628, 6653, 3157, 3135], tags: ['AbilityHaste', 'CooldownReduction'], exclude: ['CriticalStrike', 'AttackSpeed'],
    boots: [3158], shards: [5007, 5008, 5001],
    runes: { melee: [8200, 8229, 8226, 8210, 8237, 8300, 8304, 8345], ranged: [8200, 8229, 8226, 8210, 8237, 8300, 8304, 8345] },
    wants: 'ANY'
  },
  robo_vida: {
    name: 'Robo de vida / Sustento', icon: 'shield', desc: 'Curarte con cada golpe o habilidad para no regresar a base.',
    items: [3072, 3153, 3074, 3053, 6333, 6610, 3065], apItems: [4633, 3102, 3065, 6653, 3157, 3089], tags: ['LifeSteal', 'SpellVamp', 'Health'], exclude: ['ArmorPenetration'],
    boots: [3047, 3111, 3006], shards: [5008, 5001, 5011],
    runes: { melee: [8000, 8010, 9111, 9104, 8299, 8400, 8444, 8451], ranged: [8000, 8008, 9101, 9104, 8299, 8400, 8444, 8451] },
    wants: 'ANY'
  },
  movimiento: {
    name: 'Velocidad de movimiento', icon: 'live', desc: 'Llegar primero a todo y escapar de todo.',
    items: [6631, 3046, 3742, 4646, 3504, 3078, 3110], apItems: [4646, 3504, 6653, 3157, 3089, 3135], tags: ['NonbootsMovement', 'Damage'], exclude: ['CriticalStrike'],
    boots: [3009], shards: [5008, 5010, 5001],
    runes: { melee: [8200, 8230, 8275, 8234, 8232, 8300, 8304, 8345], ranged: [8200, 8230, 8275, 8234, 8232, 8300, 8304, 8345] },
    wants: 'ANY'
  },
  encantador: {
    name: 'Encantador (escudos y curas)', icon: 'shield', desc: 'Potenciar y proteger a tu equipo.',
    items: [6617, 3107, 3504, 6616, 3222, 2065], tags: ['ManaRegen', 'HealthRegen', 'AbilityHaste'], exclude: ['Damage', 'CriticalStrike', 'AttackSpeed', 'ArmorPenetration'],
    boots: [3158, 3009], shards: [5007, 5008, 5001],
    runes: { melee: [8200, 8214, 8224, 8210, 8236, 8400, 8463, 8453], ranged: [8200, 8214, 8224, 8210, 8236, 8400, 8463, 8453] },
    wants: 'AP'
  }
};

function fit(champ, styleKey) {
  const t = champ.tags || []; const dmg = C.damageType(champ); const st = STYLES[styleKey];
  const notes = []; let level = 'alto';
  if (st.wants === 'AD' && dmg === 'AP') { level = 'bajo'; notes.push(champ.name + ' hace sobre todo daño mágico: este estilo no aprovecha bien sus habilidades.'); }
  if (st.wants === 'AP' && dmg === 'AD' && styleKey !== 'encantador') { level = 'bajo'; notes.push(champ.name + ' escala con daño físico: el poder de habilidad le rinde poco.'); }
  if (styleKey === 'encantador' && !t.includes('Support')) { level = 'medio'; notes.push('Funciona mejor en campeones de apoyo con escudos o curas.'); }
  if (styleKey === 'critico' && !t.includes('Marksman') && C.isRanged(champ) === false && level === 'alto') { level = 'medio'; notes.push('El crítico rinde más en tiradores; en cuerpo a cuerpo puede funcionar en campeones de ataques básicos.'); }
  if (['vida', 'resistencias'].includes(styleKey) && (t.includes('Marksman') || (t[0] === 'Mage' && C.isRanged(champ)))) { level = 'medio'; notes.push('Serás muy resistente pero harás poco daño: ideal si solo quieres sobrevivir.'); }
  if (styleKey === 'letalidad' && t.includes('Marksman')) { level = level === 'alto' ? 'medio' : level; notes.push('La letalidad en tirador funciona en campeones de habilidades (Ezreal, Varus, Caitlyn…).'); }
  if (styleKey === 'velocidad_ataque' && dmg === 'AP') notes.push('Se usa la versión mágica de "al golpear" (Nashor, Guinsoo), que sí le sirve a ' + champ.name + '.');
  if (!notes.length) notes.push('Encaja bien con ' + champ.name + '.');
  return { level, notes };
}

function pickItems(dd, st, champ, n = 5, key = '') {
  // si el estilo es de un solo tipo de daño, manda el estilo (un "Full AP" es AP aunque el campeón sea físico)
  const dmg = st.wants === 'AP' || st.wants === 'AD' ? st.wants : C.damageType(champ);
  const pref = (dmg === 'AP' && st.apItems) ? st.apItems : st.items;
  const out = [];
  const names = new Set();
  const push = (id) => { const it = dd.items[String(id)]; if (!it || names.has(it.name) || out.length >= n || out.some(x => B.clash(x, id))) return; names.add(it.name); out.push(Number(id)); };
  // nada de mezclar daño físico y mágico (salvo estilos de tanque, que no llevan ninguno)
  const excl = st.exclude.concat(dmg === 'AP' ? ['Damage', 'CriticalStrike', 'ArmorPenetration', 'LifeSteal'] : ['SpellDamage', 'MagicPenetration']);
  pref.filter(id => B.validItem(dd, id) && B.isLegendary(dd.items[String(id)]) && (st.force || !(dd.items[String(id)].tags || []).some(x => excl.includes(x) && !st.items.concat(st.apItems || []).includes(id) || (dmg !== 'AP' && x === 'SpellDamage') || (dmg === 'AP' && x === 'CriticalStrike')))).forEach(push);
  if (out.length < n) {
    const scored = [];
    for (const [id, it] of Object.entries(dd.items)) {
      if (!B.isLegendary(it)) continue;
      const tg = it.tags || [];
      if (tg.some(x => excl.includes(x)) || tg.includes('GoldPer')) continue;
      // en estilos de daño, el relleno debe hacer daño del tipo del campeón
      if (!['vida', 'resistencias', 'encantador'].includes(key) && !(dmg === 'AP' ? tg.includes('SpellDamage') : (tg.includes('Damage') || tg.includes('CriticalStrike') || tg.includes('AttackSpeed')))) continue;
      const s = st.tags.reduce((a, x, i) => a + (tg.includes(x) ? st.tags.length - i : 0), 0);
      if (s >= st.tags.length) scored.push([Number(id), s, it.gold.total]);
    }
    scored.sort((a, b) => b[1] - a[1] || b[2] - a[2]);
    scored.forEach(([id]) => push(id));
  }
  return out;
}

// Qué estilos le quedan mejor a un campeón (para ofrecer opciones de build además de la recomendada)
const ON_HIT = new Set('Teemo Kayle KogMaw Varus Vayne Kalista Gwen Kaisa Jax MasterYi Belveth Twitch Kindred Ashe Azir Nilah Shaco Yi Sivir Corki'.split(' '));
function suggestedStyles(champ, role) {
  const t = champ.tags || []; const dmg = C.damageType(champ); const sc = {};
  const add = (k, v) => { sc[k] = (sc[k] || 0) + v; };
  const LV = { alto: 3, medio: 1.5, bajo: -5 };
  for (const k of Object.keys(STYLES)) add(k, LV[fit(champ, k).level] || 0);
  if (ON_HIT.has(champ.id)) add('al_golpear', 4);
  if (t.includes('Marksman')) { add('critico', 3); add('al_golpear', 1.2); add('letalidad', 0.5); }
  if (t.includes('Mage') || dmg === 'AP') { add('poder', 3); add('aceleracion', 1.2); }
  if (t.includes('Assassin')) { if (dmg === 'AP') add('poder', 2); else add('letalidad', 3); }
  if (t.includes('Fighter')) { add('luchador', 3); add('vida', 0.6); add('aceleracion', 0.6); }
  if (t.includes('Tank')) { add('vida', 3); add('resistencias', 2); }
  if (t.includes('Support') || role === 'UTILITY') { add('encantador', t.includes('Tank') ? 0 : 2.5); }
  for (const k of ['movimiento', 'robo_vida']) add(k, -2);
  return Object.entries(sc).filter(([, v]) => v > 2).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}
function styleBuild(dd, champ, role, styleKey) {
  const st = STYLES[styleKey]; if (!st) throw new Error('Estilo desconocido');
  const r = role || C.rolesOf(champ)[0] || 'MIDDLE';
  const ranged = C.isRanged(champ);
  const runes = B.resolveRunes(dd, ranged ? st.runes.ranged : st.runes.melee);
  const items = pickItems(dd, st, champ, B.slotsFor(r) - 1, styleKey);
  const boot = st.boots.find(id => B.validItem(dd, id)) || Number((Object.entries(dd.items).find(([, it]) => B.isBoots(it)) || [0])[0]);
  const core = [items[0], boot, ...items.slice(1)].filter(Boolean);
  const startIds = r === 'UTILITY' ? [3865, 2003] : r === 'JUNGLE' ? [st.wants === 'AP' ? 1101 : (styleKey === 'vida' || styleKey === 'resistencias') ? 1103 : 1102, 2031]
    : (st.wants === 'AP' || (st.apItems && C.damageType(champ) === 'AP')) ? [1056, 2003] : (styleKey === 'vida' || styleKey === 'resistencias') ? [1054, 2003] : [1055, 2003];
  const spellIds = { TOP: ['SummonerFlash', 'SummonerTeleport'], JUNGLE: ['SummonerFlash', 'SummonerSmite'], MIDDLE: ['SummonerFlash', 'SummonerDot'], BOTTOM: ['SummonerFlash', 'SummonerHeal'], UTILITY: ['SummonerFlash', styleKey === 'encantador' ? 'SummonerExhaust' : 'SummonerDot'] }[r];
  if (styleKey === 'movimiento' && r !== 'JUNGLE') spellIds[1] = 'SummonerHaste';
  const extra = pickItems(dd, st, champ, 8, styleKey).filter(id => !core.includes(id)).slice(0, 3);
  const f = fit(champ, styleKey);
  return {
    champion: { id: champ.id, name: champ.name, image: champ.image.full, title: champ.title },
    role: r, roleName: C.ROLE_NAMES[r], archetype: 'estilo_' + styleKey, archetypeName: 'Full ' + st.name, patch: dd.version,
    runes, shards: B.shardLite(st.shards), spells: B.resolveSpells(dd, spellIds),
    start: startIds.filter(id => B.validItem(dd, id)).map(id => B.itemLite(dd, id)).filter(Boolean),
    core: core.map(id => B.itemLite(dd, id)).filter(Boolean),
    situational: extra.length ? [{ why: 'Otras opciones del mismo estilo', items: extra.map(id => B.itemLite(dd, id)).filter(Boolean) }] : [],
    verification: { patch: dd.version, replacedItems: 0, runeNotes: runes.notes, ok: true },
    tips: [st.desc, ...f.notes], fit: f, style: styleKey, possibleRoles: C.rolesOf(champ)
  };
}

// ---------------- Randomizer (totalmente aleatorio) ----------------
const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function randomRunes(dd) {
  const trees = dd.runes;
  const P = rnd(trees); const S = rnd(trees.filter(t => t.id !== P.id));
  const lite = (r) => ({ id: r.id, name: r.name, icon: r.icon, shortDesc: r.shortDesc });
  const primary = P.slots.map(s => rnd(s.runes));
  const rows = shuffle([1, 2, 3].filter(i => S.slots[i])).slice(0, 2).sort();
  const secondary = rows.map(i => rnd(S.slots[i].runes));
  return { primaryTree: { id: P.id, name: P.name, icon: P.icon }, secondaryTree: { id: S.id, name: S.name, icon: S.icon }, keystone: lite(primary[0]), primary: primary.slice(1).map(lite), secondary: secondary.map(lite), notes: [] };
}

function randomRoll(dd, { champ: lockChamp, role: lockRole, playable = true } = {}) {
  const champs = Object.values(dd.champions);
  const champ = (lockChamp && dd.champions[lockChamp]) || rnd(champs);
  const role = lockRole || rnd(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']);
  const spells = Object.values(dd.spells).filter(s => s.modes && s.modes.includes('CLASSIC'));
  let sp = shuffle(spells).slice(0, 2);
  // "reglas mínimas": en jungla siempre Castigo (sin él no puedes limpiar la jungla)
  if (playable && role === 'JUNGLE' && !sp.some(s => s.id === 'SummonerSmite') && dd.spells.SummonerSmite) sp = [dd.spells.SummonerSmite, sp.find(s => s.id !== 'SummonerSmite')];
  if (playable && role !== 'JUNGLE' && sp.some(s => s.id === 'SummonerSmite')) sp = shuffle(spells.filter(s => s.id !== 'SummonerSmite')).slice(0, 2);
  const legend = shuffle(Object.entries(dd.items).filter(([, it]) => B.isLegendary(it)));
  const names = new Set(); const items = [];
  for (const [id, it] of legend) { if (names.has(it.name) || items.some(x => B.clash(x, id))) continue; names.add(it.name); items.push(Number(id)); if (items.length >= B.slotsFor(role) - 1) break; }
  const bootsList = Object.entries(dd.items).filter(([, it]) => B.isBoots(it));
  const boots = bootsList.length ? Number(rnd(bootsList)[0]) : null;
  const core = [items[0], boots, ...items.slice(1)].filter(Boolean);
  const shards = B.SHARD_ROWS.map(row => rnd(row));
  const starters = (playable && role === 'UTILITY') ? [3865] : (playable && role === 'JUNGLE') ? [rnd([1101, 1102, 1103])] : [rnd([1054, 1055, 1056, 1083])];
  return {
    champion: { id: champ.id, name: champ.name, image: champ.image.full, title: champ.title },
    role, roleName: C.ROLE_NAMES[role], archetype: 'random', archetypeName: 'Randomizer', patch: dd.version,
    runes: randomRunes(dd), shards: B.shardLite(shards),
    spells: sp.map(s => ({ id: s.id, name: s.name, image: s.image.full, cooldown: s.cooldown && s.cooldown[0] })),
    start: [...starters, 2003].filter(id => B.validItem(dd, id)).map(id => B.itemLite(dd, id)).filter(Boolean),
    core: core.map(id => B.itemLite(dd, id)).filter(Boolean), situational: [],
    verification: { patch: dd.version, replacedItems: 0, runeNotes: [], ok: true },
    tips: ['Todo salió al azar (pero es real y válido en el parche ' + dd.version + '). ¡Suerte!'], random: true,
    possibleRoles: C.rolesOf(champ)
  };
}

const STYLE_LIST = Object.entries(STYLES).map(([k, v]) => ({ key: k, name: v.name, icon: v.icon, desc: v.desc }));
module.exports = { styleBuild, randomRoll, STYLE_LIST, STYLES, fit, suggestedStyles };
