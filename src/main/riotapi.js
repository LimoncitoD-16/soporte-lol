// API web oficial de Riot. OPCIONAL: solo se usa si pones una API key en Ajustes,
// para buscar jugadores con los que no estás en partida. Sin key la app usa el cliente local.
const { net } = require('electron');

let cfg = { apiKey: '', platform: 'la1', region: 'americas' };
function configure(c) { cfg = { ...cfg, ...c }; }
function hasKey() { return !!(cfg.apiKey && cfg.apiKey.trim()); }

// Límite de una dev key: 20 peticiones/segundo y 100 cada 2 minutos.
const stamps = [];
async function throttle() {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] > 120000) stamps.shift();
    const lastSec = stamps.filter(t => now - t < 1000).length;
    if (stamps.length < 95 && lastSec < 18) { stamps.push(now); return; }
    await new Promise(r => setTimeout(r, 400));
  }
}

class RiotError extends Error { constructor(msg, status, extra) { super(msg); this.status = status; Object.assign(this, extra || {}); } }

function explain(status, retryAfter) {
  switch (status) {
    case 400: return 'Petición inválida. Revisa el Riot ID (formato nombre#tag).';
    case 401: return 'No se envió la API key.';
    case 403: return 'La API key es inválida o caducó. Las keys de desarrollo duran 24 h: genera otra en developer.riotgames.com y pégala en Ajustes.';
    case 404: return 'No encontrado. Revisa el nombre, el tag y el servidor elegido.';
    case 429: return 'Demasiadas peticiones a Riot. Espera ' + (retryAfter || 'unos') + ' segundos.';
    case 500: case 502: case 503: case 504: return 'Los servidores de Riot no responden ahora. Intenta en un momento.';
    default: return 'Error de Riot (' + status + ').';
  }
}

async function call(host, path, { allow404 = false } = {}) {
  if (!hasKey()) throw new RiotError('No hay API key configurada.', 0, { noKey: true });
  await throttle();
  let res;
  try {
    res = await net.fetch(`https://${host}.api.riotgames.com${path}`, { headers: { 'X-Riot-Token': cfg.apiKey.trim() } });
  } catch (e) { throw new RiotError('Sin conexión con la API de Riot: ' + e.message, -1); }
  if (res.status === 404 && allow404) return null;
  if (!res.ok) {
    const ra = res.headers.get('retry-after');
    throw new RiotError(explain(res.status, ra), res.status, { retryAfter: ra });
  }
  return res.json();
}

const P = () => cfg.platform; const R = () => cfg.region;
const enc = encodeURIComponent;

const api = {
  accountByRiotId: (name, tag) => call(R(), `/riot/account/v1/accounts/by-riot-id/${enc(name)}/${enc(tag)}`),
  accountByPuuid: (puuid) => call(R(), `/riot/account/v1/accounts/by-puuid/${enc(puuid)}`),
  summonerByPuuid: (puuid) => call(P(), `/lol/summoner/v4/summoners/by-puuid/${enc(puuid)}`),
  leagueByPuuid: (puuid) => call(P(), `/lol/league/v4/entries/by-puuid/${enc(puuid)}`),
  masteryTop: (puuid, n = 5) => call(P(), `/lol/champion-mastery/v4/champion-masteries/by-puuid/${enc(puuid)}/top?count=${n}`),
  matchIds: (puuid, n = 10) => call(R(), `/lol/match/v5/matches/by-puuid/${enc(puuid)}/ids?start=0&count=${n}`),
  match: (id) => call(R(), `/lol/match/v5/matches/${enc(id)}`),
  challengerLeague: (queue = 'RANKED_SOLO_5x5') => call(P(), `/lol/league/v4/challengerleagues/by-queue/${enc(queue)}`),
  activeGame: (puuid) => call(P(), `/lol/spectator/v5/active-games/by-summoner/${enc(puuid)}`, { allow404: true })
};

module.exports = { configure, hasKey, api, RiotError };
