// Servicios: pendientes. Ninguna partida se pierde.
// En cuanto una partida carga se anota su número, tu rol real, tu rival y tu objetivo. Al terminar, se pide
// esa partida directo por su número (no por la lista del cliente, que a veces llega atrasada) y se insiste hasta
// tenerla, aunque busques otra partida o cierres la app.
const { lcu, A, S, champByKey, coach, emit } = require('./core');
const R = require('./registro');
const store = require('../store');
const L = require('../log');

const DAY = 86400000;
const PLAYING = ['GameStart', 'InProgress', 'Reconnect'];
function box() { const d = store.get(); return d.pending || (d.pending = {}); }

function trackGame(gameId, info) {
  if (!gameId || !A.RIFT_QUEUES.has(Number(info.queueId))) { S.curGame = null; return; }
  const id = String(gameId); S.curGame = id;
  const p = box()[id] || (box()[id] = { id, at: Date.now(), tries: 0 });
  Object.assign(p, info); store.save();
}
// La partida en vivo dice las posiciones oficiales de los 10: corrige lo que se dedujo al cargar
function confirmLive(role, oppKey) {
  const p = S.curGame && box()[S.curGame]; if (!p) return;
  if (role && p.role !== role) { p.role = role; store.save(); }
  if (oppKey && String(p.opp) !== String(oppKey)) { p.opp = String(oppKey); store.save(); }
}
// El objetivo queda pegado a SU partida: ya no se borra si buscas otra antes del resumen
function attachGoal() {
  const p = S.curGame && box()[S.curGame]; if (!p || !S.goal) return;
  if (!p.goal || p.goal.at !== S.goal.at) { p.goal = { ...S.goal, progress: undefined }; store.save(); }
}

let busy = false;
async function processPending() {
  if (busy || !S.lcu.connected || !S.lcu.me || PLAYING.includes(S.lcu.phase)) return;
  const now = Date.now(); const all = Object.values(box());
  const list = all.filter(p => (p.next || 0) <= now).sort((a, b) => b.at - a.at).slice(0, 8);
  if (!list.length) return;
  busy = true;
  try {
    for (const p of list) {
      if (PLAYING.includes(S.lcu.phase)) break;
      let g = null; try { g = await lcu.api.game(p.id); } catch { g = null; }
      if (g && g.participants && g.gameDuration > 0) { await finish(p, g); continue; }
      p.tries = (p.tries || 0) + 1;
      p.next = Date.now() + (p.tries < 30 ? 8000 : 10 * 60000);
      if (Date.now() - p.at > 14 * DAY) { delete box()[p.id]; L.log('Partida', p.id, 'descartada: el cliente nunca la entregó'); }
    }
    store.save();
  } finally { busy = false; }
}

async function finish(p, g) {
  const me = S.lcu.me.puuid;
  const ids = (g.participantIdentities || []).filter(i => i.player && i.player.puuid);
  if (ids.length && !ids.some(i => i.player.puuid === me)) { if (Date.now() - p.at > 14 * DAY) delete box()[p.id]; else p.next = Date.now() + 30 * 60000; return; } // es de otra cuenta
  const norm = A.fromLcu(g, me, p); if (!norm) { delete box()[p.id]; return; }
  norm._detail = 2; if (p.role) norm._role = 1;
  R.recordHistory([norm]);
  let timeline = null; try { timeline = await R.timelineFor(p.id, p); } catch (e) { L.log('Línea de tiempo no disponible:', e.message); }
  const h = store.get().history[norm.id];
  if (h && timeline && timeline.duel) { h.duel = timeline.duel; h.laneOpponent = timeline.duel.opp; }
  let goal = null;
  if (p.goal && !norm.remake) {
    goal = coach.evaluate(p.goal, norm);
    if (goal) { const gh = store.get().goalHist || (store.get().goalHist = []); if (!gh.some(x => String(x.gameId) === norm.id)) gh.push(goal); if (gh.length > 120) gh.splice(0, gh.length - 120); goal = { ...goal, summary: coach.goalSummary(gh) }; }
  }
  delete box()[p.id]; S._idealPool = null; S._poolCache = null; store.save();
  L.log('Partida guardada:', norm.id, champByKey(norm.championId) ? champByKey(norm.championId).name : '', norm.role || 'sin rol', norm.win ? 'victoria' : 'derrota', goal ? (goal.ok ? 'objetivo cumplido' : 'objetivo no cumplido') : '');
  emit('goals', R.goalsInfo()); emit('statsUpdated', true);
  const newest = !Object.values(store.get().history).some(x => x.creation > norm.creation);
  const fresh = newest && Date.now() - (norm.creation + norm.duration * 1000) < 3 * 3600000;
  if (fresh && store.get().lastSummaryId !== norm.id) { store.get().lastSummaryId = norm.id; store.save(); R.emitSummary(norm, timeline, goal, p); }
}

// Una sola vez: rescata del registro las partidas que las versiones anteriores detectaron pero no guardaron
function recoverFromLog(text) {
  const d = store.get(); if (d._recovered2) return 0; d._recovered2 = true;
  const h = d.history || {}; let n = 0;
  for (const m of String(text || '').matchAll(/^(\S+) Analizando jugadores de la partida (\d+) cola (\d+)/gm)) {
    const at = Date.parse(m[1]); if (h[m[2]] || box()[m[2]] || !A.RIFT_QUEUES.has(Number(m[3])) || Date.now() - at > 60 * DAY) continue;
    box()[m[2]] = { id: m[2], at: Math.max(at, Date.now() - 10 * DAY), queueId: Number(m[3]), tries: 0 }; n++;
  }
  if (n) L.log('Partidas sin guardar encontradas en el registro:', n, '(se piden al cliente)');
  store.save(); return n;
}

module.exports = { trackGame, confirmLive, attachGoal, processPending, recoverFromLog };
