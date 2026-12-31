// Conexión con el cliente de League of Legends (LCU). No necesita API key:
// el cliente abre una API local en tu PC y deja el puerto y la contraseña en el "lockfile"
// (y en la línea de comandos del proceso LeagueClientUx.exe). Es lo mismo que usan
// Porofessor, Blitz, U.GG, etc.
const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFile } = require('child_process');

const localAgent = new https.Agent({ rejectUnauthorized: false, keepAlive: true }); // certificado propio de Riot, solo 127.0.0.1

let creds = null;      // { port, password }
let leaguePath = '';
let lastError = 'Cliente de LoL no detectado';

function setLeaguePath(p) { leaguePath = p || ''; }

function parseLockfile(txt) {
  // name:pid:port:password:protocol
  const parts = txt.trim().split(':');
  if (parts.length < 5) return null;
  return { port: Number(parts[2]), password: parts[3], protocol: parts[4] };
}

function candidateDirs(extra) {
  const list = [];
  if (extra) list.push(extra);
  if (leaguePath) list.push(leaguePath);
  for (const d of ['C', 'D', 'E', 'F']) {
    list.push(`${d}:\\Riot Games\\League of Legends`);
    list.push(`${d}:\\Program Files\\Riot Games\\League of Legends`);
    list.push(`${d}:\\Juegos\\Riot Games\\League of Legends`);
    list.push(`${d}:\\Games\\Riot Games\\League of Legends`);
  }
  return list;
}

function fromProcess() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null);
    try { require('./log').log('Buscando el cliente con PowerShell (respaldo)'); } catch { /* */ }
    const cmd = "Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine";
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 8000 }, (err, stdout) => {
      if (err || !stdout) return resolve(null);
      const port = /--app-port=(\d+)/.exec(stdout);
      const token = /--remoting-auth-token=([\w-]+)/.exec(stdout);
      const dir = /--install-directory=("?)([^"]+?)\1(\s--|$)/.exec(stdout);
      if (port && token) resolve({ port: Number(port[1]), password: token[1], installDir: dir ? dir[2] : null });
      else resolve(null);
    });
  });
}

// Carpeta de LoL según la configuración del Riot Client (sin usar PowerShell)
function riotInstallDirs() {
  const out = [];
  try {
    const f = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Riot Games', 'Metadata', 'league_of_legends.live', 'league_of_legends.live.product_settings.yaml');
    const txt = fs.readFileSync(f, 'utf8');
    const m = /product_install_full_path:\s*"?([^"\r\n]+)"?/.exec(txt);
    if (m) out.push(m[1].trim());
  } catch { /* no existe */ }
  return out;
}

let psTried = 0; let psWait = 30000;
async function discover() {
  let known = false;
  // 1) lockfile en rutas conocidas (rápido y sin procesos externos)
  for (const dir of [...riotInstallDirs(), ...candidateDirs()]) {
    try {
      const txt = fs.readFileSync(path.join(dir, 'lockfile'), 'utf8');
      const c = parseLockfile(txt);
      if (c) return c;
    } catch { /* sigue buscando */ }
    // Si la carpeta de LoL existe pero no tiene lockfile, el cliente está cerrado: no hace falta buscar el proceso
    if (!known) try { known = fs.existsSync(path.join(dir, 'LeagueClient.exe')); } catch { /* nada */ }
  }
  if (known) return null;
  // 2) respaldo: línea de comandos del proceso (solo de vez en cuando)
  if (Date.now() - psTried > psWait) {
    psTried = Date.now(); psWait = Math.min(psWait * 2, 10 * 60000);
    const proc = await fromProcess();
    if (proc) { psWait = 30000; if (proc.installDir) leaguePath = leaguePath || proc.installDir; return proc; }
  }
  return null;
}

function rawRequest(method, endpoint, body) {
  return new Promise((resolve, reject) => {
    if (!creds) return reject(new Error('LCU no conectado'));
    const auth = Buffer.from('riot:' + creds.password).toString('base64');
    const payload = body ? JSON.stringify(body) : null;
    const req = https.request({
      host: '127.0.0.1', port: creds.port, path: endpoint, method, agent: localAgent, timeout: 6000,
      headers: { Authorization: 'Basic ' + auth, Accept: 'application/json', ...(payload ? { 'Content-Type': 'application/json' } : {}) }
    }, (res) => {
      let data = '';
      res.on('data', (d) => (data += d));
      res.on('end', () => {
        let json = null;
        try { json = data ? JSON.parse(data) : null; } catch { json = data; }
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(json);
        else { const e = new Error((json && json.message) || ('HTTP ' + res.statusCode)); e.status = res.statusCode; reject(e); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Tiempo de espera agotado')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function request(endpoint, method = 'GET', body) {
  if (!creds) await connect();
  try { return await rawRequest(method, endpoint, body); }
  catch (e) {
    if (e.code === 'ECONNREFUSED' || e.code === 'ECONNRESET') { creds = null; lastError = 'Se cerró el cliente de LoL'; }
    throw e;
  }
}

async function connect() {
  const c = await discover();
  if (!c) { creds = null; lastError = 'Cliente de LoL no detectado. Ábrelo e inicia sesión.'; return false; }
  creds = c;
  try { await rawRequest('GET', '/lol-summoner/v1/current-summoner'); lastError = null; return true; }
  catch (e) { lastError = 'Cliente detectado pero aún iniciando (' + e.message + ')'; return true; }
}

function status() { return { connected: !!creds && !lastError, error: lastError }; }

// --- Atajos de datos ---
const enc = encodeURIComponent;
const api = {
  currentSummoner: () => request('/lol-summoner/v1/current-summoner'),
  gameflowPhase: () => request('/lol-gameflow/v1/gameflow-phase'),
  gameflowSession: () => request('/lol-gameflow/v1/session'),
  champSelect: () => request('/lol-champ-select/v1/session'),
  currentRanked: () => request('/lol-ranked/v1/current-ranked-stats'),
  rankedByPuuid: (puuid) => request('/lol-ranked/v1/ranked-stats/' + enc(puuid)),
  matchList: (puuid, n = 20) => request(`/lol-match-history/v1/products/lol/${enc(puuid)}/matches?begIndex=0&endIndex=${n - 1}`),
  game: (gameId) => request('/lol-match-history/v1/games/' + enc(gameId)),
  localMastery: () => request('/lol-champion-mastery/v1/local-player/champion-mastery'),
  summonerByRiotId: (riotId) => request('/lol-summoner/v1/summoners?name=' + enc(riotId)),
  summonerByPuuid: (puuid) => request('/lol-summoner/v2/summoners/puuid/' + enc(puuid)),
  masteryTop: async (puuid, summonerId) => {
    const tries = [
      `/lol-champion-mastery/v1/${enc(puuid)}/champion-mastery/top?limit=5`,
      summonerId ? `/lol-collections/v1/inventories/${enc(summonerId)}/champion-mastery/top?limit=5` : null
    ].filter(Boolean);
    for (const t of tries) { try { const r = await request(t); if (r) return Array.isArray(r) ? r : (r.masteries || []); } catch { /* sigue */ } }
    return [];
  }
};

// ---- Eventos en tiempo real (WebSocket del cliente) ----
// El cliente avisa al instante cuando alguien elige, banea o cambia de campeón; así no hay que esperar al sondeo.
let ws = null; let wsKey = null; let wsTimer = null; const wsSubs = {};
function onEvent(uri, fn) { wsSubs[uri] = fn; }
function ensureSocket() {
  if (!creds) return;
  const key = creds.port + ':' + creds.password;
  if (ws && wsKey === key && (ws.readyState === 0 || ws.readyState === 1)) return;
  try { if (ws) ws.terminate(); } catch { /* nada */ }
  wsKey = key;
  try {
    const WebSocket = require('ws');
    ws = new WebSocket(`wss://127.0.0.1:${creds.port}/`, 'wamp', { rejectUnauthorized: false, headers: { Authorization: 'Basic ' + Buffer.from('riot:' + creds.password).toString('base64') } });
    ws.on('open', () => { for (const ev of ['OnJsonApiEvent_lol-champ-select_v1_session', 'OnJsonApiEvent_lol-gameflow_v1_gameflow-phase']) ws.send(JSON.stringify([5, ev])); });
    ws.on('message', (buf) => {
      let m; try { m = JSON.parse(buf.toString()); } catch { return; }
      if (!Array.isArray(m) || m[0] !== 8 || !m[2]) return;
      const fn = wsSubs[m[2].uri]; if (fn) { try { fn(m[2].data, m[2].eventType); } catch { /* nada */ } }
    });
    ws.on('close', () => { ws = null; clearTimeout(wsTimer); wsTimer = setTimeout(ensureSocket, 3000); });
    ws.on('error', () => { /* se reintenta al cerrar */ });
  } catch { ws = null; }
}
function socketOk() { return !!(ws && ws.readyState === 1); }

module.exports = { connect, status, request, api, setLeaguePath, parseLockfile, onEvent, ensureSocket, socketOk };
