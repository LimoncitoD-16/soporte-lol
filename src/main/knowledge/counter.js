// Build "Contra tu rival de línea": parte de la build recomendada y la ajusta al campeón que tienes enfrente
// (tipo de daño, curación, si es tanque, si te pega desde lejos o si tiene mucho control).
const C = require('./champions');
const B = require('./builds');

const ROLE_SAFE_BOOTS = new Set(['TOP', 'JUNGLE', 'MIDDLE', 'UTILITY']);

function kindOf(base, me) {
  const a = base.archetype || '';
  if (/tank/.test(a)) return 'tank';
  if (/enchanter|mage_support/.test(a)) return 'enchanter';
  if (/adc_/.test(a) || base.role === 'BOTTOM') return 'adc';
  if (C.damageType(me) === 'AP' || /mage|ap_/.test(a)) return 'ap';
  if (/assassin/.test(a)) return 'ad_assassin';
  return 'fighter';
}

function counterBuild(dd, base, me, opp) {
  if (!base || !me || !opp) return null;
  const b = JSON.parse(JSON.stringify(base));
  const kind = kindOf(base, me);
  const oppAP = C.damageType(opp) === 'AP';
  const oppHeals = C.has('heal', opp);
  const oppTank = C.isFrontline(opp);
  const oppCC = C.has('hardcc', opp);
  const oppRanged = C.isRanged(opp); const meRanged = C.isRanged(me);
  const reasons = [];
  const ok = (id) => B.validItem(dd, id) && dd.items[String(id)];
  const isBootsId = (id) => { const it = dd.items[String(id)]; return !!(it && B.isBoots(it)); };
  const have = new Set(b.core.map(x => x.id));

  // 1) Botas según su daño
  if (ROLE_SAFE_BOOTS.has(b.role) && kind !== 'adc') {
    let want = null; let why = '';
    if ((kind === 'tank' || kind === 'fighter') && !oppAP) { want = 3047; why = `Botas de acero: ${opp.name} pega con daño físico y ataques básicos.`; }
    else if ((kind === 'tank' || kind === 'fighter') && oppAP) { want = 3111; why = `Botas de mercurio: ${opp.name} hace daño mágico${oppCC ? ' y tiene control' : ''}.`; }
    else if (oppAP && oppCC) { want = 3111; why = `Botas de mercurio: el control de ${opp.name} es lo que te mata en línea.`; }
    if (want && ok(want) && !have.has(want)) {
      const i = b.core.findIndex(x => isBootsId(x.id));
      if (i >= 0) { b.core[i] = B.itemLite(dd, want); have.add(want); reasons.push(why); }
    }
  }

  // 2) Objetos de respuesta (se meten como 3.º y 4.º objeto, no al principio: primero tu poder)
  const add = []; const keep = [];
  // Si el objeto ya está en la build, solo se adelanta (3.er objeto); si no, se mete.
  const pick = (ids, why) => {
    const id = ids.find(x => ok(x) && !add.includes(x)); if (!id) return;
    const name = dd.items[String(id)].name;
    if (have.has(id)) {
      const rest = b.core.filter(x => !isBootsId(x.id)); const at = rest.findIndex(x => x.id === id);
      if (at > 2) { add.push(id); b.core = b.core.filter(x => x.id !== id); have.delete(id); reasons.push(why.replace('{item}', name + ' antes de lo normal')); }
      else keep.push(`${name} ya va entre tus primeros objetos: es justo lo que necesitas contra ${opp.name}.`);
      return;
    }
    add.push(id); reasons.push(why.replace('{item}', name));
  };
  if (kind !== 'enchanter') {
    if (oppHeals) {
      if (kind === 'ap') pick([3165, 3916], `{item}: ${opp.name} se cura mucho; cómpralo en cuanto empiecen los intercambios largos.`);
      else if (kind === 'tank') pick([3075, 3076], `{item}: reduce la curación de ${opp.name} y castiga sus ataques.`);
      else if (kind === 'adc') pick([3033, 3123], `{item}: ${opp.name} se cura mucho; la antisanación gana los intercambios largos.`);
      else pick([6609, 3033, 3123], `{item}: ${opp.name} se cura mucho; con antisanación ganas las peleas largas.`);
    }
    if (oppTank) {
      if (kind === 'ap') pick([6653, 3135], `{item}: ${opp.name} tiene mucha vida y resistencias; el daño por % de vida lo derrite.`);
      else if (kind === 'adc') pick([3036, 6694], `{item}: ${opp.name} es tanque; sin penetración no le bajas vida.`);
      else if (kind !== 'tank') pick([3071, 6694, 3036], `{item}: ${opp.name} es resistente; la reducción de armadura es clave.`);
    }
    // Defensivo contra su tipo de daño
    if (kind === 'ap') pick(oppAP ? [3102, 4628] : [3157], oppAP ? `{item}: bloquea el combo mágico de ${opp.name}.` : `{item}: el Zhonya te salva de los all-in físicos de ${opp.name}.`);
    else if (kind === 'tank') pick(oppAP ? [4401, 3065, 2504] : [3143, 3110, 3075], `{item}: resistencias contra el daño ${oppAP ? 'mágico' : 'físico'} de ${opp.name}.`);
    else if (kind === 'adc') pick(oppAP ? [3156, 3139] : [3026, 6333], `{item}: te da aguante contra el daño ${oppAP ? 'mágico' : 'físico'} de ${opp.name}.`);
    else if (kind === 'ad_assassin') pick(oppAP ? [3814, 3156] : [3814, 6333], `{item}: te protege del ${oppAP ? 'combo mágico' : 'daño'} de ${opp.name} mientras entras.`);
    else pick(oppAP ? [3156, 3091, 2504] : [6333, 3053, 3026], `{item}: aguante contra el daño ${oppAP ? 'mágico' : 'físico'} de ${opp.name}.`);
  } else {
    // Soporte encantador: solo un ajuste defensivo útil para su equipo
    if (oppHeals) pick([3916, 3165], `{item}: corta la curación de ${opp.name}.`);
    if (oppAP && oppCC) pick([3222], `{item}: limpia el control de ${opp.name} sobre tu tirador.`);
  }
  if (add.length) {
    const boots = b.core.filter(x => isBootsId(x.id));
    let rest = b.core.filter(x => !isBootsId(x.id));
    const at = Math.min(2, rest.length);
    const adds = B.legal(add);
    // lo que se agrega contra el rival manda: sale de la build lo que choque con eso
    rest = [...rest.slice(0, at), ...adds.map(id => B.itemLite(dd, id)), ...rest.slice(at)].filter(x => adds.includes(x.id) || !adds.some(a => B.clash(a, x.id)));
    if (rest.length < B.slotsFor(b.role) - boots.length) { const more = B.fillSlots(dd, rest.map(x => x.id), b.role, b.archetype); rest = B.legal([...more, ...(b.situational || []).flatMap(s => s.items.map(x => x.id)), 3026, 3065]).filter(id => !isBootsId(id)).map(id => B.itemLite(dd, id)).filter(Boolean); }
    const maxRest = B.slotsFor(b.role) - boots.length;
    rest = rest.slice(0, maxRest);
    // las botas vuelven a su lugar original (2.º objeto normalmente)
    const bi = base.core.findIndex(x => isBootsId(x.id));
    b.core = rest.slice();
    if (boots.length) b.core.splice(Math.min(bi < 0 ? 1 : bi, b.core.length), 0, boots[0]);
    b.core = b.core.slice(0, B.slotsFor(b.role));
  }

  // 3) Inicio: cuerpo a cuerpo contra alguien que pega de lejos → Escudo de Doran
  if (!meRanged && oppRanged && ['TOP', 'MIDDLE'].includes(b.role) && ok(1054) && b.start.some(x => [1055, 1056].includes(x.id))) {
    b.start = b.start.map(x => [1055, 1056].includes(x.id) ? B.itemLite(dd, 1054) : x);
    reasons.push(`Escudo de Doran al inicio: ${opp.name} te va a pegar desde lejos; aguantas mejor la línea.`);
  }
  // 4) Runas y hechizos: opcionales (se ofrecen, no se cambian solos)
  const alt = {};
  try { const r = altRunes(dd, base, me, opp, kind); if (r) alt.runes = r; } catch { /* opcional */ }
  try { const sp = altSpells(dd, base, me, opp, kind); if (sp) alt.spells = sp; } catch { /* opcional */ }
  if (!reasons.length && !keep.length && !alt.runes && !alt.spells) return null;
  reasons.push(...keep);
  b.archetypeName = 'Contra ' + opp.name;
  b.counter = { opponent: { id: opp.id, name: opp.name, image: opp.image.full }, reasons, alt };
  b.tips = [...reasons, ...(base.tips || [])].slice(0, 7);
  return b;
}

// Runas secundarias de Valor según cómo te hace daño el rival (fila 1-3 del árbol, dos filas distintas)
const RESOLVE = 8400;
function altRunes(dd, base, me, opp, kind) {
  const r = base.runes; if (!r || r.primaryTree.id === RESOLVE) return null;
  const burst = (opp.tags || []).includes('Assassin');
  const poke = C.has('poke', opp) || (C.isRanged(opp) && !C.isRanged(me));
  let pick = null; let why = '';
  if (burst) { pick = [8473, 8451]; why = `Coraza Ósea + Crecimiento Excesivo: aguantas mejor el combo de ${opp.name}.`; }
  else if (poke) { pick = [8444, 8453]; why = `Segundo Aire + Revitalizar: recuperas la vida que te quita ${opp.name} de lejos.`; }
  else if (C.has('hardcc', opp)) { pick = [8429, 8242]; why = `Acondicionamiento + Inquebrantable: menos control y más resistencias contra ${opp.name}.`; }
  else if (kind === 'tank' || kind === 'fighter') { pick = [8444, 8451]; why = `Segundo Aire + Crecimiento Excesivo: ganas los intercambios largos contra ${opp.name}.`; }
  if (!pick) return null;
  if (r.secondaryTree.id === RESOLVE && r.secondary.map(x => x.id).sort().join() === pick.slice().sort().join()) return null;
  const page = [r.primaryTree.id, r.keystone.id, ...r.primary.map(x => x.id), RESOLVE, ...pick];
  const runes = B.resolveRunes(dd, page);
  return { runes, why };
}
// Hechizos: se conserva Destello (y Castigo en jungla); se cambia el otro según el rival
function altSpells(dd, base, me, opp, kind) {
  if (base.role === 'JUNGLE') return null;
  const cur = (base.spells || []).map(s => s.id);
  let want = null; let why = '';
  if ((opp.tags || []).includes('Assassin') && kind !== 'tank') { want = 'SummonerExhaust'; why = `Extenuación: le cortas el combo a ${opp.name}.`; }
  else if (base.role === 'BOTTOM' && C.has('hardcc', opp)) { want = 'SummonerBoost'; why = `Purificación: te quitas el control de ${opp.name}.`; }
  else if (C.has('heal', opp) && !C.isRanged(me) && ['TOP', 'MIDDLE'].includes(base.role)) { want = 'SummonerDot'; why = `Ignición: le cortas la curación a ${opp.name} desde el nivel 1.`; }
  if (!want || cur.includes(want) || !dd.spells[want]) return null;
  const keep = cur.find(x => x === 'SummonerFlash') || cur[0];
  const spells = B.resolveSpells(dd, [keep, want]);
  return { spells, why };
}

module.exports = { counterBuild };
