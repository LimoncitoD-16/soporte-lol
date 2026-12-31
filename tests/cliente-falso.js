// Cliente de League of Legends simulado: misma forma de responder que el real (lockfile, HTTPS con contraseña,
// WebSocket de eventos y la API de partida en vivo en el puerto 2999). Sirve para probar la app sin abrir LoL.
const fs = require('fs'); const os = require('os'); const path = require('path'); const https = require('https');
const { execFileSync } = require('child_process');
const { WebSocketServer } = require('ws');

const ME = 'puuid-yo';
const TEAM = { mine: [['Renekton', 58, 'TOP'], ['LeeSin', 64, 'JUNGLE'], ['Ahri', 103, 'MIDDLE'], ['Jinx', 222, 'BOTTOM'], ['Nami', 267, 'UTILITY']], foe: [['Darius', 122, 'TOP'], ['Amumu', 32, 'JUNGLE'], ['Zed', 238, 'MIDDLE'], ['Caitlyn', 51, 'BOTTOM'], ['Leona', 89, 'UTILITY']] };
const POS = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MIDDLE', BOTTOM: 'BOTTOM', UTILITY: 'UTILITY' };

function cert(dir) {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' });
  return { key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) };
}

// Partida terminada con el formato del historial del cliente
function makeGame(id, { win = true, queueId = 420, minutes = 30, creation = Date.now() - 40 * 60000 } = {}) {
  const participants = []; const participantIdentities = [];
  [...TEAM.mine.map(x => [...x, 100]), ...TEAM.foe.map(x => [...x, 200])].forEach(([name, champ, role, teamId], i) => {
    const cs = { TOP: 210, JUNGLE: 30, MIDDLE: 220, BOTTOM: 240, UTILITY: 30 }[role]; const won = teamId === 100 ? win : !win;
    participants.push({ participantId: i + 1, teamId, championId: champ, spell1Id: 4, spell2Id: role === 'JUNGLE' ? 11 : role === 'TOP' ? 12 : 14, timeline: { lane: 'NONE', role: 'NONE' },
      stats: { win: won, kills: won ? 6 : 3, deaths: 4, assists: 7, totalMinionsKilled: cs, neutralMinionsKilled: role === 'JUNGLE' ? 150 : 4, visionScore: role === 'UTILITY' ? 60 : 20, totalDamageDealtToChampions: 20000, goldEarned: 12000, item0: 3071, item1: 3047, item2: 6610, item3: 0, item4: 0, item5: 0, item6: 3340, champLevel: 16 } });
    participantIdentities.push({ participantId: i + 1, player: { puuid: i === 0 ? ME : 'puuid-' + i, gameName: i === 0 ? 'Prueba' : 'Jugador' + i, tagLine: 'LAN' } });
  });
  return { gameId: id, queueId, gameCreation: creation, gameDuration: minutes * 60, gameMode: 'CLASSIC', mapId: 11, participants, participantIdentities };
}
function makeTimeline(minutes = 30) {
  const frames = []; for (let m = 0; m <= minutes; m++) { const pf = {}; for (let p = 1; p <= 10; p++) pf[p] = { participantId: p, totalGold: 500 + m * (p === 1 ? 380 : 400), minionsKilled: m * 7, jungleMinionsKilled: 0, level: Math.min(18, 1 + Math.floor(m / 2)), xp: m * 400 }; frames.push({ timestamp: m * 60000, participantFrames: pf, events: m === 8 ? [{ type: 'CHAMPION_KILL', timestamp: 480000, killerId: 6, victimId: 1, assistingParticipantIds: [] }] : [] }); }
  return { frames };
}

async function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-falso-')); const tls = cert(dir);
  const st = { phase: 'None', session: null, flow: null, live: null, games: {}, hits: {}, offline: false, listDelayed: true, pass: 'clave' };
  const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  const lcu = https.createServer(tls, (req, res) => {
    if (req.headers.authorization !== 'Basic ' + Buffer.from('riot:' + st.pass).toString('base64')) return json(res, 401, { message: 'clave' });
    const u = decodeURIComponent(req.url.split('?')[0]); st.hits[u] = (st.hits[u] || 0) + 1; let m;
    if (u === '/lol-summoner/v1/current-summoner') return json(res, 200, { gameName: 'Prueba', tagLine: 'LAN', puuid: ME, summonerLevel: 100, profileIconId: 1, summonerId: 1 });
    if (u === '/lol-gameflow/v1/gameflow-phase') return json(res, 200, st.phase);
    if (u === '/lol-gameflow/v1/session') return st.flow ? json(res, 200, st.flow) : json(res, 404, {});
    if (u === '/lol-champ-select/v1/session') return st.session ? json(res, 200, st.session) : json(res, 404, {});
    if (/^\/lol-ranked\/v1\/(current-ranked-stats|ranked-stats\/)/.test(u)) return json(res, 200, { queueMap: { RANKED_SOLO_5x5: { tier: 'GOLD', division: 'II', leaguePoints: 40, wins: 50, losses: 45 }, RANKED_FLEX_SR: { tier: 'SILVER', division: 'I', leaguePoints: 10, wins: 10, losses: 9 } } });
    if ((m = /^\/lol-summoner\/v2\/summoners\/puuid\/(.+)/.exec(u))) return json(res, 200, { puuid: m[1], gameName: 'Jugador', tagLine: 'LAN', summonerLevel: 120 });
    // La lista del historial llega atrasada, como pasa a veces en el cliente real
    if (/^\/lol-match-history\/v1\/products\/lol\/.+\/matches/.test(u)) return json(res, 200, { games: { games: st.listDelayed ? [] : Object.values(st.games) } });
    if ((m = /^\/lol-match-history\/v1\/games\/(\d+)/.exec(u))) return st.games[m[1]] ? json(res, 200, st.games[m[1]]) : json(res, 404, { message: 'aún no' });
    if ((m = /^\/lol-match-history\/v1\/game-timelines\/(\d+)/.exec(u))) return st.games[m[1]] ? json(res, 200, makeTimeline()) : json(res, 404, {});
    if (/champion-mastery/.test(u)) return json(res, 200, []);
    json(res, 404, { message: 'no existe' });
  });
  const wss = new WebSocketServer({ server: lcu, handleProtocols: () => 'wamp' });
  await new Promise(r => lcu.listen(0, '127.0.0.1', r));
  const live = https.createServer(tls, (req, res) => st.live ? json(res, 200, st.live()) : json(res, 404, {}));
  await new Promise((r, j) => { live.on('error', j); live.listen(2999, '127.0.0.1', r); });
  fs.writeFileSync(path.join(dir, 'lockfile'), `LeagueClient:1:${lcu.address().port}:${st.pass}:https`);

  const push = (uri, data) => { for (const c of wss.clients) c.send(JSON.stringify([8, 'OnJsonApiEvent' + uri.replace(/\//g, '_').replace(/^_/, '_'), { uri, eventType: 'Update', data }])); };
  return {
    dir, st, ME, makeGame,
    phase(p) { st.phase = p; push('/lol-gameflow/v1/gameflow-phase', p); },
    champSelect(s) { st.session = s; push('/lol-champ-select/v1/session', s); },
    // Selección con baneos que solo vienen en "actions" y con un baneo vacío (-1): así se congelaba el draft
    session({ gameId, bans = [], picks = {}, foes = [], stage = 'BAN_PICK', meLocked = false }) {
      const acts = [bans.map((c, i) => ({ id: i, actorCellId: i, type: 'ban', completed: true, championId: c })), [{ id: 50, actorCellId: 0, type: 'pick', completed: meLocked, isInProgress: !meLocked, championId: picks[0] || 0 }]];
      return { gameId, localPlayerCellId: 0, actions: acts, bans: { myTeamBans: [], theirTeamBans: [] }, timer: { phase: stage },
        myTeam: TEAM.mine.map(([, , r], i) => ({ cellId: i, championId: picks[i] || 0, championPickIntent: 0, assignedPosition: r.toLowerCase(), puuid: i ? 'puuid-' + i : ME })),
        theirTeam: TEAM.foe.map((x, i) => ({ cellId: 5 + i, championId: foes[i] || 0, assignedPosition: '' })) };
    },
    flow(gameId, queueId = 420) {
      const mk = (list, off, known) => list.map(([, champ, r], i) => ({ puuid: i + off === 0 ? ME : 'puuid-' + (i + off), championId: champ, selectedPosition: known ? POS[r] : '', gameName: 'Jugador' + (i + off), tagLine: 'LAN' }));
      st.flow = { gameData: { gameId, queue: { id: queueId }, teamOne: mk(TEAM.mine, 0, true), teamTwo: mk(TEAM.foe, 5, false), playerChampionSelections: [...TEAM.mine.map((x, i) => [x, i]), ...TEAM.foe.map((x, i) => [x, i + 5])].map(([x, i]) => ({ puuid: i ? 'puuid-' + i : ME, championId: x[1], spell1Id: 4, spell2Id: x[2] === 'JUNGLE' ? 11 : 12 })) } };
    },
    // Partida en vivo: el reloj avanza solo desde "base" segundos
    live(base, { gold = 500, events = [], items = [], cs = 0 } = {}) {
      const t0 = Date.now(); const clock = () => base === 0 ? 0 : base + (Date.now() - t0) / 1000;
      const pl = (list, team, off) => list.map(([id, , r], i) => ({ riotId: (i + off ? 'Jugador' + (i + off) : 'Prueba') + '#LAN', riotIdGameName: i + off ? 'Jugador' + (i + off) : 'Prueba', riotIdTagLine: 'LAN', summonerName: i + off ? 'Jugador' + (i + off) : 'Prueba', championName: id, rawChampionName: 'game_character_displayname_' + id, team, position: r, level: 6, isDead: false, respawnTimer: 0, scores: { kills: 1, deaths: 1, assists: 1, creepScore: i + off ? 40 : cs, wardScore: 3 }, items: (i + off ? [] : items).map(x => ({ itemID: x, displayName: 'x' })), summonerSpells: {} }));
      st.live = () => ({ activePlayer: { riotId: 'Prueba#LAN', summonerName: 'Prueba', currentGold: gold, level: 6, abilities: { Q: { abilityLevel: 3 }, W: { abilityLevel: 1 }, E: { abilityLevel: 1 }, R: { abilityLevel: 1 } } }, allPlayers: [...pl(TEAM.mine, 'ORDER', 0), ...pl(TEAM.foe, 'CHAOS', 5)], events: { Events: events }, gameData: { gameMode: 'CLASSIC', gameTime: clock(), mapNumber: 11 } });
    },
    noLive() { st.live = null; },
    close() { for (const c of wss.clients) c.terminate(); lcu.close(); live.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  };
}
module.exports = { start, makeGame, makeTimeline, ME, TEAM };
