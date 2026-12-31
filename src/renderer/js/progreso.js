/* Progreso: perfil, LP, objetivo por partida, pool ideal, resumen post-partida */
// ------------------- Perfil (propio y de otros) -------------------
function tierBox(r, label) {
  if (!r) return `<div class="rank"><div class="tier" style="background:#2a3550;color:var(--muted)">—</div><div><b>${label}</b><div class="muted small">Sin clasificar</div></div></div>`;
  const wr = r.wins + r.losses ? Math.round(r.wins / (r.wins + r.losses) * 100) : 0;
  return `<div class="rank"><div class="tier" style="background:${U.TIER_COLOR[r.tier] || '#c8aa6e'}">${esc((r.tier || '?')[0])}${esc(romanToNum(r.division))}</div><div style="min-width:0"><b>${label}: ${esc(U.TIER_ES[r.tier] || r.tier)} ${esc(r.division || '')}</b><div class="muted small">${r.lp} LP · ${r.wins}V ${r.losses}D · ${wr}%</div></div></div>`;
}
function romanToNum(d) { return { I: '1', II: '2', III: '3', IV: '4' }[d] || ''; }
function profileBlock(p, opts = {}) {
  const s = p.summary;
  return `
  <div class="card fade-in"><div class="profile-head">
    ${p.iconId != null ? `<img class="avatar" src="${U.profileImg(p.iconId)}">` : `<div class="avatar" style="display:grid;place-items:center;color:var(--gold)">${U.svg('user', 'width="40"')}</div>`}
    <div style="min-width:0"><div class="eyebrow">${p.source === 'cliente' ? 'Datos del cliente de LoL' : p.source === 'api' ? 'Datos de la API de Riot' : 'Registro manual'}</div><h2 style="margin:0;font-size:24px">${esc(p.riotId || 'Sin Riot ID')}</h2><div class="muted">${p.level ? 'Nivel ' + p.level : ''}${s ? ' · rol principal ' + esc(s.roleName) : ''}</div></div>
    <span class="spacer"></span>${opts.actions || ''}
  </div>
  ${p.notice ? `<div class="banner info" style="margin-top:12px">${U.svg('info')}<div>${esc(p.notice)}</div></div>` : ''}
  ${p.ranked ? `<div class="grid g2" style="margin-top:14px">${tierBox(p.ranked.solo, 'SoloQ')}${tierBox(p.ranked.flex, 'Flex')}</div>` : ''}
  ${p.mastery && p.mastery.length ? `<div class="row" style="margin-top:14px"><span class="muted small">Maestrías top:</span>${p.mastery.map(m => `<div class="row" style="gap:6px">${champIcon(m.champion, 'sm')}<div class="small"><b>${esc(m.champion.name)}</b><div class="muted">Nv ${m.level} · ${Math.round(m.points / 1000)}k</div></div></div>`).join('')}</div>` : ''}
  </div>
  ${s ? `<div class="grid g4 stagger" style="margin-top:16px">
    <div class="stat"><span>Victorias</span><b>${Math.round(s.winrate * 100)}%</b><small class="muted">${s.wins}V ${s.losses}D en ${s.games}</small></div>
    <div class="stat"><span>KDA</span><b>${s.avg.kda.toFixed(2)}</b><small class="muted">${s.avg.k.toFixed(1)} / ${s.avg.d.toFixed(1)} / ${s.avg.a.toFixed(1)}</small></div>
    <div class="stat"><span>CS/min · Visión/min</span><b>${s.avg.csMin.toFixed(1)} · ${s.avg.visMin.toFixed(2)}</b><small class="muted">Daño/min ${Math.round(s.avg.dmgMin)}</small></div>
    <div class="stat"><span>Participación · Racha</span><b>${s.avg.kp != null ? Math.round(s.avg.kp * 100) + '%' : '—'} · ${s.streak.count}${s.streak.win ? 'V' : 'D'}</b><small class="muted">Duración media ${s.avg.duration.toFixed(0)} min</small></div>
  </div>
  <div class="grid g3" style="margin-top:16px">
    <div class="card"><h3 style="color:var(--win)">Fortalezas</h3><ul class="clean list-good">${s.strengths.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Sin datos suficientes</li>'}</ul></div>
    <div class="card"><h3 style="color:var(--loss)">Debilidades</h3><ul class="clean list-bad">${s.weaknesses.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Nada grave detectado</li>'}</ul></div>
    <div class="card"><h3>Campeones frecuentes</h3>${s.topChamps.map(c => { const ch = champByKeyUI(c.key) || U.dd.champs.find(x => x.name === c.key); return `<div class="row" style="margin-bottom:8px">${champIcon(ch, 'xs')}<b class="ellipsis" style="flex:1">${esc(ch ? ch.name : c.key)}</b><span class="small muted">${c.games}p · ${Math.round(c.wins / c.games * 100)}% · ${((c.k + c.a) / Math.max(1, c.d)).toFixed(1)} KDA</span></div>`; }).join('')}</div>
  </div>` : ''}
  ${s && s.plan ? `<div class="grid ${opts.scout && s.exploit && s.exploit.length ? 'g2' : ''}" style="margin-top:16px">
    <div class="card"><h3>${opts.scout ? 'Cómo puede mejorar' : 'Tu plan de mejora'}</h3>${s.plan.map(pl => `<div class="plan-item"><div class="row"><span class="tag">${esc(pl.area)}</span><b>${esc(pl.title)}</b></div><ul class="clean muted small" style="line-height:1.6">${pl.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
    ${opts.scout && s.exploit && s.exploit.length ? `<div class="card"><h3 style="color:var(--warn)">Si es tu rival: cómo aprovecharlo</h3><ul class="clean" style="line-height:1.7">${s.exploit.map(x => `<li>${esc(x).replace(/\{champ:(\d+)\}/g, (m, k) => { const c = champByKeyUI(k); return c ? '<b>' + esc(c.name) + '</b>' : 'su campeón principal'; })}</li>`).join('')}</ul></div>` : ''}
  </div>` : ''}
  <div class="card" style="margin-top:16px"><h3>Últimas partidas ${p.matches.length ? '<span class="muted small">(toca una para ver la retroalimentación)</span>' : ''}</h3><div class="col">${p.matches.length ? p.matches.slice(0, opts.max || 20).map(matchRow).join('') : '<div class="muted small">Sin partidas para mostrar.' + (p.privacy === 'PRIVATE' ? ' El perfil es privado.' : '') + '</div>'}</div></div>`;
}
function matchRow(g) {
  const f = g.fb;
  return `<div><div class="match ${g.win ? 'win' : ''}" data-m="${esc(g.id)}">
    <div class="side"></div>${champIcon(g.champion)}
    <div class="s" style="min-width:0"><b class="ellipsis" style="display:block">${g.remake ? 'Remake' : g.win ? 'Victoria' : 'Derrota'} · ${esc(g.champion ? g.champion.name : g.championName || '?')}</b><small class="ellipsis">${esc(g.queue)} · ${esc(g.roleName)} · ${U.fmtTime(g.duration)} · hace ${U.ago(g.creation)}</small></div>
    <div class="s"><span class="k">${g.kills}/${g.deaths}/${g.assists}</span><small>${f.kda.toFixed(2)} KDA</small></div>
    <div class="s"><b>${f.csMin.toFixed(1)}</b><small>CS/min (${g.cs})</small></div>
    <div class="s"><b>${f.visMin.toFixed(2)}</b><small>visión/min</small></div>
    <div class="s hide-sm"><b>${g.kp != null ? Math.round(g.kp * 100) + '%' : '—'}</b><small>participación</small></div>
    <div class="s hide-sm"><b>${(g.damage / 1000).toFixed(1)}k</b><small>daño</small></div>
    <div class="grade ${f.grade}">${f.grade}</div></div>
    <div class="fb" data-fb="${esc(g.id)}"><div class="grid g3">
      <div><b style="color:var(--win)">Bien</b><ul class="clean list-good">${f.good.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div>
      <div><b style="color:var(--loss)">A mejorar</b><ul class="clean list-bad">${f.bad.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div>
      <div><b style="color:var(--gold-hi)">Consejos</b><ul class="clean">${f.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      ${g.notes ? `<div class="muted small" style="margin-top:6px">Nota: ${esc(g.notes)}</div>` : ''}${g.source === 'manual' ? `<button class="btn sm ghost danger" data-mdel="${esc(g.id)}" style="margin-top:8px">${U.svg('trash', 'width="13"')} Borrar registro</button>` : ''}</div></div>`;
}
function bindMatches(root) {
  $$('[data-m]', root).forEach(m => m.onclick = () => { const fb = root.querySelector(`[data-fb="${CSS.escape(m.dataset.m)}"]`); if (fb) fb.classList.toggle('open'); });
  $$('[data-mdel]', root).forEach(b => b.onclick = async (e) => { e.stopPropagation(); st.manual = await call('manual:remove', b.dataset.mdel); st.profile = null; loadProfile(); });
}

function renderPerfil() {
  const el = $('#v-perfil'); if (!el) return;
  if (!st.profile) { el.innerHTML = '<div class="skeleton" style="height:140px"></div><div class="skeleton" style="height:80px;margin-top:16px"></div>'; return; }
  const p = st.profile;
  el.innerHTML = `<div id="weekBox"></div><div id="lpBox"></div><div id="coachBox" class="grid g2" style="margin-bottom:16px"><div id="goalBox"></div><div id="poolBox"></div></div><div id="progBox"></div><div id="statsBox"></div><div id="duoBox"></div>` + profileBlock({ ...p, matches: [...p.matches, ...(p.manual || [])].sort((a, b) => b.creation - a.creation) }, { actions: `<button class="btn" id="prRefresh">${U.svg('refresh', 'width="15"')} Actualizar</button>` }) + manualBlock();
  $('#prRefresh').onclick = () => { st.profile = null; renderPerfil(); loadProfile(); };
  bindMatches(el); bindManual();
  call('progress:get').then(pr => { st.progress = pr; paintProgress(); }).catch(() => {});
  call('lp:get').then(lp => { st.lp = lp; paintLP(); }).catch(() => {});
  paintGoals(); paintPool(); loadInsights();
  call('stats:get').then(x => { st.stats = x; paintStats(); }).catch(() => {});
}
// ---- Resumen semanal y duplas ----
function loadInsights() {
  call('stats:weekly').then(w => { st.weekly = w; paintWeekly(); }).catch(() => {});
  call('stats:duos').then(d => { st.duos = d; paintDuos(); }).catch(() => {});
}
const wrCls = (x) => x >= 0.55 ? '' : x < 0.45 ? 'low' : 'mid';
const wrBar = (wr) => `<div class="wr-bar ${wrCls(wr)}"><i style="width:${Math.round(wr * 100)}%"></i></div>`;
function paintWeekly() {
  const box = $('#weekBox'); const w = st.weekly; if (!box || !w) return;
  if (!w.games) { box.innerHTML = ''; return; }
  const diff = (a, b, f) => b == null || a === b ? '' : `<small class="${a >= b ? 'up' : 'down'}">${a >= b ? '▲' : '▼'} semana anterior: ${f(b)}</small>`;
  const pc = (x) => Math.round(x * 100) + '%'; const sg = (n) => (n > 0 ? '+' : '') + n;
  const lp = Object.entries(w.lp || {}); const lpTxt = lp.length ? lp.map(([q, n]) => `${sg(n)} <small class="muted">${q === 'solo' ? 'SoloQ' : 'Flex'}</small>`).join(' · ') : '—';
  box.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">${esc(w.label)}</div><h3 style="margin:0">Tu resumen semanal</h3></div><span class="muted small">${w.games} partida${w.games === 1 ? '' : 's'} · ${Math.floor(w.minutes / 60)} h ${w.minutes % 60} min jugados${w.goals ? ` · objetivos ${w.goals.done}/${w.goals.total}` : ''}</span></div>
    <div class="wk">
      <div class="stat"><span>Victorias</span><b>${pc(w.wr)}</b>${diff(w.wr, w.prevWr, pc) || `<small class="muted">${w.wins}V ${w.games - w.wins}D</small>`}</div>
      <div class="stat"><span>LP</span><b>${lpTxt}</b><small class="muted">en este periodo</small></div>
      <div class="stat"><span>Tu mejor campeón</span>${w.best ? `<b class="row" style="gap:7px;flex-wrap:nowrap">${champIcon(w.best.champion, 'xs')}<span class="ellipsis">${esc(w.best.champion.name)}</span></b><small class="muted">${pc(w.best.wr)} en ${w.best.games}</small>` : '<b>—</b><small class="muted">Falta repetir campeón</small>'}</div>
      <div class="stat"><span>Tu peor rival</span>${w.worst ? `<b class="row" style="gap:7px;flex-wrap:nowrap">${champIcon(w.worst.champion, 'xs')}<span class="ellipsis">${esc(w.worst.champion.name)}</span></b><small class="muted">${w.worst.wins}V ${w.worst.games - w.worst.wins}D</small>` : '<b>—</b><small class="muted">Sin rival repetido ni derrotas claras</small>'}</div>
    </div>
    ${w.improve ? `<div class="wk-next">${U.svg('target', 'width="20"')}<div><b>Para esta semana: ${esc(w.improve.title)}</b><div class="muted small">${esc(w.improve.step)}</div></div></div>` : ''}</div>`;
}
function paintDuos() {
  const box = $('#duoBox'); const d = st.duos; if (!box || !d) return;
  if (!d.list.length && !d.allies.length) { box.innerHTML = d.total ? `<div class="card fade-in" style="margin-bottom:16px"><h3>Con quién ganas más</h3><div class="muted small">Se llena solo: la app está revisando con quién jugaste (${d.known} de ${d.total} partidas). Necesita LoL abierto y fuera de partida.</div></div>` : ''; return; }
  const pair = (p) => `<span class="duo-p" title="${esc(p.me.name)} + ${esc(p.ally.name)}">${champIcon(p.me, 'xs')}${champIcon(p.ally, 'xs')}<b>${p.wins}-${p.games - p.wins}</b></span>`;
  box.innerHTML = `<div class="grid g2" style="margin-bottom:16px;align-items:start"><div class="card fade-in"><div class="eyebrow">Mínimo 3 partidas juntos</div><h3>Tus duplas</h3>${d.list.length ? d.list.map(o => `<div style="padding:8px 0;border-top:1px solid rgba(255,255,255,.06)"><div class="wr-row" style="border:0;padding:0;grid-template-columns:minmax(0,1fr) 90px 80px"><b class="ellipsis">${esc(o.name)}</b>${wrBar(o.wr)}<span class="small" style="text-align:right"><b>${Math.round(o.wr * 100)}%</b> <span class="muted">en ${o.games}</span></span></div><div class="row" style="gap:6px;margin-top:6px">${o.pairs.map(pair).join('')}</div></div>`).join('') : '<div class="muted small">Aún no juegas 3 partidas con la misma persona.</div>'}<div class="muted small" style="margin-top:8px">Primero va tu campeón y luego el de tu compañero, con victorias-derrotas.</div></div>
    <div class="card fade-in"><div class="eyebrow">De ${d.known} partidas</div><h3>Campeones aliados que te funcionan</h3>${d.allies.map(a => `<div class="wr-row">${champIcon(a.champion, 'xs')}<b class="ellipsis">${esc(a.champion.name)}</b>${wrBar(a.wr)}<span class="small" style="text-align:right"><b>${Math.round(a.wr * 100)}%</b><br><span class="muted">${a.wins}-${a.games - a.wins}</span></span></div>`).join('') || '<div class="muted small">Faltan partidas.</div>'}</div></div>`;
}
// ---- Registro de LP ----
// Las gráficas se dibujan al tamaño real que ocupan (si no, el texto y los puntos se ven estirados)
const CHART_W = {};
function chartSize(key, w, h) { return { W: Math.max(240, Math.round(CHART_W[key] || w)), H: h }; }
function fitChart(key, root, repaint) {
  const svg = root && root.querySelector('svg[data-fit="' + key + '"]'); if (!svg) return;
  const w = Math.round(svg.getBoundingClientRect().width);
  if (w > 0 && Math.abs(w - (CHART_W[key] || 0)) >= 1) { CHART_W[key] = w; repaint(); }
}
let _fitT = null;
window.addEventListener('resize', () => { clearTimeout(_fitT); _fitT = setTimeout(() => { if (current === 'perfil') { paintProgress(); paintLP(); } }, 150); });
let lpQueue = 'solo';
function paintLP() {
  const el = $('#lpBox'); if (!el) return;
  const all = st.lp; if (!all || (!all.solo && !all.flex)) { el.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><div class="eyebrow">Registro de LP</div><div class="muted small">Se empieza a llenar desde hoy: después de cada partida clasificatoria guardo tus LP para mostrarte cuánto ganas o pierdes por día y por semana.</div></div>`; return; }
  if (!all[lpQueue]) lpQueue = all.solo ? 'solo' : 'flex';
  const q = all[lpQueue]; const c = q.current;
  const sign = (n) => (n > 0 ? '+' : '') + n;
  const cls = (n) => n > 0 ? 'up' : n < 0 ? 'down' : '';
  // gráfica
  const pts = q.series; let svg = '';
  if (pts.length >= 2) {
    const { W, H } = chartSize('lp', 560, 120); const P = 8; const min = Math.min(...pts.map(p => p.abs)); const max = Math.max(...pts.map(p => p.abs)); const span = Math.max(40, max - min);
    const xy = pts.map((p, i) => [P + i * (W - 2 * P) / (pts.length - 1), H - P - (p.abs - min) / span * (H - 2 * P)]);
    svg = `<svg viewBox="0 0 ${W} ${H}" class="lp-chart" data-fit="lp"><defs><linearGradient id="lpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="rgba(200,170,110,.35)"/><stop offset="1" stop-color="rgba(200,170,110,0)"/></linearGradient></defs>
      <path d="M${xy.map(p => p.join(',')).join(' L')} L${xy[xy.length - 1][0]},${H} L${xy[0][0]},${H} Z" fill="url(#lpg)"/><polyline points="${xy.map(p => p.join(',')).join(' ')}" fill="none" stroke="#e4c57c" stroke-width="2"/>
      ${xy.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#0b121d" stroke="#e4c57c"><title>${esc(pts[i].label)}</title></circle>`).join('')}</svg>`;
  }
  el.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">Registro de LP</div><h3 style="margin:0">${esc(U.TIER_ES[c.tier] || c.tier)} ${esc(c.division || '')} · ${c.lp} LP</h3></div>
    <div class="chips">${['solo', 'flex'].filter(k => all[k]).map(k => `<button class="chip sm ${lpQueue === k ? 'on' : ''}" data-lpq="${k}">${k === 'solo' ? 'Solo/Dúo' : 'Flex'}</button>`).join('')}</div></div>
    <div class="grid g4" style="margin-top:12px">
      <div class="stat"><span>Hoy</span><b class="${cls(q.today)}">${sign(q.today)} LP</b></div>
      <div class="stat"><span>Últimos 7 días</span><b class="${cls(q.week)}">${sign(q.week)} LP</b></div>
      <div class="stat"><span>Racha</span><b class="${q.streak ? (q.streak.win ? 'up' : 'down') : ''}">${q.streak ? q.streak.count + (q.streak.win ? ' victoria' : ' derrota') + (q.streak.count > 1 ? 's' : '') : '—'}</b></div>
      <div class="stat"><span>Temporada</span><b>${c.wins}V ${c.losses}D</b></div></div>
    ${svg ? `<div style="margin-top:12px">${svg}</div>` : '<div class="muted small" style="margin-top:10px">La gráfica aparece después de tu siguiente partida clasificatoria.</div>'}
    ${q.games.length ? `<div class="row small" style="margin-top:8px;gap:6px">Últimas: ${q.games.slice(-10).map(g => `<span class="lpg ${g.win ? 'w' : 'l'}" title="${new Date(g.at).toLocaleString('es-MX')}">${sign(g.delta)}</span>`).join('')}</div>` : ''}</div>`;
  $$('[data-lpq]', el).forEach(b => b.onclick = () => { lpQueue = b.dataset.lpq; paintLP(); });
  fitChart('lp', el, paintLP);
}
const METRICS = [['csMin', 'CS/min', false], ['visMin', 'Visión/min', false], ['deaths', 'Muertes', true], ['kda', 'KDA', false], ['kp', 'Participación %', false], ['winrate', '% victorias', false]];
let progMetric = 'csMin';
function paintProgress() {
  const box = $('#progBox'); const pr = st.progress; if (!box || !pr) return;
  if (pr.totalGames < 3) { box.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><h3>Tu progreso</h3><div class="muted small">Juega unas partidas con la app abierta (o abre Mi perfil con el cliente encendido) y aquí verás cómo evolucionan tus números semana a semana. Partidas guardadas: ${pr.totalGames}.</div></div>`; return; }
  const [key, label, lowerBetter] = METRICS.find(m => m[0] === progMetric);
  const pts = pr.weeks.map((w, i) => ({ i, v: w[key], w })).filter(p => p.v != null);
  const goal = pr.bench[key];
  const vals = pts.map(p => p.v).concat(goal != null ? [goal] : []);
  const max = Math.max(...vals, 1) * 1.15; const min = Math.min(0, ...vals);
  const { W, H } = chartSize('prog', 760, 220); const padL = 40, padB = 26, n = pr.weeks.length;
  const x = (i) => padL + (i / (n - 1)) * (W - padL - 14);
  const y = (v) => H - padB - ((v - min) / (max - min)) * (H - padB - 14);
  const path = pts.map((p, j) => (j ? 'L' : 'M') + x(p.i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
  const area = pts.length ? path + ` L ${x(pts[pts.length - 1].i).toFixed(1)} ${H - padB} L ${x(pts[0].i).toFixed(1)} ${H - padB} Z` : '';
  const first = pts[0], last = pts[pts.length - 1];
  let trend = '';
  if (first && last && first !== last) { const d = last.v - first.v; const good = lowerBetter ? d < 0 : d > 0; trend = `<span class="tag ${Math.abs(d) < 0.05 ? '' : good ? 'green' : 'red'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d).toFixed(key === 'kp' || key === 'winrate' ? 0 : 2)} desde la primera semana con datos</span>`; }
  box.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">Últimas 12 semanas · ${pr.totalGames} partidas guardadas${pr.roleName ? ' · rol principal ' + esc(pr.roleName) : ''}</div><h3 style="margin:0">Tu progreso</h3></div>${trend}</div>
    <div class="chips" style="margin:12px 0">${METRICS.map(m => `<button class="chip ${m[0] === key ? 'on' : ''}" data-pm="${m[0]}">${m[1]}</button>`).join('')}</div>
    <svg viewBox="0 0 ${W} ${H}" class="prog-svg" data-fit="prog">
      <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8aa6e" stop-opacity=".35"/><stop offset="1" stop-color="#c8aa6e" stop-opacity="0"/></linearGradient></defs>
      ${[0, 0.25, 0.5, 0.75, 1].map(t => { const v = min + (max - min) * t; return `<line x1="${padL}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" class="grid-l"/><text x="${padL - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${v.toFixed(key === 'kp' || key === 'winrate' ? 0 : 1)}</text>`; }).join('')}
      ${goal != null ? `<line x1="${padL}" x2="${W - 10}" y1="${y(goal)}" y2="${y(goal)}" class="goal-l"/><text x="${W - 12}" y="${y(goal) - 6}" class="ax goal-t" text-anchor="end">meta ${goal}</text>` : ''}
      ${area ? `<path d="${area}" fill="url(#pg)"/>` : ''}
      ${path ? `<path d="${path}" class="line-l"/>` : ''}
      ${pts.map(p => `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="4.5" class="dot-l"><title>Semana del ${p.w.label}: ${p.v} (${p.w.games} partidas)</title></circle>`).join('')}
      ${pr.weeks.map((w, i) => i % 2 === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">${w.label}</text>` : '').join('')}
    </svg>
    <div class="muted small">${label}${lowerBetter ? ' (más bajo es mejor)' : ''}. La línea punteada es la meta orientativa para tu rol. Cada punto es una semana.</div></div>`;
  $$('[data-pm]', box).forEach(b => b.onclick = () => { progMetric = b.dataset.pm; paintProgress(); });
  fitChart('prog', box, paintProgress);
}

function paintStats() {
  const box = $('#statsBox'); const S2 = st.stats; if (!box || !S2) return;
  if (S2.total < 3) { box.innerHTML = ''; return; }
  const name = (k) => { const c = champByKeyUI(k); return c ? c : null; };
  const wrTag = (o) => `<span class="tag ${o.wr >= 0.55 ? 'green' : o.wr < 0.45 ? 'red' : ''}">${Math.round(o.wr * 100)}%</span>`;
  const mlist = (arr, empty) => arr.length ? arr.map(o => { const c = name(o.key); return `<div class="row" style="margin-bottom:6px">${champIcon(c, 'xs')}<b class="ellipsis" style="flex:1">${esc(c ? c.name : o.key)}</b><span class="muted small">${o.wins}V ${o.games - o.wins}D</span>${wrTag(o)}</div>`; }).join('') : `<div class="muted small">${empty}</div>`;
  box.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><div class="eyebrow">De tus ${S2.total} partidas guardadas</div><h3>Tus campeones</h3>
    <div class="tbl"><div class="tr th"><span>Campeón</span><span>Partidas</span><span>Victorias</span><span>KDA</span><span>CS/min</span><span></span></div>
    ${S2.champs.slice(0, 10).map(o => { const c = name(o.key); return `<div class="tr"><span class="row">${champIcon(c, 'xs')}<b>${esc(c ? c.name : o.key)}</b>${c && o.role && isFav(c.id, o.role) ? ' ★' : ''}</span><span>${o.games}</span><span>${wrTag(o)}</span><span>${o.kda.toFixed(2)}</span><span>${o.csMin.toFixed(1)}</span><span>${c ? `<button class="btn sm" data-sbuild="${c.id}" data-srole="${o.role || ''}">Build</button>` : ''}</span></div>`; }).join('')}</div></div>
  <div class="grid g2" style="margin-bottom:16px">
    <div class="card"><h3>Contra tu rival de línea</h3><div class="grid g2"><div><div class="small" style="color:var(--win);margin-bottom:6px">Te va mejor contra</div>${mlist(S2.bestLane.filter(o => o.wr >= 0.5), 'Aún no hay suficientes partidas (mín. 2 contra el mismo).')}</div><div><div class="small" style="color:var(--loss);margin-bottom:6px">Te cuesta contra</div>${mlist(S2.worstLane.filter(o => o.wr < 0.5), 'Nada destacable todavía.')}</div></div></div>
    <div class="card"><h3>Contra campeones del equipo rival</h3><div class="grid g2"><div><div class="small" style="color:var(--win);margin-bottom:6px">Ganas más cuando está</div>${mlist(S2.bestTeam.filter(o => o.wr >= 0.5), 'Aún no hay suficientes partidas (mín. 3).')}</div><div><div class="small" style="color:var(--loss);margin-bottom:6px">Pierdes más cuando está</div>${mlist(S2.worstTeam.filter(o => o.wr < 0.5), 'Nada destacable todavía.')}</div></div><div class="muted small" style="margin-top:8px">Buenos candidatos para banear: los de la columna roja.</div></div>
  </div>`;
  $$('[data-sbuild]', box).forEach(b => b.onclick = () => { st.build.champ = b.dataset.sbuild; st.build.role = b.dataset.srole || null; st.build.style = null; go('builds'); loadBuild(); });
  box.insertAdjacentHTML('beforeend', '<div id="rivBox"></div>');
  call('rivals:get').then(r => { st.rivals = r; paintRivals(); }).catch(() => {});
}

// ---- Historial por rival de línea: contra quién ganas y pierdes, y con qué campeón
const RIV = { filter: 'todos', q: '', open: null };
const LANE_TXT = { ganada: ['Línea ganada', 'green'], perdida: ['Línea perdida', 'red'], pareja: ['Línea pareja', ''] };
function paintRivals() {
  const box = $('#rivBox'); const R = st.rivals; if (!box || !R) return;
  let list = R.rivals;
  if (RIV.filter === 'ganas') list = list.filter(o => o.wr > 0.5);
  if (RIV.filter === 'pierdes') list = list.filter(o => o.wr < 0.5);
  if (RIV.q) list = list.filter(o => o.champion.name.toLowerCase().includes(RIV.q.toLowerCase()));
  const fdate = (t) => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const row = (o) => {
    const ln = o.lanes; const lanes = ln.ganada + ln.perdida + ln.pareja;
    const open = RIV.open === o.key;
    return `<div class="riv ${open ? 'open' : ''}" data-riv="${o.key}" style="border-top:1px solid rgba(255,255,255,.06);padding:8px 0;cursor:pointer">
      <div class="row">${champIcon(o.champion, 'xs')}<b class="ellipsis" style="flex:1">${esc(o.champion.name)}</b>
        ${lanes ? `<span class="muted small">Línea: ${ln.ganada} ganada${ln.ganada === 1 ? "" : "s"} · ${ln.perdida} perdida${ln.perdida === 1 ? "" : "s"}</span>` : ''}
        <span class="muted small" style="min-width:60px;text-align:right">${o.wins}V ${o.games - o.wins}D</span>
        <span class="tag ${o.wr > 0.5 ? 'green' : o.wr < 0.5 ? 'red' : ''}">${Math.round(o.wr * 100)}%</span></div>
      ${open ? `<div style="margin:8px 0 2px 30px">${o.list.map(g => `<div class="row small" style="margin-bottom:5px">${champIcon(g.champion, 'xs')}<span style="min-width:90px">${esc(g.champion ? g.champion.name : '?')}</span><span class="tag ${g.win ? 'green' : 'red'}">${g.win ? 'Victoria' : 'Derrota'}</span><span class="muted">${g.kills}/${g.deaths}/${g.assists}</span>${g.duel ? `<span class="tag ${LANE_TXT[g.duel.verdict][1]}">${LANE_TXT[g.duel.verdict][0]}</span>${g.duel.gd15 != null ? `<span class="muted">${g.duel.gd15 >= 0 ? '+' : ''}${g.duel.gd15} de oro al 15</span>` : ''}` : ''}<span class="spacer"></span><span class="muted">${fdate(g.creation)}</span></div>`).join('')}</div>` : ''}
    </div>`;
  };
  box.innerHTML = `<div class="card fade-in" style="margin-bottom:16px"><div class="row between"><div><div class="eyebrow">${R.known} de tus partidas con rival conocido</div><h3 style="margin:2px 0 0">Historial por rival</h3></div>
      <div class="row"><input class="input" id="rivQ" placeholder="Buscar campeón…" value="${esc(RIV.q)}" style="width:170px">
      ${[['todos', 'Todos'], ['ganas', 'Les ganas'], ['pierdes', 'Te ganan']].map(([k, n]) => `<button class="btn sm ${RIV.filter === k ? 'primary' : ''}" data-rivf="${k}">${n}</button>`).join('')}</div></div>
    ${R.pending ? `<div class="muted small" style="margin-top:6px">Revisando ${R.pending} partidas más en segundo plano para saber contra quién jugaste (nunca durante una partida).</div>` : ''}
    <div style="margin-top:10px">${list.length ? list.map(row).join('') : '<div class="muted small">Todavía no hay partidas con rival conocido.</div>'}</div>
    <div class="muted small" style="margin-top:8px">Toca un rival para ver con qué campeón jugaste contra él. "Línea" = cómo te fue en tu línea (oro a los 15 min y muertes entre ustedes).</div></div>`;
  $$('[data-rivf]', box).forEach(b => b.onclick = () => { RIV.filter = b.dataset.rivf; paintRivals(); });
  $$('[data-riv]', box).forEach(b => b.onclick = () => { RIV.open = RIV.open === b.dataset.riv ? null : b.dataset.riv; paintRivals(); });
  const q = $('#rivQ'); if (q) { q.oninput = (e) => { RIV.q = e.target.value; const pos = e.target.selectionStart; paintRivals(); const n = $('#rivQ'); n.focus(); n.setSelectionRange(pos, pos); }; q.onclick = (e) => e.stopPropagation(); }
}

// ---- Resumen al terminar la partida
function showTilt(t) {
  let m = $('#tiltModal');
  if (!m) { document.body.insertAdjacentHTML('beforeend', '<div class="modal-back" id="tiltModal"></div>'); m = $('#tiltModal'); }
  m.innerHTML = `<div class="card modal" style="max-width:520px"><div class="eyebrow">Un consejo</div><h2 style="margin:0 0 8px">Llevas ${t.losses} derrotas seguidas</h2>
    <p class="muted" style="line-height:1.6;margin:0">Pasa hasta en los mejores. Jugar cansado o frustrado suele traer más derrotas, así que un descanso de 15 a 20 minutos (agua, estirarte, despejarte) puede hacer más por tus LP que la siguiente partida.${t.minutes >= 120 ? ' Además llevas unas ' + Math.round(t.minutes / 60) + ' horas jugando.' : ''}</p>
    <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn ghost" id="tiltMute">No avisar más hoy</button><button class="btn gold" id="tiltOk">Entendido</button></div></div>`;
  m.classList.add('open');
  $('#tiltOk').onclick = () => m.classList.remove('open');
  $('#tiltMute').onclick = () => { call('tilt:mute'); m.classList.remove('open'); };
}
// Avisos por voz (voz de Windows)
function pickVoice(name) {
  const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  return vs.find(v => v.name === name) || vs.find(v => /^es-MX/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
}
function sayIt({ text, voice, rate, volume }) {
  if (!window.speechSynthesis || !text) return;
  const u = new SpeechSynthesisUtterance(text); const v = pickVoice(voice);
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-MX';
  u.rate = rate || 1; u.volume = volume == null ? 1 : volume;
  speechSynthesis.speak(u);
}
// Resumen de tu línea contra tu rival (además del resumen general de la partida)
function duelHtml(t) {
  const d = t && t.duel; const o = t && t.opp; if (!d || !o) return '';
  const v = LANE_TXT[d.verdict];
  const cmp = (label, a, b, good) => `<div class="stat"><span>${label}</span><b>${a} <small class="muted">vs</small> ${b}</b>${good == null ? '' : !good ? '<small class="muted">iguales</small>' : `<small class="${good > 0 ? 'up' : 'down'}">${good > 0 ? 'mejor que él' : 'peor que él'}</small>`}</div>`;
  const n = (x) => x.toLocaleString('es-MX');
  const tips = [];
  if (d.csd10 != null && d.csd10 <= -10) tips.push(`A los 10 min ibas ${Math.abs(d.csd10)} súbditos abajo: prioriza farmear tranquilo contra ${esc(o.name)}.`);
  if (d.deathsToHim >= 2) tips.push(`${esc(o.name)} te mató ${d.deathsToHim} veces: revisa en Notas qué te funcionó y qué no.`);
  if (d.killsOnHim >= 2) tips.push(`Le ganaste ${d.killsOnHim} peleas directas: sigue presionándolo en tu próxima partida contra él.`);
  if (d.gd15 != null && d.gd15 >= 1000) tips.push('Saliste de la línea con buena ventaja de oro: bien jugado.');
  const r = d.record;
  return `<div class="tl duel" style="margin-bottom:12px"><div class="row between"><b>Tu línea contra ${esc(o.name)}</b><span class="tag ${v[1]}">${v[0]}</span></div>
    <div class="row small" style="gap:14px;margin:8px 0">${d.gd10 != null ? `<span>Min 10: <b>${d.gd10 >= 0 ? '+' : ''}${d.gd10}</b> oro · <b>${d.csd10 >= 0 ? '+' : ''}${d.csd10}</b> súbditos</span>` : ''}${d.gd15 != null ? `<span>Min 15: <b>${d.gd15 >= 0 ? '+' : ''}${d.gd15}</b> oro · <b>${d.csd15 >= 0 ? '+' : ''}${d.csd15}</b> súbditos</span>` : ''}<span>Entre ustedes: <b>${d.killsOnHim}</b> asesinatos tuyos, <b>${d.deathsToHim}</b> suyos</span></div>
    <div class="grid g4" style="gap:8px">${cmp('KDA', d.me.k + '/' + d.me.d + '/' + d.me.a, d.them.k + '/' + d.them.d + '/' + d.them.a, null)}${cmp('Súbditos', d.me.cs, d.them.cs, d.me.cs - d.them.cs)}${cmp('Daño', n(d.me.dmg), n(d.them.dmg), d.me.dmg - d.them.dmg)}${cmp('Oro', n(d.me.gold), n(d.them.gold), d.me.gold - d.them.gold)}</div>
    ${tips.map(x => `<div class="small" style="margin-top:6px">• ${x}</div>`).join('')}
    ${r && r.games > 1 ? `<div class="muted small" style="margin-top:6px">Contra ${esc(o.name)} llevas ${r.wins}V ${r.games - r.wins}D en ${r.games} partidas.</div>` : ''}</div>`;
}
function timelineHtml(t) {
  if (!t || !t.goldDiff || t.goldDiff.length < 3) return '';
  const row = (x) => { if (!x || !x.me) return ''; const o = x.opp; const d = (a, b) => b == null ? '' : `<small class="${a >= b ? 'up' : 'down'}">${a >= b ? '+' : ''}${a - b}</small>`;
    return `<div class="tl-row"><b>Min ${x.min}</b><span>Oro ${x.me.gold}${o ? ' ' + d(x.me.gold, o.gold) : ''}</span><span>Súbditos ${x.me.cs}${o ? ' ' + d(x.me.cs, o.cs) : ''}</span><span>Nivel ${x.me.level}${o ? ' ' + d(x.me.level, o.level) : ''}</span></div>`; };
  const g = t.goldDiff; const { W, H } = chartSize('tl', 560, 120); const P = 6; const m = Math.max(1500, ...g.map(x => Math.abs(x.diff)));
  const xy = g.map((x, i) => [P + i * (W - 2 * P) / (g.length - 1), H / 2 - x.diff / m * (H / 2 - P)]);
  const line = xy.map(p => p.join(',')).join(' ');
  const mark = (w, color) => w ? `<rect x="${xy[w.from][0]}" y="0" width="${xy[w.to][0] - xy[w.from][0]}" height="${H}" fill="${color}"/>` : '';
  const notes = [];
  if (t.worst) notes.push(`Del minuto ${t.worst.from} al ${t.worst.to} tu equipo perdió ${Math.abs(t.worst.d).toLocaleString('es-MX')} de oro de ventaja: ahí se complicó la partida. Piensa qué pasó (una pelea, un objetivo, alguien atrapado).`);
  if (t.best) notes.push(`Del minuto ${t.best.from} al ${t.best.to} tu equipo ganó ${t.best.d.toLocaleString('es-MX')} de oro: ese fue su mejor momento.`);
  if (t.flip) notes.push(`En el minuto ${t.flip} cambió quién iba ganando en oro.`);
  return `<div class="tl"><div class="row between"><b>${t.opp ? 'Tú contra ' + esc(t.opp.name) + ' (tu rival de línea)' : 'Tu partida minuto a minuto'}</b><span class="muted small">Diferencia de oro de tu equipo</span></div>
    ${row(t.at10)}${row(t.at15)}
    <svg viewBox="0 0 ${W} ${H}" class="lp-chart" data-fit="tl">${mark(t.worst, 'rgba(255,97,112,.12)')}${mark(t.best, 'rgba(57,216,154,.12)')}<line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="rgba(255,255,255,.15)" stroke-dasharray="4 4"/><polyline points="${line}" fill="none" stroke="#e4c57c" stroke-width="2"/></svg>
    <div class="row between small muted"><span>Arriba: tu equipo iba ganando</span><span>Min ${g.length - 1}</span></div>
    ${notes.map(n => `<div class="small" style="margin-top:4px">• ${esc(n)}</div>`).join('')}</div>`;
}
function showPostGame(pg) {
  const g = pg.game; const f = g.fb; const a = pg.avg;
  const cmp = (v, av, lower, dec = 1) => av == null ? '' : `<small class="${(lower ? v <= av : v >= av) ? 'up' : 'down'}">${(lower ? v <= av : v >= av) ? '▲' : '▼'} tu promedio ${av.toFixed(dec)}</small>`;
  let m = $('#pgModal');
  if (!m) { document.body.insertAdjacentHTML('beforeend', '<div class="modal-back" id="pgModal"></div>'); m = $('#pgModal'); m.addEventListener('click', (e) => { if (e.target.id === 'pgModal') m.classList.remove('open'); }); }
  m.innerHTML = `<div class="card modal pg ${g.win ? 'win' : 'loss'}">
    <div class="row between"><div class="row">${champIcon(g.champion, 'lg')}<div><div class="eyebrow">Resumen de tu partida · ${esc(g.queue)} · ${U.fmtTime(g.duration)}</div><h2 style="margin:0;font-size:26px">${g.win ? 'Victoria' : 'Derrota'} con ${esc(g.champion ? g.champion.name : '')}</h2></div></div><div class="grade big ${f.grade}">${f.grade}</div></div>
    <div class="grid g4" style="margin-top:6px">
      <div class="stat"><span>KDA</span><b>${g.kills}/${g.deaths}/${g.assists}</b>${cmp(f.kda, a && a.kda, false, 2)}</div>
      <div class="stat"><span>CS/min</span><b>${f.csMin.toFixed(1)}</b>${cmp(f.csMin, a && a.csMin, false)}</div>
      <div class="stat"><span>Visión/min</span><b>${f.visMin.toFixed(2)}</b>${cmp(f.visMin, a && a.visMin, false, 2)}</div>
      <div class="stat"><span>Muertes</span><b>${g.deaths}</b>${cmp(g.deaths, a && a.deaths, true)}</div>
    </div>
    ${goalResultHtml(pg.goal)}
    ${duelHtml(pg.timeline)}
    ${timelineHtml(pg.timeline)}
    <div class="grid g3" style="overflow:auto">
      <div><b style="color:var(--win)">Bien</b><ul class="clean list-good">${f.good.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div>
      <div><b style="color:var(--loss)">A mejorar</b><ul class="clean list-bad">${f.bad.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div>
      <div><b style="color:var(--gold-hi)">Para la próxima</b><ul class="clean">${f.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </div>
    ${pg.note ? `<div class="pg-note">${champIcon(champByIdUI(pg.note.enemy), 'sm')}<div style="flex:1;min-width:0"><b class="small">Nota sugerida contra ${esc(pg.note.enemyName)}</b><input class="input" id="pgNoteTxt" value="${esc(pg.note.text)}" style="width:100%;margin-top:4px"></div><button class="btn sm gold" id="pgNoteSave">Guardar nota</button></div>` : ''}
    <div class="row" style="justify-content:flex-end"><button class="btn" id="pgNote">${U.svg('plus', 'width="14"')} Nota de matchup</button><button class="btn" id="pgProfile">Ver mi progreso</button><button class="btn gold" id="pgClose">Cerrar</button></div></div>`;
  m.classList.add('open');
  requestAnimationFrame(() => fitChart('tl', m, () => { const old = m.querySelector('.tl:not(.duel)'); if (old) old.outerHTML = timelineHtml(pg.timeline); }));
  if (st.settings.sound) U.beep(g.win ? 'done' : 'soon', st.settings.volume);
  const ns = $('#pgNoteSave'); if (ns) ns.onclick = async () => { const text = $('#pgNoteTxt').value.trim(); if (!text) return; st.mnotes = [{ id: Date.now(), enemy: pg.note.enemy, mine: pg.note.mine, text, date: Date.now() }, ...(st.mnotes || [])]; await call('mnotes:save', st.mnotes); ns.textContent = '✓ Guardada'; ns.disabled = true; renderMnotes(); };
  $('#pgClose').onclick = () => m.classList.remove('open');
  $('#pgProfile').onclick = () => { m.classList.remove('open'); st.profile = null; go('perfil'); };
  $('#pgNote').onclick = () => { m.classList.remove('open'); const opp = g.laneOpponent && champByKeyUI(g.laneOpponent); mnDraft.enemy = opp ? opp.id : null; mnDraft.mine = g.champion ? g.champion.id : null; go('notas'); renderNotas(); setTimeout(() => { const t = $('#mnText'); if (t) { t.focus(); t.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 300); };
}

async function loadProfile() {
  try { st.profile = await call('profile:get'); }
  catch (e) { st.profile = { source: 'manual', riotId: st.settings.riotId, matches: [], manual: [], summary: null, notice: e.message }; }
  renderPerfil();
}
function manualBlock() {
  return `<div class="card" style="margin-top:16px"><div class="eyebrow">Sin cliente ni API key</div><h3>Registrar partida manualmente</h3>
    <div class="grid g4">
      <label class="field">Campeón<button class="btn" id="mChampBtn" style="justify-content:flex-start">Elegir…</button></label>
      <label class="field">Rol<select class="input" id="mRole">${ROLES.map(r => `<option value="${r}">${U.ROLE_NAMES[r]}</option>`).join('')}</select></label>
      <label class="field">Resultado<select class="input" id="mWin"><option value="1">Victoria</option><option value="0">Derrota</option></select></label>
      <label class="field">Duración (min)<input class="input" id="mMin" type="number" min="1" placeholder="30"></label>
      <label class="field">K / D / A<input class="input" id="mKda" placeholder="7/2/9"></label>
      <label class="field">CS total<input class="input" id="mCs" type="number" placeholder="210"></label>
      <label class="field">Puntuación de visión<input class="input" id="mVis" type="number" placeholder="25"></label>
      <label class="field">Asesinatos de tu equipo<input class="input" id="mTeamK" type="number" placeholder="30"></label>
      <label class="field">Daño a campeones<input class="input" id="mDmg" type="number" placeholder="22000"></label>
      <label class="field" style="grid-column: span 3">Notas<input class="input" id="mNotes" placeholder="¿Qué pasó en la partida?"></label>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn gold" id="mSave">${U.svg('plus', 'width="15"')} Guardar partida</button></div>
    <hr class="sep">
    <h3>Pegar historial</h3>
    <div class="muted small" style="margin-bottom:8px">Pega texto copiado de tu historial (una partida por línea, ej. <i>Ahri 7/2/9 210 CS 31 min Victoria</i>). Para capturas de pantalla: abre la imagen, selecciona el texto con la herramienta de recortes de Windows (<b>Win+Shift+S → Acciones de texto</b>) y pégalo aquí.</div>
    <textarea class="input" id="mPaste" placeholder="Ahri 7/2/9 210 CS 31 min Victoria&#10;Zed 3/6/4 180 CS 28 min Derrota"></textarea>
    <div class="row" style="margin-top:10px"><button class="btn" id="mParse">Analizar texto</button><span class="muted small" id="mParseOut"></span></div>
  </div>`;
}
let manualChamp = null;
function bindManual() {
  const btn = $('#mChampBtn'); if (!btn) return;
  btn.onclick = () => openPicker('Campeón jugado', (id) => { manualChamp = id; const c = champByIdUI(id); btn.innerHTML = c ? `${champIcon(c, 'xs')} ${esc(c.name)}` : 'Elegir…'; }, $('#mRole').value);
  $('#mSave').onclick = async () => {
    const kda = ($('#mKda').value.match(/(\d+)\D+(\d+)\D+(\d+)/) || []);
    if (!manualChamp || !kda.length || !$('#mMin').value) { U.toast('Completa campeón, duración y K/D/A.', 'err'); return; }
    const c = champByIdUI(manualChamp);
    st.manual = await call('manual:add', { championKey: c.key, championName: c.name, role: $('#mRole').value, win: $('#mWin').value === '1', minutes: +$('#mMin').value, kills: +kda[1], deaths: +kda[2], assists: +kda[3], cs: +$('#mCs').value || 0, vision: +$('#mVis').value || 0, teamKills: +$('#mTeamK').value || 0, damage: +$('#mDmg').value || 0, notes: $('#mNotes').value });
    U.toast('Partida registrada.'); st.profile = null; loadProfile();
  };
  $('#mParse').onclick = async () => {
    const rows = await call('manual:parse', $('#mPaste').value);
    if (!rows.length) { $('#mParseOut').textContent = 'No encontré partidas (necesito al menos K/D/A como 7/2/9).'; return; }
    const mapped = rows.map(r => { const c = U.dd.champs.find(x => x.name.toLowerCase() === r.championName.toLowerCase() || r.championName.toLowerCase().includes(x.name.toLowerCase())); return { ...r, championKey: c ? c.key : '', championName: c ? c.name : r.championName, role: st.draft.role, notes: r.raw }; });
    st.manual = await call('manual:add', mapped);
    U.toast(rows.length + ' partida(s) importadas.'); st.profile = null; loadProfile();
  };
}

