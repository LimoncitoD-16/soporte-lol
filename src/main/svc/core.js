// Base compartida de los servicios: estado (S), eventos y utilidades de campeones.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const dd = require('../ddragon');
const lcu = require('../lcu');
const live = require('../liveclient');
const riot = require('../riotapi');
const A = require('../knowledge/analysis');
const builds = require('../knowledge/builds');
const TF = require('../knowledge/teamfight');
const draft = require('../knowledge/draft');
const styles = require('../knowledge/styles');
const skills = require('../knowledge/skills');
const coach = require('../coach');

let _emit = () => {};
function emit(...a) { return _emit(...a); }
function onEmit(fn) { _emit = fn; }

const S = {
  lcu: { connected: false, error: 'Buscando cliente…', phase: 'None', me: null },
  champSelect: null,      // { myTeam, theirTeam, bans, myChampion, myRole }
  lastBans: { my: [], their: [] },
  liveGame: null,         // datos de la partida en vivo
  timers: [],
  processedEvents: new Set(),
  liveGameId: null,
  overlayBuild: null,
  meta: { tiers: {} }
};

A.setChampLookup((k) => dd.state.byKey[String(k)]);

// ------------- Meta editable -------------
function loadMeta() {
  const f = path.join(app.getPath('userData'), 'meta.json');
  try { S.meta = JSON.parse(fs.readFileSync(f, 'utf8')); if (!S.meta.tiers) S.meta.tiers = {}; }
  catch {
    S.meta = { _ayuda: 'Pon aquí tiers de campeones para ajustar el draft. Valores: S, A, B, C. Usa el id de Data Dragon (ej. MonkeyKing = Wukong).', tiers: {} };
    try { fs.writeFileSync(f, JSON.stringify(S.meta, null, 2)); } catch { /* ignore */ }
  }
}
function metaPath() { return path.join(app.getPath('userData'), 'meta.json'); }

// ------------- Utilidades de campeones -------------
const champByKey = (k) => dd.state.byKey[String(k)];
const champById = (id) => dd.state.champions[id];
function champFromLiveName(p) {
  const raw = (p.rawChampionName || '').replace('game_character_displayname_', '');
  if (raw && dd.state.champions[raw]) return dd.state.champions[raw];
  const name = (p.championName || '').toLowerCase();
  return Object.values(dd.state.champions).find(c => c.name.toLowerCase() === name || c.id.toLowerCase() === name.replace(/[^a-z]/g, ''));
}
const lite = (c) => c ? { id: c.id, key: c.key, name: c.name, image: c.image.full } : null;


module.exports = { fs, path, app, dd, lcu, live, riot, A, builds, TF, draft, styles, skills, coach, S, emit, onEmit, loadMeta, metaPath, champByKey, champById, champFromLiveName, lite };
