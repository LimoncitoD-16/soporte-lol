// Servicios: draft
const { dd, lcu, A, draft, S, champById } = require('./core');
const R = require('./registro');

// ------------- Draft -------------
async function myPool() {
  try {
    if (!S.lcu.connected || !S.lcu.me) return A.poolFrom(R.ownGames());
    if (S._poolCache && Date.now() - S._poolCache.at < 10 * 60000) return S._poolCache.pool;
    const games = await R.lcuMatches(S.lcu.me.puuid, 20, 0);
    R.recordHistory(games);
    const pool = A.poolFrom(R.ownGames());
    try {
      const mastery = await lcu.api.localMastery();
      for (const m of (mastery || [])) { const k = String(m.championId); pool[k] = pool[k] || { games: 0, wins: 0 }; pool[k].mastery = m.championPoints; }
    } catch { /* sin maestrías */ }
    S._poolCache = { at: Date.now(), pool };
    return pool;
  } catch { return {}; }
}
async function draftSuggest({ role, me = null, partner = null, allies = [], enemies = [], bans = [] }) {
  let pro = null; try { if (require('../store').get().settings.proStats !== false) pro = require('../meta').champMeta(role); } catch { pro = null; }
  const pool = await myPool();
  const favs = ((require('../store').get().settings.favorites || {})[role]) || [];
  return draft.suggest(dd.state, {
    role, pro, me: me ? champById(me) : null, partner: partner ? champById(partner) : null, allies: allies.map(champById).filter(Boolean), enemies: enemies.map(champById).filter(Boolean),
    bans, pool, meta: S.meta, favorites: favs
  });
}

module.exports = { myPool, draftSuggest };
