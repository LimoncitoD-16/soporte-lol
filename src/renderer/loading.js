/* Pantalla de carga: rango, winrate, campeón y fortalezas/debilidades de los 10 jugadores.
   La ventana es transparente, no recibe clics y main.js la quita sola cuando empieza la partida. */
const { $, esc, call } = U;
const L = { scout: null };
const TIER = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Retador' };
const pct = (x) => Math.round(x * 100) + '%';
const short = (id) => esc(String(id || '').split('#')[0] || 'Jugador');

function card(p, enemy, myPos) {
  const isRival = enemy && myPos && p.position === myPos;
  const cls = ['ld-card', enemy ? 'enemy' : 'ally', p.isMe ? 'me' : '', isRival ? 'rival' : ''].join(' ');
  if (p.loading) return `<div class="${cls}"><div class="ld-name">${short(p.riotId)}</div><div class="ld-wait"><span></span><span></span><span></span></div></div>`;
  if (p.hidden || p.private) return `<div class="${cls}"><div class="ld-top"><span class="ld-tier none">${p.rank ? esc(TIER[p.rank.tier] || p.rank.tier) + ' ' + esc(p.rank.division || '') : 'Sin datos'}</span></div><div class="ld-name">${short(p.riotId)}</div><div class="ld-line muted">Historial oculto</div></div>`;
  const r = p.rank;
  const color = r ? (U.TIER_COLOR || {})[r.tier] || '#c8aa6e' : '#7b8494';
  const rk = r ? `${esc(TIER[r.tier] || r.tier)} ${esc(r.division || '')}<small>${r.lp != null ? r.lp + ' LP' : ''}</small>` : 'Sin rango';
  const season = r && r.wins + r.losses ? `<span class="ld-season">${pct(r.wins / (r.wins + r.losses))} · ${r.wins + r.losses} part.</span>` : '';
  const champName = p.champion ? esc(p.champion.name) : 'su campeón';
  let champLine;
  if (p.champGames) champLine = `<b class="${p.champWr >= 0.55 ? 'good' : p.champWr < 0.45 ? 'bad' : ''}">${pct(p.champWr)}</b> con ${champName} (${p.champGames})`;
  else if (p.games >= 5) champLine = `<b class="bad">Sin jugar</b> ${champName} últimamente`;
  else champLine = `<span class="muted">Pocas partidas recientes</span>`;
  const tag = (p.tags || [])[0];
  const notes = enemy ? [...(p.exploit || []), ...(p.weaknesses || [])] : (p.strengths || []);
  const note = notes[0];
  return `<div class="${cls}">
    ${p.isMe ? '<span class="ld-flag">Tú</span>' : isRival ? '<span class="ld-flag rv">Tu rival</span>' : ''}
    <div class="ld-top"><span class="ld-tier" style="--tc:${color}">${rk}</span>${season}</div>
    <div class="ld-name">${short(p.riotId)}</div>
    <div class="ld-line">${p.winrate != null ? `<b class="${p.winrate >= 0.55 ? 'good' : p.winrate < 0.45 ? 'bad' : ''}">${pct(p.winrate)}</b> en ${p.games} recientes` : ''}${p.kda != null ? ` · KDA ${p.kda.toFixed(1)}` : ''}</div>
    <div class="ld-line">${champLine}</div>
    ${tag ? `<div class="ld-tag ${esc(tag.k || '')}">${esc(tag.t)}</div>` : ''}
    ${note ? `<div class="ld-note ${enemy ? 'bad' : 'good'}">${enemy ? '▼' : '▲'} ${esc(note)}</div>` : ''}
  </div>`;
}
function render() {
  const sc = L.scout; if (!sc) { $('#rowTop').innerHTML = ''; $('#rowBottom').innerHTML = ''; return; }
  const top = sc.alliesTop !== false ? 'allies' : 'enemies';
  const bot = top === 'allies' ? 'enemies' : 'allies';
  $('#rowTop').innerHTML = sc[top].map(p => card(p, top === 'enemies', sc.myPos)).join('');
  $('#rowBottom').innerHTML = sc[bot].map(p => card(p, bot === 'enemies', sc.myPos)).join('');
  const done = [...sc.allies, ...sc.enemies].filter(p => !p.loading).length;
  $('#badge').innerHTML = `<b>Soporte LoL</b> · ${done < 10 ? 'Revisando jugadores ' + done + '/10' : 'Jugadores de tu partida'} <span>· se quita solo al empezar</span>`;
}
(async () => {
  try { const d = await call('app:init'); U.dd = d.dd; L.scout = d.scout; } catch { /* sin datos aún */ }
  window.lol.on('dd', (dd) => { U.dd = dd; });
  window.lol.on('scout', (sc) => { L.scout = sc; render(); });
  render();
})();
