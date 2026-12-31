// Motor de builds y runas. Cada recomendación se VALIDA contra el Data Dragon del parche
// vigente: si un ítem, runa o hechizo ya no existe, se descarta y se reemplaza por uno
// equivalente que sí exista (buscado por estadísticas/etiquetas oficiales).
const C = require('./champions');

// ---- Plantillas por arquetipo (IDs oficiales de Riot) ----
const RUNES = {
  // [árbol primario, piedra angular, fila1, fila2, fila3, árbol secundario, sec1, sec2]
  ap_bruiser:   [8000, 8010, 9111, 9104, 8299, 8400, 8444, 8451],
  mage_burst:   [8100, 8112, 8126, 8140, 8106, 8200, 8226, 8237],
  mage_battle:  [8200, 8229, 8226, 8210, 8237, 8300, 8304, 8345],
  mage_ranged:  [8200, 8229, 8226, 8210, 8237, 8300, 8304, 8345],
  ap_assassin:  [8100, 8112, 8143, 8140, 8106, 8200, 8226, 8237],
  ad_assassin:  [8100, 8112, 8143, 8140, 8106, 8000, 9111, 8014],
  bruiser:      [8000, 8010, 9111, 9104, 8299, 8400, 8444, 8451],
  juggernaut:   [8000, 8010, 9111, 9104, 8299, 8400, 8444, 8451],
  tank_top:     [8400, 8437, 8446, 8444, 8451, 8300, 8304, 8345],
  tank_jungle:  [8400, 8439, 8401, 8444, 8453, 8300, 8304, 8347],
  tank_support: [8400, 8439, 8463, 8473, 8242, 8300, 8304, 8345],
  enchanter:    [8200, 8214, 8224, 8210, 8236, 8400, 8463, 8453],
  mage_support: [8200, 8229, 8224, 8210, 8237, 8300, 8304, 8345],
  adc_crit:     [8000, 8008, 9101, 9104, 8014, 8300, 8304, 8345],
  adc_onhit:    [8000, 8008, 9101, 9104, 8299, 8100, 8139, 8135],
  adc_caster:   [8000, 8005, 9111, 9104, 8014, 8300, 8304, 8345],
  jungle_fighter:[8000, 8010, 9111, 9104, 8014, 8100, 8143, 8135],
  jungle_assassin:[8100, 8112, 8143, 8140, 8106, 8000, 9111, 8014],
  jungle_ap:    [8100, 8128, 8143, 8140, 8106, 8300, 8304, 8345]
};

// Fragmentos (IDs oficiales). Fila 1: ofensiva · Fila 2: flexible · Fila 3: defensa
const SHARD_NAMES = { 5008: 'Fuerza adaptable', 5005: 'Velocidad de ataque', 5007: 'Aceleración de habilidades', 5010: 'Velocidad de movimiento', 5001: 'Vida escalable', 5011: 'Vida', 5013: 'Tenacidad y resistencia a ralentizaciones' };
const SHARD_ROWS = [[5008, 5005, 5007], [5008, 5010, 5001], [5011, 5013, 5001]];
const SHARDS = {
  AD: [5008, 5008, 5001],
  AP: [5008, 5008, 5001],
  tank: [5005, 5001, 5011],
  adc: [5005, 5008, 5001],
  support: [5007, 5008, 5001]
};
const shardLite = (ids) => ids.map(id => ({ id, name: SHARD_NAMES[id] || String(id) }));

const ITEMS = {
  mage_burst:   { start: [1056, 2003], core: [6655, 3020, 3089, 3157, 4645, 3135] },
  mage_battle:  { start: [1056, 2003], core: [6653, 3020, 3116, 3089, 3157, 3135] },
  mage_ranged:  { start: [1056, 2003], core: [6655, 3020, 3089, 3157, 3135, 4645] },
  ap_assassin:  { start: [1056, 2003], core: [3100, 3020, 3089, 3157, 4645, 3135] },
  ad_assassin:  { start: [1055, 2003], core: [3142, 3158, 6694, 3814, 6676, 3156] },
  bruiser:      { start: [1055, 2003], core: [6610, 3047, 3071, 3053, 6333, 3026] },
  juggernaut:   { start: [1054, 2003], core: [3071, 3047, 3053, 6333, 3742, 3065] },
  tank_top:     { start: [1054, 2003], core: [3068, 3047, 3075, 3065, 4401, 3143] },
  tank_jungle:  { start: [1103, 2031], core: [3068, 3047, 3075, 3065, 4401, 3110] },
  tank_support: { start: [3865, 2003], core: [3190, 3047, 3109, 3050, 3075, 2504] },
  enchanter:    { start: [3865, 2003], core: [6617, 3158, 3107, 3504, 6616, 3222] },
  ap_bruiser:   { start: [1056, 2003], core: [4633, 3047, 3115, 6653, 3157, 3089] },
  mage_support: { start: [3865, 2003], core: [6653, 3020, 3165, 3157, 3089, 3135] },
  adc_crit:     { start: [1055, 2003], core: [6672, 3006, 3031, 3094, 3036, 3072] },
  adc_onhit:    { start: [1055, 2003], core: [3153, 3006, 3124, 3091, 3302, 6672] },
  adc_caster:   { start: [1055, 2003], core: [3004, 3158, 3078, 6694, 6676, 3026] },
  jungle_fighter:{ start: [1101, 2031], core: [6610, 3047, 3071, 3053, 6333, 3026] },
  jungle_assassin:{ start: [1102, 2031], core: [3142, 3158, 6694, 3814, 6676, 3156] },
  jungle_ap:    { start: [1101, 2031], core: [3100, 3020, 4645, 3089, 3157, 3135] }
};

// Alternativas según el equipo enemigo
const SITUATIONAL = {
  antiheal_ap: [3165, 3916], antiheal_ad: [3033, 3123], antiheal_tank: [3075, 6609],
  vs_ap: [3156, 3102, 4401, 3065, 2504, 3111],
  vs_ad: [3157, 3026, 3143, 3110, 6333, 3047],
  vs_tank_ad: [3036, 3071, 3153, 6694], vs_tank_ap: [3135, 3137, 6653],
  vs_cc: [3111, 3139, 3140, 3222]
};

const SPELLS = {
  TOP: ['SummonerFlash', 'SummonerTeleport'], JUNGLE: ['SummonerFlash', 'SummonerSmite'],
  MIDDLE: ['SummonerFlash', 'SummonerDot'], BOTTOM: ['SummonerFlash', 'SummonerHeal'],
  UTILITY: ['SummonerFlash', 'SummonerDot']
};

const SKILL_HINT = {
  default: 'Sube primero la habilidad que más daño o utilidad te da en línea; la R en niveles 6, 11 y 16.'
};

const ONHIT = new Set(['KogMaw', 'Vayne', 'Varus', 'Kalista', 'Twitch', 'Kaisa', 'Kindred', 'Gwen', 'MasterYi', 'Belveth', 'Kayle', 'Yunara']);
const CASTER_ADC = new Set(['Ezreal', 'Lucian', 'Varus', 'Corki', 'Jayce', 'Senna']);

function archetype(champ, role) {
  const t = champ.tags || [];
  const dmg = C.damageType(champ);
  const main = t[0];
  if (role === 'UTILITY') {
    if (t.includes('Tank') || C.has('engage', champ)) return 'tank_support';
    if (champ.id === 'Senna') return 'adc_caster';
    if (t.includes('Support') && (champ.info.magic >= 5) && !t.includes('Mage')) return 'enchanter';
    if (t.includes('Mage') || dmg === 'AP') return C.has('peel', champ) ? 'enchanter' : 'mage_support';
    return 'tank_support';
  }
  if (role === 'BOTTOM' && (t.includes('Marksman') || main === 'Marksman')) {
    if (ONHIT.has(champ.id)) return 'adc_onhit';
    if (CASTER_ADC.has(champ.id)) return 'adc_caster';
    return 'adc_crit';
  }
  if (role === 'JUNGLE') {
    if (main === 'Tank' || (t.includes('Tank') && champ.info.defense >= 6)) return 'tank_jungle';
    if (dmg === 'AP') return 'jungle_ap';
    if (main === 'Assassin') return 'jungle_assassin';
    return 'jungle_fighter';
  }
  if (main === 'Marksman' && dmg === 'AP') return 'ap_bruiser';
  if (main === 'Marksman') return ONHIT.has(champ.id) ? 'adc_onhit' : (CASTER_ADC.has(champ.id) ? 'adc_caster' : 'adc_crit');
  if (main === 'Tank') return 'tank_top';
  if (main === 'Assassin') return dmg === 'AP' ? 'ap_assassin' : 'ad_assassin';
  if (dmg === 'AP' && (main === 'Fighter' || (!C.isRanged(champ) && main !== 'Mage'))) return 'ap_bruiser';
  if (main === 'Mage' || dmg === 'AP') {
    if (role === 'TOP' || champ.info.defense >= 5) return 'mage_battle';
    return C.isRanged(champ) && champ.info.difficulty >= 6 ? 'mage_ranged' : 'mage_burst';
  }
  if (main === 'Fighter') return champ.info.defense >= 6 ? 'juggernaut' : 'bruiser';
  return dmg === 'AP' ? 'mage_burst' : 'bruiser';
}

const ARCH_NAMES = {
  ap_bruiser: 'Luchador AP', mage_burst: 'Mago de ráfaga', mage_battle: 'Mago de combate', mage_ranged: 'Mago de artillería', ap_assassin: 'Asesino AP',
  ad_assassin: 'Asesino AD (letalidad)', bruiser: 'Luchador', juggernaut: 'Coloso', tank_top: 'Tanque', tank_jungle: 'Jungla tanque',
  tank_support: 'Support de enganche', enchanter: 'Encantador', mage_support: 'Support mago', adc_crit: 'Tirador de críticos',
  adc_onhit: 'Tirador de efectos al golpear', adc_caster: 'Tirador de habilidades', jungle_fighter: 'Jungla luchador',
  jungle_assassin: 'Jungla asesino', jungle_ap: 'Jungla AP'
};

// Tags oficiales de Data Dragon que busca cada arquetipo (para reemplazos)
const ARCH_TAGS = {
  AP: ['SpellDamage', 'MagicPenetration', 'AbilityHaste', 'Mana'],
  AD_LETH: ['Damage', 'ArmorPenetration', 'AbilityHaste'],
  AD_CRIT: ['CriticalStrike', 'AttackSpeed', 'Damage'],
  AD_ONHIT: ['AttackSpeed', 'OnHit', 'Damage'],
  BRUISER: ['Health', 'Damage', 'AbilityHaste'],
  TANK: ['Health', 'Armor', 'SpellBlock'],
  ENCH: ['ManaRegen', 'ManaRegen', 'HealthRegen', 'AbilityHaste', 'SpellDamage']
};
function archTags(a) {
  if (/mage|ap_|jungle_ap|mage_support/.test(a)) return ARCH_TAGS.AP;
  if (/ad_assassin|jungle_assassin|adc_caster/.test(a)) return ARCH_TAGS.AD_LETH;
  if (a === 'adc_crit') return ARCH_TAGS.AD_CRIT;
  if (a === 'adc_onhit') return ARCH_TAGS.AD_ONHIT;
  if (/tank/.test(a)) return ARCH_TAGS.TANK;
  if (a === 'enchanter') return ARCH_TAGS.ENCH;
  return ARCH_TAGS.BRUISER;
}

// ---- Validación contra Data Dragon ----
function validItem(dd, id) {
  const it = dd.items[String(id)];
  if (!it) return false;
  if (it.maps && it.maps['11'] === false) return false;
  if (it.gold && it.gold.purchasable === false) return false;
  if (it.inStore === false) return false;
  return true;
}
function isLegendary(it) {
  return it && it.gold && it.gold.total >= 2200 && (!it.into || it.into.length === 0) && it.maps && it.maps['11'] && it.gold.purchasable !== false
    && !(it.tags || []).includes('Consumable') && !(it.tags || []).includes('Boots') && !it.requiredChampion && !it.requiredAlly && it.inStore !== false;
}
function isBoots(it) { return it && (it.tags || []).includes('Boots') && it.gold && it.gold.total >= 900 && it.gold.total <= 1500 && it.maps && it.maps['11'] && it.gold.purchasable !== false && it.inStore !== false; }

const EXCLUDE = {
  AP: ['Damage', 'CriticalStrike', 'AttackSpeed', 'LifeSteal'],
  AD_LETH: ['CriticalStrike', 'AttackSpeed', 'SpellDamage'],
  AD_CRIT: ['SpellDamage', 'ArmorPenetration'],
  AD_ONHIT: ['SpellDamage'],
  BRUISER: ['CriticalStrike', 'SpellDamage'],
  TANK: ['CriticalStrike', 'SpellDamage', 'Damage', 'AttackSpeed'],
  ENCH: ['Damage', 'CriticalStrike', 'AttackSpeed', 'ArmorPenetration']
};
function excludeFor(tags) { const k = Object.keys(ARCH_TAGS).find(k => ARCH_TAGS[k] === tags); return EXCLUDE[k] || []; }

function fillerItems(dd, tags, exclude, n) {
  const bad = excludeFor(tags);
  const scored = [];
  for (const [id, it] of Object.entries(dd.items)) {
    if (exclude.has(Number(id)) || !isLegendary(it)) continue;
    if ((it.tags || []).some(t => bad.includes(t))) continue;
    const s = tags.reduce((acc, t, i) => acc + ((it.tags || []).includes(t) ? (tags.length - i) : 0), 0);
    if (s > 0) scored.push([Number(id), s, it.gold.total]);
  }
  scored.sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  const seen = new Set();
  const out = [];
  for (const [id] of scored) {
    const name = dd.items[String(id)].name;
    if (seen.has(name)) continue;
    seen.add(name); out.push(id);
    if (out.length >= n) break;
  }
  return out;
}

// Mantiene el orden de la plantilla: cada objeto que ya no exista se reemplaza en su misma posición
function resolveItems(dd, list, tags, { boots = false, fill = true } = {}) {
  const replaced = list.filter(id => !validItem(dd, id));
  const valid = new Set(list.filter(id => validItem(dd, id)));
  const pool = fill ? fillerItems(dd, tags, valid, replaced.length) : [];
  const ids = [];
  for (const id of list) {
    if (valid.has(id)) ids.push(id);
    else if (fill) {
      const wasBoots = /^(3006|3009|3020|3047|3111|3158)$/.test(String(id));
      if (wasBoots) { const b = Object.entries(dd.items).find(([bid, it]) => isBoots(it) && !ids.includes(Number(bid))); if (b) { ids.push(Number(b[0])); continue; } }
      const f = pool.shift(); if (f) ids.push(f);
    }
  }
  if (boots && !ids.some(id => isBoots(dd.items[String(id)]))) {
    const b = Object.entries(dd.items).find(([, it]) => isBoots(it));
    if (b) ids.splice(1, 0, Number(b[0]));
  }
  return { ids: [...new Set(ids)], replaced };
}

function resolveRunes(dd, page) {
  const byId = dd.runeById;
  const trees = dd.runes;
  let [pTree, key, r1, r2, r3, sTree, s1, s2] = page;
  const notes = [];
  const tree = (id) => trees.find(t => t.id === id) || trees[0];
  const P = tree(pTree); const S = tree(sTree === P.id ? trees.find(t => t.id !== P.id).id : sTree);
  const pick = (treeObj, slot, wanted) => {
    const s = treeObj.slots[slot];
    if (!s) return null;
    const hit = s.runes.find(r => r.id === wanted);
    if (hit) return hit;
    notes.push('La runa ' + wanted + ' ya no existe en este parche; se usa ' + s.runes[0].name);
    return s.runes[0];
  };
  const primary = [pick(P, 0, key), pick(P, 1, r1), pick(P, 2, r2), pick(P, 3, r3)].filter(Boolean);
  // secundarias: deben ser de filas distintas (1-3) del árbol secundario
  const secondary = [];
  const usedSlots = new Set();
  for (const w of [s1, s2]) {
    const info = byId[w];
    if (info && info.treeId === S.id && info.slot > 0 && !usedSlots.has(info.slot)) { secondary.push(S.slots[info.slot].runes.find(r => r.id === w)); usedSlots.add(info.slot); }
  }
  for (let si = 1; secondary.length < 2 && si < S.slots.length; si++) {
    if (!usedSlots.has(si)) { secondary.push(S.slots[si].runes[0]); usedSlots.add(si); }
  }
  const lite = (r) => ({ id: r.id, name: r.name, icon: r.icon, shortDesc: r.shortDesc });
  return {
    primaryTree: { id: P.id, name: P.name, icon: P.icon }, secondaryTree: { id: S.id, name: S.name, icon: S.icon },
    keystone: lite(primary[0]), primary: primary.slice(1).map(lite), secondary: secondary.map(lite), notes
  };
}

function resolveSpells(dd, ids) {
  const out = [];
  for (const id of ids) {
    const s = dd.spells[id];
    if (s && (!s.modes || s.modes.includes('CLASSIC'))) out.push({ id: s.id, name: s.name, image: s.image.full, cooldown: s.cooldown && s.cooldown[0] });
  }
  if (out.length < 2) {
    for (const s of Object.values(dd.spells)) {
      if (out.length >= 2) break;
      if (s.modes && s.modes.includes('CLASSIC') && !out.find(o => o.id === s.id)) out.push({ id: s.id, name: s.name, image: s.image.full, cooldown: s.cooldown && s.cooldown[0] });
    }
  }
  return out;
}

function itemLite(dd, id) { const it = dd.items[String(id)]; return it ? { id, name: it.name, image: it.image.full, gold: it.gold.total, plaintext: it.plaintext } : null; }

// enemies: lista de campeones (objetos ddragon) del equipo rival, opcional
function build(dd, champ, role, enemies = []) {
  const arch = archetype(champ, role);
  const tags = archTags(arch);
  const tpl = ITEMS[arch];
  const isAP = tags === ARCH_TAGS.AP;
  const start = resolveItems(dd, tpl.start, tags, { fill: false });
  const core = resolveItems(dd, tpl.core, tags, { boots: !/enchanter|tank_support|mage_support/.test(arch) || true });
  const runes = resolveRunes(dd, RUNES[arch]);
  let spellIds = SPELLS[role] ? [...SPELLS[role]] : ['SummonerFlash', 'SummonerDot'];
  if (role === 'UTILITY' && /enchanter/.test(arch)) spellIds = ['SummonerFlash', 'SummonerExhaust'];
  if (role === 'TOP' && /bruiser|ad_assassin/.test(arch)) spellIds = ['SummonerFlash', 'SummonerTeleport'];

  // ---- alternativas según el rival ----
  const alt = [];
  const reasons = [];
  if (enemies.length) {
    const ap = enemies.filter(e => C.damageType(e) === 'AP').length;
    const ad = enemies.length - ap;
    const heals = enemies.filter(e => C.has('heal', e));
    const tanks = enemies.filter(e => C.isFrontline(e)).length;
    const cc = enemies.filter(e => C.has('hardcc', e)).length;
    const tanky = /tank|juggernaut/.test(arch);
    if (heals.length) {
      const list = isAP ? SITUATIONAL.antiheal_ap : tanky ? SITUATIONAL.antiheal_tank : SITUATIONAL.antiheal_ad;
      alt.push({ why: 'Antisanación contra ' + heals.map(h => h.name).slice(0, 3).join(', '), ids: list });
    }
    if (ap >= 3) alt.push({ why: 'Equipo rival con mucho daño mágico (' + ap + ' AP)', ids: tanky ? [4401, 3065, 2504] : SITUATIONAL.vs_ap.slice(0, 3) });
    if (ad >= 3) alt.push({ why: 'Equipo rival con mucho daño físico (' + ad + ' AD)', ids: isAP ? [3157, 3026] : tanky ? [3143, 3110, 3075] : [6333, 3026, 3156].slice(0, 2) });
    if (tanks >= 2) alt.push({ why: 'Hay ' + tanks + ' tanques/frontline: necesitas penetración', ids: isAP ? SITUATIONAL.vs_tank_ap : SITUATIONAL.vs_tank_ad });
    if (cc >= 3) alt.push({ why: 'Mucho control de masas: tenacidad o limpieza', ids: [3111, 3139].concat(role === 'UTILITY' ? [3222] : []) });
  }
  if (!alt.length) alt.push({ why: 'Opciones defensivas generales', ids: isAP ? [3157, 3102] : /tank/.test(arch) ? [3065, 3075] : [3026, 6333, 3156] });
  const altResolved = alt.map(a => ({ why: a.why, items: a.ids.filter(id => validItem(dd, id)).map(id => itemLite(dd, id)).filter(Boolean) })).filter(a => a.items.length);

  const shards = /adc_/.test(arch) ? SHARDS.adc : /tank/.test(arch) ? SHARDS.tank : /enchanter|support/.test(arch) ? SHARDS.support : SHARDS[C.damageType(champ)];
  const replaced = [...start.replaced, ...core.replaced];

  return {
    champion: { id: champ.id, name: champ.name, image: champ.image.full, title: champ.title },
    role, roleName: C.ROLE_NAMES[role], archetype: arch, archetypeName: ARCH_NAMES[arch],
    patch: dd.version,
    runes, shards: shardLite(shards),
    spells: resolveSpells(dd, spellIds),
    start: start.ids.map(id => itemLite(dd, id)).filter(Boolean),
    core: fillSlots(dd, core.ids, role, arch).map(id => itemLite(dd, id)).filter(Boolean),
    situational: altResolved,
    verification: {
      patch: dd.version,
      replacedItems: replaced.length,
      runeNotes: runes.notes,
      ok: true
    },
    tips: tipsFor(arch, champ, role),
    reasons
  };
}

function tipsFor(arch, champ, role) {
  const t = [];
  if (role === 'BOTTOM') t.push('Al completar tu misión de rol, las botas pasan a su propio espacio: te caben 6 objetos además de las botas.');
  if (/mage_burst|ap_assassin|ad_assassin|jungle_assassin/.test(arch)) t.push('Busca objetivos frágiles y aislados; tu ventana de daño es corta.');
  if (/mage_battle|juggernaut|bruiser/.test(arch)) t.push('Tu fuerza está en peleas largas: entra después de que el rival gaste su control.');
  if (/tank/.test(arch)) t.push('Inicia peleas o protege a tu tirador; compra resistencias según quién haga más daño.');
  if (/adc/.test(arch)) t.push('Pega al objetivo más cercano y seguro; no te adelantes sin visión.');
  if (/enchanter/.test(arch)) t.push('Escudos y curas al aliado que está entrando; guarda tu control para los asesinos.');
  if (role === 'JUNGLE') t.push('Planea tu ruta según qué líneas tienen prioridad y controla los tiempos de objetivos.');
  if (C.has('scaling', champ)) t.push(champ.name + ' escala bien: no fuerces peleas temprano, farmea seguro.');
  if (C.has('early', champ)) t.push(champ.name + ' es fuerte temprano: aprovecha los primeros niveles para presionar.');
  return t;
}

// Lo que falta pagar de un objeto: su precio menos los componentes que ya están en el inventario
function remainingCost(dd, id, inventory) {
  const it = dd.items[String(id)]; if (!it) return 0;
  const inv = (inventory || []).map(String); let paid = 0;
  const walk = (x) => { for (const c of (dd.items[String(x)] || {}).from || []) { const k = inv.indexOf(String(c)); if (k >= 0) { inv.splice(k, 1); paid += (dd.items[String(c)].gold || {}).total || 0; } else walk(c); } };
  walk(id);
  return Math.max(0, ((it.gold || {}).total || 0) - paid);
}
// Espacios de una build completa: desde 2026 el tirador lleva 6 objetos + botas (misión de rol)
// Grupos de objetos del juego: solo se puede llevar UNO de cada grupo (la tienda no deja comprar el segundo)
const ITEM_GROUPS = [
  [3035, 3071, 3036, 3033, 6694, 3302],              // penetración de armadura (Último Suspiro y parecidos)
  [4630, 4010, 8010, 3137, 3302, 3135],              // penetración mágica
  [4632, 3102, 3814],                                // escudo contra hechizos
  [3077, 6698, 3074, 6631, 3748],                    // hidras
  [6660, 3068, 6664],                                // quemadura
  [3003, 3040, 3155, 6673, 3156, 2525, 3053],        // escudo de emergencia
  [3003, 3040, 3004, 3042, 3070, 2526, 3119, 3121],  // maná acumulable
  [3057, 3877, 2510, 3508, 6662, 3100, 3078],        // hoja encantada
  [3139, 3140], [3803, 6657], [3157, 2420, 2421]
];
const clash = (a, b) => Number(a) !== Number(b) && ITEM_GROUPS.some(g => g.includes(Number(a)) && g.includes(Number(b)));
// Quita repetidos y objetos que chocan con otro anterior de la lista (se queda el primero)
function legal(ids) { const out = []; for (const id of ids.map(Number)) if (!out.includes(id) && !out.some(x => clash(x, id))) out.push(id); return out; }
const slotsFor = (role) => role === 'BOTTOM' ? 7 : 6;
// Completa la build de un tirador con el 7.º objeto que mejor le queda
const EXTRA_ADC = { adc_crit: [3026, 3139, 6673], adc_onhit: [3026, 3085, 3139], adc_caster: [6333, 3814, 3156] };
function fillSlots(dd, ids, role, arch) {
  const out = legal(ids).slice(0, slotsFor(role));
  if (role === 'BOTTOM') for (const id of EXTRA_ADC[arch] || [3026, 3157, 3135, 3102, 3089]) { if (out.length >= 7) break; if (!out.includes(id) && !out.some(x => clash(x, id)) && validItem(dd, id)) out.push(id); }
  return out;
}

module.exports = { ITEM_GROUPS, clash, legal, remainingCost, slotsFor, fillSlots, build, archetype, ARCH_NAMES, validItem, isLegendary, isBoots, resolveRunes, resolveSpells, itemLite, shardLite, SHARD_NAMES, SHARD_ROWS, RUNES, SPELLS, ITEMS };
