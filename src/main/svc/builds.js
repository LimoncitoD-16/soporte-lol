// Servicios: builds
const { dd, lcu, builds, styles, coach, S, emit, champById } = require('./core');
const R = require('./registro');

// ------------- Builds -------------
function buildFor(champId, role, enemyIds = []) {
  const c = champById(champId);
  if (!c) throw new Error('Campeón no encontrado: ' + champId);
  const rolesKnown = require('../knowledge/champions').rolesOf(c);
  const r = role || rolesKnown[0] || 'MIDDLE';
  const enemies = enemyIds.map(champById).filter(Boolean);
  const b = builds.build(dd.state, c, r, enemies);
  b.possibleRoles = rolesKnown;
  return b;
}
// Rival de línea actual (si lo hay) para un campeón propio
function currentOpponent(champId, role, enemyIds = []) {
  const c = champById(champId); if (!c) return null;
  const r = role || require('../knowledge/champions').rolesOf(c)[0] || 'MIDDLE';
  if (S.lane && S.lane.opponent && (!S.lane.me || S.lane.me.id === c.id)) { const o = champById(S.lane.opponent.id); if (o && enemyIds.map(x => (champById(x) || {}).id).includes(o.id)) return o; }
  const pos = new Map(((S.champSelect && S.champSelect.theirTeam) || []).filter(p => p.champion).map(p => [p.champion.id, p.role]));
  return coach.guessOpponent(r, enemyIds.map(champById).filter(Boolean).map(e => ({ champion: e, position: pos.get(e.id) || '' })));
}
function counterFor(champId, role, enemyIds, oppId) {
  const c = champById(champId); if (!c) return null;
  const opp = oppId ? champById(oppId) : currentOpponent(champId, role, enemyIds);
  if (!opp || opp.id === c.id) return null;
  try { return require('../knowledge/counter').counterBuild(dd.state, buildFor(champId, role, enemyIds.length ? enemyIds : [opp.id]), c, opp); } catch (e) { require('../log').log('Build contra rival falló:', e.message); return null; }
}
// Build del overlay automática (la de "Contra tu rival" si ya se sabe quién es). Si TÚ elegiste una build para ese
// campeón, se respeta y no se cambia sola.
function setOverlayBuild(champId, role, enemyIds = [], { force = false } = {}) {
  const c = champById(champId); if (!c) return;
  if (S.overlayPinned && !force) {
    if (S.overlayPinned.champId === c.id) return;
    S.overlayPinned = null;            // cambiaste de campeón: vuelve lo automático
  }
  S._obArgs = { champId: c.id, role, enemyIds };
  try {
    const b = counterFor(c.id, role, enemyIds) || buildFor(c.id, role, enemyIds);
    const sig = JSON.stringify([b.champion.id, b.role, b.archetypeName, (b.core || []).map(x => x.id), b.runes && b.runes.keystone && b.runes.keystone.id]);
    if (sig === S._obSig) return;
    S._obSig = sig; S.overlayBuild = b; emit('overlayBuild', b);
  } catch (e) { console.error(e); }
}
function pinOverlayBuild(b) {
  if (!b || !b.champion) throw new Error('Build no válida.');
  S.overlayPinned = { champId: b.champion.id, at: Date.now() };
  S.overlayBuild = b; S._obSig = null; emit('overlayBuild', b);
  require('../log').log('Build del overlay fijada por ti:', b.champion.name, b.archetypeName || '');
  return true;
}
// Todo lo de la partida anterior se borra: rival, objetivo, build del overlay, jugadores…
function resetGameState(why) {
  const had = S.lane || S.overlayBuild || S.scout || S.overlayPinned;
  S.lane = null; S._laneFor = null; emit('lane', null);
  S.overlayPinned = null; S._obSig = null; S._obArgs = null;
  if (S.overlayBuild) { S.overlayBuild = null; emit('overlayBuild', null); }
  R.attachGoal();
  if (S._goalFor !== 'manual' && S.goal) { S.goal = null; S._goalFor = null; emit('goals', R.goalsInfo()); }
  S._skillSig = null; S._guide = null; S._csSig = null; S._autoImported = null;
  if (had) require('../log').log('Datos de la partida anterior borrados (' + why + ')');
}

// ------------- Estilos y Randomizer -------------
function styleBuild(champId, role, styleKey) {
  const c = champById(champId); if (!c) throw new Error('Campeón no encontrado: ' + champId);
  return styles.styleBuild(dd.state, c, role, styleKey);
}
// ------------- Opciones de build (al menos 3 por campeón) -------------
// 1) Recomendada · 2) Tu build (lo que tú compras con ese campeón, según tu historial)
// 3) La de los mejores (si ya hay partidas) · 4+) Los estilos que mejor le quedan al campeón
function myItemsFor(c, role) {
  const B = builds; const D = dd.state;
  let games = R.ownGames().filter(g => String(g.championId) === String(c.key) && (g.items || []).length);
  const inRole = games.filter(g => g.role === role); if (inRole.length >= 2) games = inRole;
  if (games.length < 2) return null;
  const cnt = {}; const boots = {}; const pos = {};
  for (const g of games) {
    (g.items || []).forEach((id, i) => {
      const it = D.items[String(id)]; if (!it) return;
      if (B.isBoots(it)) boots[id] = (boots[id] || 0) + 1;
      else if (B.isLegendary(it)) { cnt[id] = (cnt[id] || 0) + 1; pos[id] = (pos[id] || 0) + i; }
    });
  }
  const core = Object.keys(cnt).filter(id => cnt[id] >= 2 || games.length <= 3).sort((a, b) => cnt[b] - cnt[a] || pos[a] / cnt[a] - pos[b] / cnt[b]).slice(0, B.slotsFor(role) - 1);
  if (core.length < 2) return null;
  const boot = Object.keys(boots).sort((a, b) => boots[b] - boots[a])[0];
  const wins = games.filter(g => g.win).length;
  return { ids: B.legal(boot ? [core[0], boot, ...core.slice(1)] : core), games: games.length, wins };
}
function buildOptions(champId, role, enemyIds = [], vsId = null) {
  const c = champById(champId); if (!c) throw new Error('Campeón no encontrado: ' + champId);
  const r = role || require('../knowledge/champions').rolesOf(c)[0] || 'MIDDLE';
  const out = [];
  const rec = buildFor(champId, r, enemyIds);
  const sig = (b) => (b.core || []).filter(x => !(dd.state.items[String(x.id)] && builds.isBoots(dd.state.items[String(x.id)]))).slice(0, 4).map(x => x.id).sort().join(',');
  const push = (o) => { if (out.find(x => x.key !== 'contra' && sig(x.build) === sig(o.build) && sig(o.build))) return; out.push(o); };
  const ctr = counterFor(c.id, r, enemyIds, vsId);
  if (ctr) out.push({ key: 'contra', name: 'Contra ' + ctr.counter.opponent.name, sub: ctr.counter.reasons.length + ' ajustes para tu rival de línea', icon: 'shield', build: ctr, counter: ctr.counter.opponent });
  const same = (a, b) => JSON.stringify([a.start, a.core].map(l => (l || []).map(x => x.id))) === JSON.stringify([b.start, b.core].map(l => (l || []).map(x => x.id)));
  if (!ctr || !same(ctr, rec)) push({ key: 'rec', name: 'Recomendada', sub: (rec.archetypeName || 'Build base') + ' · verificada en el parche', icon: 'check', build: rec });
  // Tu build
  const mine = myItemsFor(c, r);
  if (mine) {
    const b = JSON.parse(JSON.stringify(rec));
    b.core = mine.ids.map(id => builds.itemLite(dd.state, id)).filter(Boolean);
    b.archetypeName = 'Tu build'; b.tips = [`Los objetos que más compras con ${c.name} en tus últimas ${mine.games} partidas (${Math.round(mine.wins / mine.games * 100)}% ganadas). Las runas y hechizos son los recomendados.`, ...(rec.tips || [])];
    push({ key: 'tuya', name: 'Tu build', sub: `Tus ${mine.games} partidas · ${Math.round(mine.wins / mine.games * 100)}% ganadas`, icon: 'user', build: b });
  }
  // La que más victorias te da, según tus objetos y resultados
  try {
    const w = R.bestBuildIds(c.id, r);
    if (w) {
      const b = JSON.parse(JSON.stringify(rec)); const slots = builds.slotsFor(r);
      const boots = b.core.find(x => builds.isBoots(dd.state.items[String(x.id)]));
      const ids = builds.legal([...w.ids, ...b.core.filter(x => x !== boots).map(x => x.id)]).slice(0, boots ? slots - 1 : slots);
      b.core = ids.map(id => builds.itemLite(dd.state, id)).filter(Boolean); if (boots) b.core.splice(1, 0, boots);
      b.archetypeName = 'La que más ganas';
      b.tips = [`Con ${w.pair.items.map(x => x.name).join(' + ')} ganaste ${w.pair.wins} de ${w.pair.games} partidas; tu promedio con ${c.name} es ${Math.round(w.wr * 100)}%.` + (w.pair.games < 5 ? ' Son pocas partidas: tómalo como una pista.' : ''), ...(rec.tips || [])];
      push({ key: 'ganadora', name: 'La que más ganas', sub: `${w.pair.wins} de ${w.pair.games} con ${w.pair.items.map(x => x.name).join(' + ')}`, icon: 'star', build: b });
    }
  } catch (e) { require('../log').log('Build por resultados:', e.message); }
  // Lo que usan los mejores
  try {
    const st = require('../store').get().settings;
    if (st.proStats !== false) { const p = R.META.proBuild(c, r); if (p && p.available && p.core && p.core.length) push({ key: 'pro', name: 'De los mejores', sub: `${p.stats.games} partidas de élite · ${p.stats.winrate}% ganadas`, icon: 'star', build: p }); }
  } catch { /* sin datos de los mejores */ }
  // Estilos que mejor le quedan
  for (const k of styles.suggestedStyles(c, r)) {
    if (out.length >= 6) break;
    try { const b = styles.styleBuild(dd.state, c, r, k); if (b.fit && b.fit.level === 'bajo') continue; push({ key: 'estilo:' + k, name: b.archetypeName.replace(/^Full /, ''), sub: 'Estilo ' + (b.fit && b.fit.level === 'alto' ? '· le queda muy bien' : '· alternativa'), icon: 'build', build: b }); } catch { /* estilo no disponible */ }
  }
  // Siempre al menos 3
  if (out.length < 3) for (const k of ['poder', 'critico', 'luchador', 'vida', 'aceleracion']) { if (out.length >= 3) break; try { const b = styles.styleBuild(dd.state, c, r, k); if (b.fit.level !== 'bajo') push({ key: 'estilo:' + k, name: b.archetypeName.replace(/^Full /, ''), sub: 'Estilo · alternativa', icon: 'build', build: b }); } catch { /* nada */ } }
  return out.map(o => ({ ...o, preview: { items: (o.build.core || []).slice(0, 4), keystone: o.build.runes && o.build.runes.keystone } }));
}
function randomRoll(opts) { return styles.randomRoll(dd.state, opts || {}); }

// ------------- Importar al cliente (un clic) -------------
function needLcu() { if (!S.lcu.connected) throw new Error('Abre el cliente de LoL e inicia sesión para importar.'); }

async function importRunes(b, { replace = false } = {}) {
  needLcu();
  const r = b.runes;
  let shards = (b.shards || []).map(x => x.id);
  // valida los fragmentos con los que acepta el cliente ahora mismo
  try {
    const st = await lcu.request('/lol-perks/v1/styles');
    const mods = ((st && st[0] && st[0].slots) || []).filter(x => x.type === 'kStatMod');
    if (mods.length === 3) shards = mods.map((m, i) => m.perks.includes(shards[i]) ? shards[i] : m.perks[0]);
  } catch { /* usa los propios */ }
  const ids = [r.keystone.id, ...r.primary.map(x => x.id), ...r.secondary.map(x => x.id), ...shards];
  const name = ('SL ' + b.champion.name + ' ' + (b.archetypeName || '')).slice(0, 25).trim();
  const pages = await lcu.request('/lol-perks/v1/pages');
  const inv = await lcu.request('/lol-perks/v1/inventory').catch(() => null);
  const editable = (pages || []).filter(p => p.isDeletable);
  const body = { name, primaryStyleId: r.primaryTree.id, subStyleId: r.secondaryTree.id, selectedPerkIds: ids, current: true };
  // 1) Si ya hay una página de Soporte LoL, se sobrescribe.
  // 2) Si no hay espacio para otra, se sobrescribe la página que tienes seleccionada (sin preguntar, como pediste).
  // 3) Si hay espacio, se crea una nueva.
  let replaced = null;
  const ours = editable.find(p => /^SL /.test(p.name));
  const full = inv && editable.length >= inv.ownedPageCount;
  const target = ours || (full ? (editable.find(p => p.current) || editable[0]) : null);
  if (full && !target) throw new Error('No tienes páginas de runas editables.');
  if (target) {
    if (!ours) replaced = target.name;
    try { await lcu.request('/lol-perks/v1/pages/' + target.id, 'PUT', { ...body, id: target.id, isEditable: true, isActive: true }); }
    catch { await lcu.request('/lol-perks/v1/pages/' + target.id, 'DELETE'); await lcu.request('/lol-perks/v1/pages', 'POST', body); }
    try { await lcu.request('/lol-perks/v1/currentpage', 'PUT', target.id); } catch { /* ya quedó activa */ }
  } else {
    await lcu.request('/lol-perks/v1/pages', 'POST', body);
  }
  return 'Runas importadas como "' + name + '"' + (replaced ? ' (no había espacio: reemplazó la página que tenías seleccionada, "' + replaced + '")' : '') + '.';
}

async function importSpells(b) {
  needLcu();
  if (S.lcu.phase !== 'ChampSelect') throw new Error('Los hechizos solo se pueden poner durante la selección de campeones.');
  const keys = (b.spells || []).map(sp => dd.state.spells[sp.id] && Number(dd.state.spells[sp.id].key)).filter(Boolean);
  if (keys.length < 2) throw new Error('Faltan hechizos válidos.');
  await lcu.request('/lol-champ-select/v1/session/my-selection', 'PATCH', { spell1Id: keys[0], spell2Id: keys[1] });
  return 'Hechizos puestos: ' + b.spells.map(x => x.name).join(' y ') + '. (Destello queda en la tecla ' + (b.spells[0].id === 'SummonerFlash' ? 'D' : 'F') + ').';
}

// Poner cualquier par de hechizos con un clic. Destello se queda en la tecla donde ya lo tienes (D o F).
async function setSpells({ a, b }) {
  needLcu();
  if (S.lcu.phase !== 'ChampSelect') throw new Error('Los hechizos solo se pueden poner durante la selección de campeones.');
  const sa = dd.state.spells[a]; const sb = dd.state.spells[b];
  if (!sa || !sb || a === b) throw new Error('Elige dos hechizos distintos.');
  let flashSlot = 1;
  try {
    const cs = await lcu.api.champSelect();
    const me = (cs.myTeam || []).find(p => p.cellId === cs.localPlayerCellId);
    if (me && Number(me.spell2Id) === 4) flashSlot = 2;
  } catch { /* usa D */ }
  let first = sa; let second = sb;
  if (sb.id === 'SummonerFlash' && flashSlot === 1) { first = sb; second = sa; }
  if (sa.id === 'SummonerFlash' && flashSlot === 2) { first = sb; second = sa; }
  await lcu.request('/lol-champ-select/v1/session/my-selection', 'PATCH', { spell1Id: Number(first.key), spell2Id: Number(second.key) });
  return 'Listo: ' + first.name + ' (D) y ' + second.name + ' (F).';
}

module.exports = { buildFor, currentOpponent, counterFor, setOverlayBuild, pinOverlayBuild, resetGameState, styleBuild, myItemsFor, buildOptions, randomRoll, needLcu, importRunes, importSpells, setSpells };
