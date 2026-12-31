/* Coach: objetivo por partida y pool ideal (los dos son opcionales y se activan aquí o en Ajustes) */
const GOAL_ICON = { deaths: 'shield', cs: 'sword', vision: 'eye', kp: 'users' };
async function loadCoach() {
  try { st.goals = await call('coach:goals'); } catch { /* sin datos */ }
  paintGoals();
  if (st.settings.pool && st.settings.pool.on) { try { st.pool = await call('coach:pool'); } catch { st.pool = null; } }
  paintPool();
}
function paintGoals() {
  const el = $('#goalBox'); if (!el || !st.settings) return;
  const on = !!(st.settings.goals && st.settings.goals.on);
  const g = st.goals || {}; const goal = g.current || g.preview;
  if (!on) {
    el.innerHTML = `<div class="card fade-in coach-off">${U.svg('target', 'width="26"')}<div><div class="eyebrow">Opcional</div><h3 style="margin:0">Objetivo por partida</h3><p class="muted small">Antes de cada partida te pongo <b>una sola meta</b> sacada de tu punto más flojo (muertes, farmeo, visión o participación). La ves en el Draft y en el overlay con tu avance en vivo, y al final te digo si la cumpliste.</p><button class="btn gold sm" id="gOn">Activar</button></div></div>`;
    $('#gOn').onclick = async () => { st.settings = await call('settings:set', { goals: { on: true } }); loadCoach(); U.toast('Objetivo por partida activado.'); };
    return;
  }
  const recent = (g.recent || []).map(h => `<span class="goal-dot ${h.ok ? 'ok' : 'no'}" title="${esc(h.text)} · lograste ${esc(h.shown)}">${h.ok ? '✓' : '✕'}</span>`).join('');
  el.innerHTML = `<div class="card fade-in goal-card">
    <div class="row between"><div><div class="eyebrow">${g.current ? 'Objetivo de tu próxima partida' : 'Tu siguiente objetivo'}</div><h3 style="margin:0">Objetivo por partida</h3></div>
      <div class="row"><button class="btn sm ghost" id="gNew" title="Cambiar a otro objetivo">${U.svg('refresh', 'width="14"')} Otro</button><button class="btn sm ghost" id="gOff" title="Desactivar">Desactivar</button></div></div>
    ${goal ? `<div class="goal-big">${U.svg(GOAL_ICON[goal.metric] || 'target', 'width="22"')}<div><b>${esc(goal.text)}</b><div class="muted small">${esc(goal.why || '')}</div><div class="small" style="margin-top:4px">${esc(goal.tip || '')}</div></div></div>` : '<div class="muted small">Juega unas partidas para calcular tu objetivo.</div>'}
    <div class="row between" style="margin-top:12px"><div class="small"><b>${g.streak || 0}</b> seguidas cumplidas · <b>${g.done || 0}/${g.total || 0}</b> en las últimas</div><div class="goal-dots">${recent}</div></div></div>`;
  $('#gNew').onclick = async () => { st.goals = await call('coach:newGoal'); paintGoals(); };
  $('#gOff').onclick = async () => { st.settings = await call('settings:set', { goals: { on: false } }); paintGoals(); };
}
function goalResultHtml(r) {
  if (!r) return '';
  const sm = r.summary || {};
  return `<div class="goal-result ${r.ok ? 'ok' : 'no'}">${U.svg('target', 'width="20"')}<div style="flex:1"><b>${r.ok ? 'Objetivo cumplido' : 'Objetivo no cumplido'}:</b> ${esc(r.text)} <span class="muted">· hiciste ${esc(r.shown)}</span></div>${sm.streak > 1 ? `<span class="pill">${sm.streak} seguidas</span>` : ''}</div>`;
}
function paintPool() {
  const el = $('#poolBox'); if (!el || !st.settings) return;
  const on = !!(st.settings.pool && st.settings.pool.on);
  if (!on) {
    el.innerHTML = `<div class="card fade-in coach-off">${U.svg('layers', 'width="26"')}<div><div class="eyebrow">Opcional</div><h3 style="margin:0">Tu pool ideal</h3><p class="muted small">2 o 3 campeones por rol con los que más ganas (y si te faltan, los que mejor van entre los mejores jugadores). En la selección te aviso si estás por elegir uno que te ha ido mal.</p><button class="btn gold sm" id="plOn">Activar</button></div></div>`;
    $('#plOn').onclick = async () => { st.settings = await call('settings:set', { pool: { on: true } }); loadCoach(); U.toast('Pool ideal activado.'); };
    return;
  }
  const pool = st.pool;
  if (!pool) { el.innerHTML = '<div class="card"><div class="skeleton" style="height:120px"></div></div>'; return; }
  el.innerHTML = `<div class="card fade-in pool-card"><div class="row between"><div><div class="eyebrow">Con lo que más ganas</div><h3 style="margin:0">Tu pool ideal</h3></div><button class="btn sm ghost" id="plOff">Desactivar</button></div>
    ${pool.map(b => `<div class="pool-role"><div class="pool-rh">${U.ROLE_ICON ? U.ROLE_ICON[b.role] || '' : ''}<b>${esc(b.roleName)}</b><span class="muted small">${b.games} partidas</span></div>
      <div class="pool-picks">${b.picks.map(p => `<button class="pool-pick ${p.source}" data-pbuild="${p.champion.id}" data-prole="${b.role}" title="Ver build">${champIcon(p.champion, 'sm')}<div><b>${esc(p.champion.name)}</b><small>${esc(p.reason)}</small></div>${p.source === 'meta' ? '<span class="tag">probar</span>' : ''}</button>`).join('') || '<span class="muted small">Aún no hay datos suficientes.</span>'}</div>
      ${b.avoid.length ? `<div class="pool-avoid small"><span class="muted">Te cuesta con:</span> ${b.avoid.map(a => `<span class="chip bad">${esc(a.champion.name)} · ${esc(a.reason)}</span>`).join(' ')}</div>` : ''}</div>`).join('')}</div>`;
  $('#plOff').onclick = async () => { st.settings = await call('settings:set', { pool: { on: false } }); paintPool(); };
  $$('[data-pbuild]', el).forEach(b => b.onclick = () => { st.build.champ = b.dataset.pbuild; st.build.role = b.dataset.prole; st.build.style = null; go('builds'); loadBuild(); });
}
