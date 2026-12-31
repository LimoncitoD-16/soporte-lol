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
    reminders: { wards: true, objectives: true, gold: true, sound: true },
    perfMode: 'auto',
    overlayStyle: 'nuevo',
    autoAccept: true,
    autoAcceptDelay: 2,
    voice: { on: false, objectives: true, fed: true, death: true, reminders: false, rate: 1, volume: 1, voiceName: '' },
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
  goalHist: [],
  pending: {}
};

let file;
let data;

function load() {
  file = path.join(app.getPath('userData'), 'soporte-lol-data.json');
  try {
    const raw = readData();
    if (!raw) throw new Error('sin datos');
    data = deepMerge(structuredClone(DEFAULTS), raw);
    if (!data.settings._closeV2) { data.settings.closeToTray = false; data.settings._closeV2 = true; }
    if (!data.settings.updateRepo) data.settings.updateRepo = DEFAULTS.settings.updateRepo;  // actualizaciones desde GitHub
    // Posición de la pantalla de carga: los valores originales de antes se cambian por los medidos en una pantalla real
    { const l = data.settings.loadingLayout; if (!l || (l.top === 27 && l.bottom === 73.5 && l.width === 82 && l.gap === 1.3)) data.settings.loadingLayout = { ...DEFAULTS.settings.loadingLayout }; }
  } catch {
    data = structuredClone(DEFAULTS);
  }
  backupDaily();
  return data;
}

// ---- Respaldos: una copia por día (las últimas 7) en la carpeta "respaldos" ----
function backupDir() { return path.join(path.dirname(file), 'respaldos'); }
function backups() { try { return fs.readdirSync(backupDir()).filter(f => /^datos-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse(); } catch { return []; } }
const valid = (raw) => raw && typeof raw === 'object' && raw.settings && typeof raw.settings === 'object';
let restored = null;
// Lee tus datos; si el archivo está dañado, lo aparta (no lo borra) y recupera la copia más reciente que sirva
function readData() {
  const L = require('./log');
  if (!fs.existsSync(file) && !backups().length) return null;                 // primera vez
  try { const raw = JSON.parse(fs.readFileSync(file, 'utf8')); if (valid(raw)) return raw; } catch (e) { L.log('Datos dañados o ausentes:', e.message); }
  try { if (fs.existsSync(file)) fs.renameSync(file, file.replace(/\.json$/, '.danado-' + Date.now() + '.json')); } catch { /* nada */ }
  for (const f of backups()) { try { const raw = JSON.parse(fs.readFileSync(path.join(backupDir(), f), 'utf8')); if (valid(raw)) { restored = f; L.log('Datos recuperados del respaldo', f); return raw; } } catch { /* prueba el anterior */ } }
  return null;
}
function backupDaily() {
  try {
    if (!data || !fs.existsSync(file) && !restored) return;
    const d = new Date(); const day = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const dest = path.join(backupDir(), 'datos-' + day + '.json');
    if (fs.existsSync(dest)) return;
    fs.mkdirSync(backupDir(), { recursive: true });
    const safe = structuredClone(data); if (safe.settings) safe.settings.apiKey = '';   // la API key no se copia
    fs.writeFileSync(dest + '.tmp', JSON.stringify(safe)); fs.renameSync(dest + '.tmp', dest);
    for (const f of backups().slice(7)) fs.unlinkSync(path.join(backupDir(), f));
  } catch (e) { require('./log').log('Respaldo no guardado:', e.message); }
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
  saveTimer = setTimeout(flush, 150);
}
function flush() {
  clearTimeout(saveTimer); if (!data || !file) return;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2));
    fs.renameSync(file + '.tmp', file);
  } catch (e) { require('./log').log('No se pudo guardar:', e.message); }
}

function get() { return data; }
function setSettings(patch) { deepMerge(data.settings, patch); save(); return data.settings; }

module.exports = { load, get, save, flush, backups, backupDir, backupDaily, restoredFrom: () => restored, setSettings, DEFAULTS };
