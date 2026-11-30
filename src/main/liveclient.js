// API oficial de partida en vivo (Live Client Data API). Solo funciona mientras juegas,
// en https://127.0.0.1:2999. No necesita API key.
const https = require('https');
const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });

function get(endpoint) {
  return new Promise((resolve, reject) => {
    const req = https.request({ host: '127.0.0.1', port: 2999, path: '/liveclientdata/' + endpoint, method: 'GET', agent, timeout: 2500 }, (res) => {
      let data = '';
      res.on('data', (d) => (data += d));
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

const allGameData = () => get('allgamedata');
module.exports = { allGameData };
