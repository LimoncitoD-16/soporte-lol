// Almacenamiento simple en JSON dentro de la carpeta de datos del usuario.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = {
  settings: {
    shortcuts: {
      toggleOverlay: 'Control+Shift+L',
      toggleClickThrough: 'Control+Shift+X'
    },
    overlay: { x: null, y: null, width: 340, height: 560, opacity: 0.94, clickThrough: false, visible: false },
    sound: true,
    volume: 0.5,
    riotId: '',
    apiKey: '',
    platform: 'la1',      // servidor (LAN = la1, LAS = la2, NA = na1...)
    region: 'americas',   // ruta regional para account-v1 y match-v5
    leaguePath: '',       // ruta manual a la carpeta de LoL (opcional)
    role: 'MIDDLE',
    autoTimers: true,
    closeToTray: false,
    shortcutsCustom: false,
    autoImport: false,
    reminders: { wards: true, objectives: true, gold: true, level6: true, enemyItems: true, sound: true },
    perfMode: 'auto',
    overlayStyle: 'nuevo',
    autoAccept: true,
    autoAcceptDelay: 2,
    voice: { on: false, objectives: true, spells: true, fed: true, death: true, reminders: false, rate: 1, volume: 1, voiceName: '' },
    tilt: { on: true, losses: 3 },
    proStats: true,
    goals: { on: false },
    pool: { on: false, roles: [] },
    laneTips: true,
    loadingScreen: true,
    loadingLayout: { top: 37.5, bottom: 86, width: 75, gap: 2.1 },
    loadingCapture: true,
    onboarded: false,
    overlayLayout: { size: 'normal', sections: { rival: true, goal: true, fight: true, scout: true, draft: true, champ: true, runes: true, build: true, buy: true, skill: true, notes: true, timers: true, quick: true } },
    autoStart: true,
    openWithLol: 'ventana',
    favorites: {},
    postGame: true,
    updateRepo: 'LimoncitoD-16/soporte-lol',
    autoCheckUpdates: true,
    lang: 'es_MX'
  },
  notes: [],
  manualMatches: [],
  history: {},
  matchupNotes: [],
  lastSummaryId: null,
  quickNote: '',
  goalHist: []
};

let file;
let data;

function load() {
  file = path.join(app.getPath('userData'), 'soporte-lol-data.json');
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    data = deepMerge(structuredClone(DEFAULTS), raw);
    if (!data.settings._closeV2) { data.settings.closeToTray = false; data.settings._closeV2 = true; }
    if (!data.settings.updateRepo) data.settings.updateRepo = DEFAULTS.settings.updateRepo;  // actualizaciones desde GitHub
    // Posición de la pantalla de carga: los valores originales de antes se cambian por los medidos en una pantalla real
    { const l = data.settings.loadingLayout; if (!l || (l.top === 27 && l.bottom === 73.5 && l.width === 82 && l.gap === 1.3)) data.settings.loadingLayout = { ...DEFAULTS.settings.loadingLayout }; }
  } catch {
    data = structuredClone(DEFAULTS);
  }
  return data;
}

function deepMerge(base, extra) {
  for (const k of Object.keys(extra || {})) {
    if (extra[k] && typeof extra[k] === 'object' && !Array.isArray(extra[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      deepMerge(base[k], extra[k]);
    } else {
      base[k] = extra[k];
    }
  }
  return base;
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2));
      fs.renameSync(file + '.tmp', file);
    } catch (e) { console.error('No se pudo guardar', e); }
  }, 150);
}

function get() { return data; }
function setSettings(patch) { deepMerge(data.settings, patch); save(); return data.settings; }

module.exports = { load, get, save, setSettings, DEFAULTS };
