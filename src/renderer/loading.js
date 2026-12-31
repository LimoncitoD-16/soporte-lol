/* Pantalla de carga: rango, winrate, campeón y fortalezas/debilidades de los 10 jugadores.
   La ventana es transparente, no recibe clics y main.js la quita sola cuando empieza la partida. */
const { $, esc, call } = U;
const L = { scout: null };
const TIER = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Retador' };
// "le ganas 3-1", "te gana 1-2" o "van 1-1" según tu historial contra ese campeón
const versus = (v) => { const l = v.games - v.wins; return v.wins > l ? `le ganas ${v.wins}-${l}` : v.wins < l ? `te gana ${l}-${v.wins}` : `van ${v.wins}-${l}`; };
const pct = (x) => Math.round(x * 100) + '%';
const short = (id) => esc(String(id || '').split('#')[0] || 'Jugador');

function card(p, enemy, myPos) {
  const isRival = enemy && myPos && p.position === myPos;
  const cls = ['ld-card', enemy ? 'enemy' : 'ally', p.isMe ? 'me' : '', isRival ? 'rival' : ''].join(' ');
  if (p.loading && !('rank' in p)) return `<div class="${cls}"><div class="ld-name">${short(p.riotId)}</div><div class="ld-wait"><span></span><span></span><span></span></div></div>`;
  if (p.hidden || p.private) return `<div class="${cls}"><div class="ld-top"><span class="ld-tier none">${p.rank ? esc(TIER[p.rank.tier] || p.rank.tier) + ' ' + esc(p.rank.division || '') : 'Sin datos'}</span></div><div class="ld-name">${short(p.riotId)}</div><div class="ld-line muted">Historial oculto</div></div>`;
  const r = p.rank;
  const color = r ? (U.TIER_COLOR || {})[r.tier] || '#c8aa6e' : '#7b8494';
  const rk = r ? `${esc(TIER[r.tier] || r.tier)} ${esc(r.division || '')}<small>${r.lp != null ? r.lp + ' LP' : ''}</small>` : 'Sin rango';
  // El cliente no da las derrotas de los demás (llegan en 0): entonces solo se muestran las victorias
  const season = !r || !(r.wins + r.losses) ? '' : r.losses || p.isMe ? `<span class="ld-season">${pct(r.wins / (r.wins + r.losses))} · ${r.wins + r.losses} part.</span>` : `<span class="ld-season">${r.wins} victorias</span>`;
  const champName = p.champion ? esc(p.champion.name) : 'su campeón';
  if (p.loading) return `<div class="${cls}">
    ${p.isMe ? '<span class="ld-flag">Tú</span>' : isRival ? `<span class="ld-flag rv">Tu rival${p.vsMe ? ' · ' + versus(p.vsMe) : ''}</span>` : ''}
    <div class="ld-top"><span class="ld-tier" style="--tc:${color}">${rk}</span>${season}</div>
    <div class="ld-name">${short(p.riotId)}</div>
    <div class="ld-line wait"><span class="ld-wait"><span></span><span></span><span></span></span> Revisando historial…</div></div>`;
  let champLine;
  if (p.champGames) champLine = `<b class="${p.champWr >= 0.55 ? 'good' : p.champWr < 0.45 ? 'bad' : ''}">${pct(p.champWr)}</b> con ${champName} (${p.champGames})`;
  else if (p.games >= 5) champLine = `<b class="bad">Sin jugar</b> ${champName} últimamente`;
  else champLine = `<span class="muted">Pocas partidas recientes</span>`;
  const tag = (p.tags || [])[0];
  const notes = enemy ? [...(p.exploit || []), ...(p.weaknesses || [])] : (p.strengths || []);
  const note = notes[0];
  return `<div class="${cls}">
    ${p.isMe ? '<span class="ld-flag">Tú</span>' : isRival ? `<span class="ld-flag rv">Tu rival${p.vsMe ? ' · ' + versus(p.vsMe) : ''}</span>` : ''}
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
  const all = [...sc.allies, ...sc.enemies]; const done = all.filter(p => !p.loading).length; const n = all.length || 10;
  const ranks = all.every(p => 'rank' in p || p.hidden);
  $('#badge').innerHTML = `<b>Soporte LoL</b> · ${done < n ? (ranks ? 'Rangos listos · revisando historial ' + done + '/' + n : 'Leyendo rangos…') : 'Jugadores de tu partida'} <span>· se quita solo cuando empieza la partida</span>`;
}
// Posición de las filas (se ajusta en Ajustes → Pantalla de carga → Acomodar)
function applyLayout(lay) {
  lay = lay || {}; const r = document.documentElement.style;
  r.setProperty('--ld-top', (lay.top ?? 37.5) + 'vh'); r.setProperty('--ld-bottom', (lay.bottom ?? 86) + 'vh');
  r.setProperty('--ld-width', (lay.width ?? 75) + 'vw'); r.setProperty('--ld-gap', (lay.gap ?? 2.1) + 'vw');
}
// ---- Modo acomodar: recuadros de ejemplo encima de tu última captura de una pantalla de carga real ----
const SAMPLE = () => {
  const names = ['Garen', 'Lee Sin', 'Ahri', 'Jinx', 'Thresh', 'Darius', 'Viego', 'Zed', 'Caitlyn', 'Nautilus'];
  const tiers = ['GOLD', 'SILVER', 'PLATINUM', 'SILVER', 'GOLD', 'EMERALD', 'GOLD', 'PLATINUM', 'SILVER', 'BRONZE'];
  const pos = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
  const mk = (i) => ({ riotId: 'Jugador ' + (i + 1) + '#LAN', champion: { name: names[i] }, position: pos[i % 5], isMe: i === 2, rank: { tier: tiers[i], division: 'II', lp: 40 + i, wins: 30, losses: 25 }, games: 12, winrate: 0.55, kda: 2.8, champGames: 6, champWr: 0.6, tags: [{ t: 'Main de ' + names[i], k: 'good' }], strengths: ['Farmea muy bien'], weaknesses: ['Muere mucho a inicio'], exploit: [] });
  return { gameId: 'ejemplo', alliesTop: true, myPos: 'MIDDLE', allies: [0, 1, 2, 3, 4].map(mk), enemies: [5, 6, 7, 8, 9].map(mk) };
};
function calibrate({ bg, layout }) {
  document.body.classList.add('cal');
  const img = $('#calBg'); if (bg) { img.src = bg; img.style.display = 'block'; } else img.style.display = 'none';
  const lay = { top: 37.5, bottom: 86, width: 75, gap: 2.1, ...(layout || {}) };
  const prev = L.scout; L.scout = SAMPLE(); render(); applyLayout(lay);
  const sl = (k, label, min, max, step) => `<label class="cal-row"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${lay[k]}" data-k="${k}"><b id="v_${k}">${lay[k]}</b></label>`;
  $('#calPanel').innerHTML = `<div class="cal-box"><b class="cal-t" title="Arrastra para mover">⠿ Acomodar la pantalla de carga</b>
    <div class="cal-help">${bg ? 'De fondo está tu última pantalla de carga real. Mueve las barras hasta que cada recuadro quede justo encima del nombre del aspecto, sin tapar las runas ni los hechizos.' : 'Aún no hay una captura de una pantalla de carga real. La app la toma sola la próxima vez que cargues una partida; entonces vuelve aquí y la verás de fondo.'}</div>
    ${sl('top', 'Fila de arriba', 5, 50, 0.5)}${sl('bottom', 'Fila de abajo', 50, 95, 0.5)}${sl('width', 'Ancho', 55, 98, 0.5)}${sl('gap', 'Separación', 0, 4, 0.1)}
    <div class="cal-btns"><button id="calReset">Valores originales</button><button id="calCancel">Cancelar</button><button id="calSave" class="gold">Guardar</button></div></div>`;
  // El panel se puede arrastrar desde el título para ver lo que haya detrás
  const box = $('#calPanel'); const t = box.querySelector('.cal-t');
  t.onmousedown = (e) => { const r = box.getBoundingClientRect(); const dx = e.clientX - r.left; const dy = e.clientY - r.top;
    const mv = (ev) => { box.style.left = (ev.clientX - dx) + 'px'; box.style.top = (ev.clientY - dy) + 'px'; box.style.transform = 'none'; };
    const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); };
  document.querySelectorAll('#calPanel input[type=range]').forEach(i => i.oninput = () => { lay[i.dataset.k] = +i.value; $('#v_' + i.dataset.k).textContent = i.value; applyLayout(lay); });
  const end = async (save) => { document.body.classList.remove('cal'); $('#calPanel').innerHTML = ''; img.style.display = 'none'; L.scout = prev; render(); applyLayout(await call('loading:calibrateEnd', save ? lay : null)); };
  $('#calSave').onclick = () => end(true); $('#calCancel').onclick = () => end(false);
  $('#calReset').onclick = () => { Object.assign(lay, { top: 37.5, bottom: 86, width: 75, gap: 2.1 }); calibrate({ bg, layout: lay }); };
  window.onkeydown = (e) => { if (e.key === 'Escape' && document.body.classList.contains('cal')) end(false); };
}
(async () => {
  try { const d = await call('app:init'); U.dd = d.dd; L.scout = d.scout; applyLayout(d.settings && d.settings.loadingLayout); } catch { /* sin datos aún */ }
  window.lol.on('settings', (s) => applyLayout(s && s.loadingLayout));
  window.lol.on('calibrate', (p) => calibrate(p));
  window.lol.on('dd', (dd) => { U.dd = dd; });
  window.lol.on('scout', (sc) => { L.scout = sc; render(); });
  render();
})();
