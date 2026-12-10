// Datos oficiales de Riot (Data Dragon): parche, campeones, ítems, runas y hechizos.
// Se consulta el parche más reciente en cada arranque y una vez al día; se guarda copia local
// para que la app funcione aunque no haya internet.
const fs = require('fs');
const path = require('path');
const { app, net } = require('electron');

const CDN = 'https://ddragon.leagueoflegends.com';
let state = { version: null, lang: 'es_MX', champions: {}, byKey: {}, items: {}, runes: [], runeById: {}, spells: {}, spellByKey: {}, loadedAt: 0, source: 'none', error: null };

function cacheDir() { return path.join(app.getPath('userData'), 'ddragon'); }

async function getJSON(url) {
  const res = await net.fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' en ' + url);
  return res.json();
}

function readCache() {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(cacheDir(), 'meta.json'), 'utf8'));
    const dir = path.join(cacheDir(), meta.version + '_' + meta.lang);
    const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    return { version: meta.version, lang: meta.lang, champion: read('champion.json'), item: read('item.json'), runes: read('runesReforged.json'), summoner: read('summoner.json') };
  } catch { return null; }
}

function writeCache(bundle) {
  try {
    const dir = path.join(cacheDir(), bundle.version + '_' + bundle.lang);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'champion.json'), JSON.stringify(bundle.champion));
    fs.writeFileSync(path.join(dir, 'item.json'), JSON.stringify(bundle.item));
    fs.writeFileSync(path.join(dir, 'runesReforged.json'), JSON.stringify(bundle.runes));
    fs.writeFileSync(path.join(dir, 'summoner.json'), JSON.stringify(bundle.summoner));
    fs.writeFileSync(path.join(cacheDir(), 'meta.json'), JSON.stringify({ version: bundle.version, lang: bundle.lang, savedAt: Date.now() }));
  } catch (e) { console.error('cache ddragon', e); }
}

function apply(bundle, source) {
  const champions = bundle.champion.data || {};
  const byKey = {};
  for (const c of Object.values(champions)) byKey[c.key] = c;
  const runeById = {};
  for (const tree of bundle.runes) {
    runeById[tree.id] = { ...tree, isTree: true };
    tree.slots.forEach((slot, si) => slot.runes.forEach(r => { runeById[r.id] = { ...r, treeId: tree.id, slot: si }; }));
  }
  const spells = bundle.summoner.data || {};
  const spellByKey = {};
  for (const s of Object.values(spells)) spellByKey[s.key] = s;
  state = {
    version: bundle.version, lang: bundle.lang, champions, byKey,
    items: bundle.item.data || {}, runes: bundle.runes, runeById, spells, spellByKey,
    loadedAt: Date.now(), source, error: null
  };
}

async function refresh(lang = 'es_MX') {
  try {
    const versions = await getJSON(CDN + '/api/versions.json');
    const version = versions[0];
    const cached = readCache();
    if (cached && cached.version === version && cached.lang === lang) {
      apply(cached, 'cache-al-día');
      return summary();
    }
    const base = `${CDN}/cdn/${version}/data/${lang}`;
    const [champion, item, runes, summoner] = await Promise.all([
      getJSON(base + '/champion.json'), getJSON(base + '/item.json'),
      getJSON(base + '/runesReforged.json'), getJSON(base + '/summoner.json')
    ]);
    const bundle = { version, lang, champion, item, runes, summoner };
    writeCache(bundle);
    apply(bundle, 'internet');
  } catch (e) {
    const cached = readCache();
    if (cached) { apply(cached, 'cache-sin-conexión'); state.error = 'Sin conexión con Data Dragon, usando datos guardados del parche ' + cached.version; }
    else state.error = 'No se pudo descargar Data Dragon (' + e.message + '). Revisa tu conexión.';
  }
  return summary();
}

function summary() {
  return { version: state.version, lang: state.lang, source: state.source, error: state.error, loadedAt: state.loadedAt, champions: Object.keys(state.champions).length, items: Object.keys(state.items).length };
}

// Datos ligeros para la interfaz
function clientData() {
  const { rolesOf } = require('./knowledge/champions');
  const champs = Object.values(state.champions).map(c => ({ id: c.id, key: c.key, name: c.name, title: c.title, tags: c.tags, info: c.info, partype: c.partype, image: c.image.full, roles: rolesOf(c) }));
  champs.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const items = {};
  for (const [id, it] of Object.entries(state.items)) items[id] = { name: it.name, gold: it.gold && it.gold.total, image: it.image.full, plaintext: it.plaintext, tags: it.tags, from: it.from };
  const spells = {};
  for (const s of Object.values(state.spells)) spells[s.id] = { id: s.id, key: s.key, name: s.name, cooldown: s.cooldown && s.cooldown[0], image: s.image.full, modes: s.modes };
  const runes = state.runes.map(t => ({ id: t.id, key: t.key, name: t.name, icon: t.icon, slots: t.slots.map(s => s.runes.map(r => ({ id: r.id, name: r.name, icon: r.icon, shortDesc: r.shortDesc }))) }));
  return { ...summary(), champs, items, spells, runes, cdn: CDN };
}

// Detalle de un campeón (habilidades). Se descarga una vez por parche y se guarda.
const detailCache = {};
async function champDetail(id) {
  const key = state.version + '_' + state.lang + '_' + id;
  if (detailCache[key]) return detailCache[key];
  const dir = path.join(cacheDir(), state.version + '_' + state.lang, 'champion');
  const f = path.join(dir, id + '.json');
  try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); detailCache[key] = d; return d; } catch { /* descarga */ }
  try {
    const j = await getJSON(`${CDN}/cdn/${state.version}/data/${state.lang}/champion/${id}.json`);
    const d = j.data[id];
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d));
    detailCache[key] = d; return d;
  } catch { return null; }
}

module.exports = { champDetail, refresh, summary, clientData, get state() { return state; }, CDN };
