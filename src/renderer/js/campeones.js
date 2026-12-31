/* Campeones: builds, guías y randomizer */
// ------------------- Builds -------------------
function renderBuilds() {
  const el = $('#v-builds'); if (!el) return;
  const B = st.build; const c = champByIdUI(B.champ);
  const styles = st.styles || [];
  el.innerHTML = `
  <div class="card fade-in">
    <div class="row">
      <button class="btn gold" id="bPick">${U.svg('search', 'width="16"')} ${c ? 'Cambiar campeón' : 'Elegir campeón'}</button>
      <div class="chips">${ROLES.map(r => `<button class="chip ${B.role === r ? 'on' : ''}" data-brole="${r}" ${c && !c.roles.includes(r) ? 'style="opacity:.55"' : ''}>${U.ROLE_ICON[r]} ${U.ROLE_NAMES[r]}</button>`).join('')}</div>
      <span class="spacer"></span>
      ${c ? `<button class="btn sm" id="bVs" title="Arma una build pensada contra un rival de línea concreto">${U.svg('shield', 'width="14"')} ${B.vs && champByIdUI(B.vs) ? 'Contra: ' + esc(champByIdUI(B.vs).name) + ' ✕' : 'Contra un rival…'}</button>` : ''}
      <label class="row small muted" title="Ajusta ítems según los rivales del Draft"><span class="switch"><input type="checkbox" id="bEnem" ${B.useEnemies ? 'checked' : ''} ${B.style ? 'disabled' : ''}><span></span></span> Usar rivales del draft</label>
    </div>
    <div style="margin-top:12px">${favRow(B.role || 'MIDDLE', 'builds')}</div>
    <hr class="sep">
    <div class="eyebrow">¿Otro estilo? Arma la build completa de un solo tipo</div>
    <div class="chips" style="margin-top:6px">
      <button class="chip ${!B.style ? 'on' : ''}" data-style="">${U.svg('check')} Recomendada</button>
      ${styles.map(x => `<button class="chip ${B.style === x.key ? 'on' : ''}" data-style="${x.key}" title="${esc(x.desc)}">${U.svg(x.icon)} Full ${esc(x.name)}</button>`).join('')}
    </div>
  </div>
  <div id="bOpts" style="margin-top:16px">${c && !B.style ? optsHtml(B) : ''}</div>
  <div id="proOut" style="margin-top:16px"></div>
  <div id="bOut" style="margin-top:16px">${c ? '<div class="skeleton" style="height:200px"></div>' : `<div class="card empty-state">${U.svg('build')}<div>Elige un campeón para ver runas, hechizos y orden de compra.</div></div>`}</div>`;
  $('#bPick').onclick = () => openPicker('Campeón para la build', (id) => { if (!id) return; B.champ = id; B.opt = null; B.options = null; const ch = champByIdUI(id); if (!B.role || !ch.roles.includes(B.role)) B.role = ch.roles[0] || 'MIDDLE'; renderBuilds(); loadBuild(); }, B.role, false);
  $$('[data-brole]', el).forEach(b => b.onclick = () => { B.role = b.dataset.brole; B.opt = null; B.options = null; renderBuilds(); loadBuild(); });
  $$('[data-style]', el).forEach(b => b.onclick = () => { B.style = b.dataset.style || null; renderBuilds(); loadBuild(); });
  bindFavRow(el, B.role || 'MIDDLE', (id) => { if (id) { B.champ = id; B.opt = null; B.options = null; renderBuilds(); loadBuild(); } else renderBuilds(); });
  $('#bEnem').onchange = (e) => { B.useEnemies = e.target.checked; loadBuild(); };
  const vs = $('#bVs'); if (vs) vs.onclick = () => { if (B.vs) { B.vs = null; B.opt = null; renderBuilds(); loadBuild(); return; } openPicker('¿Contra quién juegas en línea?', (id) => { if (!id) return; B.vs = id; B.opt = 'contra'; renderBuilds(); loadBuild(); }, B.role, false); };
  if (B.data && c) buildCard(B.data, $('#bOut'));
  bindOpts();
}
// Tu partida actual (selección de campeones o en vivo): campeón, rol y rivales
function gameCtx() {
  const lg = st.liveGame; const me = lg && lg.players.find(p => p.isMe);
  if (me && me.champion) return { champ: me.champion.id, role: (me.position || '').toUpperCase() || null, enemies: lg.players.filter(p => !p.ally && p.champion).map(p => p.champion.id) };
  const cs = st.champSelect;
  if (cs && cs.myChampion) return { champ: cs.myChampion.id, role: cs.myRole || null, enemies: (cs.theirTeam || []).filter(p => p.champion).map(p => p.champion.id) };
  return null;
}
async function loadBuild() {
  const B = st.build; if (!B.champ) return;
  const forKey = B.champ + ':' + B.role; if (B._optFor !== forKey) { B._optFor = forKey; B.opt = null; }
  try {
    if (B.style) { B.data = await call('style:build', { champ: B.champ, role: B.role, style: B.style }); B.options = null; }
    else {
      // Varias opciones de build: recomendada, la tuya, la de los mejores y los estilos que mejor le quedan
      const g = gameCtx(); const inGame = g && g.champ === B.champ;
      const enemies = inGame ? g.enemies : B.useEnemies ? st.draft.enemies.filter(Boolean) : [];
      B.options = await call('build:options', { champ: B.champ, role: B.role, enemies: B.vs && !enemies.includes(B.vs) ? [...enemies, B.vs] : enemies, vs: B.vs || null });
      const pick = B.options.find(o => o.key === B.opt) || B.options[0];
      B.opt = pick.key; B.data = pick.build;
    }
    const oo = $('#bOpts'); if (oo) oo.innerHTML = B.style ? '' : optsHtml(B); bindOpts();
    buildCard(B.data, $('#bOut'));
    refreshHero('builds');
  } catch (e) { $('#bOut').innerHTML = `<div class="banner err">${esc(e.message)}</div>`; }
  loadPro();
}
function optsHtml(B) {
  if (!B.options) return '<div class="skeleton" style="height:118px;border-radius:18px"></div>';
  return `<div class="sect-title" style="margin-top:6px"><h2>Opciones de build</h2><span>${B.options.length} formas de jugar a ${esc(B.options[0].build.champion.name)} · elige la que te guste</span></div>
  <div class="bopts">${B.options.map(o => `<button class="bopt ${B.opt === o.key ? 'on' : ''}" data-bopt="${esc(o.key)}">
    <div class="row between" style="gap:8px"><b>${esc(o.name)}</b>${o.preview.keystone ? `<img class="bo-key" src="${U.runeImg(o.preview.keystone.icon)}" title="${esc(o.preview.keystone.name)}" alt="">` : ''}</div>
    <small>${esc(o.sub)}</small>
    <div class="bo-items">${o.preview.items.map(it => `<img src="${U.itemImg(it.image)}" title="${esc(it.name)}" alt="">`).join('')}</div></button>`).join('')}</div>`;
}
function bindOpts() {
  const B = st.build;
  $$('[data-bopt]').forEach(b => b.onclick = () => {
    const o = (B.options || []).find(x => x.key === b.dataset.bopt); if (!o) return;
    B.opt = o.key; B.data = o.build;
    $$('[data-bopt]').forEach(x => x.classList.toggle('on', x.dataset.bopt === o.key));
    buildCard(B.data, $('#bOut')); refreshHero('builds');
    // Si es el campeón de tu partida actual, la build elegida pasa al overlay y se queda fija
    const g = gameCtx();
    if (g && g.champ === o.build.champion.id) call('overlay:setCustom', o.build).then(() => U.toast('<b>' + esc(o.name) + '</b> puesta en el overlay. No se cambiará sola en esta partida.')).catch(() => {});
  });
}
// ---- Lo que usan los mejores (estadísticas reales sin API key) ----
async function loadPro() {
  const B = st.build; const el = $('#proOut'); if (!el || !B.champ) return;
  if (st.settings.proStats === false) { el.innerHTML = ''; return; }
  let r; try { r = await call('meta:build', { champ: B.champ, role: B.role }); } catch (e) { el.innerHTML = ''; return; }
  B.pro = r.available ? r : null;
  refreshHero('builds');
  const c = champByIdUI(B.champ);
  if (!r.available) {
    const s = r.status || {}; const p = s.progress;
    el.innerHTML = `<div class="card fade-in pro-card"><div class="row between"><div><div class="eyebrow">Lo que usan los mejores</div><b>${s.running && p ? `Juntando partidas de Retador, Gran Maestro y Maestro… ${p.done}/${p.total} jugadores` : r.games ? `Aún hay pocas partidas de ${esc(c ? c.name : '')} en esta posición (${r.games})` : `Todavía no hay partidas de ${esc(c ? c.name : '')} en esta posición`}</b>
      <div class="muted small" style="margin-top:4px">${s.games ? s.games + ' partidas de ' + s.players + ' jugadores juntadas en el parche ' + esc(s.patch || '') + '. ' : ''}${p && p.error ? esc(p.error) : 'Se junta solo en segundo plano con el cliente abierto (nunca durante una partida). No necesita API key.'}</div></div>
      <button class="btn sm" id="proRefresh">${U.svg('refresh', 'width="14"')} Actualizar</button></div></div>`;
    const rb = $('#proRefresh'); if (rb) rb.onclick = async () => { rb.disabled = true; await call('meta:refresh').catch(() => {}); setTimeout(loadPro, 1500); };
    return;
  }
  const x = r.stats; const src = r.source;
  const bar = (v) => `<span class="pbar"><i style="width:${Math.min(100, v)}%"></i></span>`;
  const wrc = (w) => w >= 53 ? 'up' : w <= 47 ? 'down' : '';
  el.innerHTML = `<div class="card fade-in pro-card">
    <div class="row between"><div><div class="eyebrow">Lo que usan los mejores · ${esc(src.tiers.join(', ').replace('CHALLENGER', 'Retador').replace('GRANDMASTER', 'Gran Maestro').replace('MASTER', 'Maestro'))}</div>
      <h3 style="margin:0">${esc(r.champion.name)} ${esc(r.roleName)}: ${x.games} partidas · <span class="${wrc(x.winrate)}">${x.winrate}% de victorias</span></h3>
      <div class="muted small" style="margin-top:3px">Partidas clasificatorias Solo/Dúo del parche ${esc(r.patch)} de ${src.players} jugadores de élite de tu región${x.games < 20 ? '. Aún son pocas partidas: tómalo con cuidado.' : '.'}</div></div>
      <div class="row"><button class="btn gold" id="proUse">${U.svg('send', 'width="15"')} Usar esta build</button></div></div>
    <div class="grid g3" style="margin-top:14px;align-items:start">
      <div><div class="muted small" style="margin-bottom:6px">Runa clave</div>${x.keystones.map(k => `<div class="prow"><img class="icon sm" src="${U.runeImg(k.icon)}"><span class="ellipsis">${esc(k.name)}</span>${bar(k.usage)}<b>${k.usage}%</b><span class="${wrc(k.winrate)} small">${k.winrate}% V</span></div>`).join('')}
        <div class="muted small" style="margin-top:8px">La página completa más usada: ${x.page.usage}% de las partidas · ${x.page.winrate}% de victorias</div></div>
      <div style="grid-column:span 2"><div class="muted small" style="margin-bottom:6px">Ítems que más completan</div><div class="grid g2" style="gap:6px">${x.items.map(i => `<div class="prow"><img class="icon sm" src="${U.itemImg(i.image)}"><span class="ellipsis">${esc(i.name)}</span>${bar(i.usage)}<b>${i.usage}%</b><span class="${wrc(i.winrate)} small">${i.winrate}% V</span></div>`).join('')}</div>
        <div class="row small" style="margin-top:10px">${x.spells.map(sp => `<span class="row" style="gap:4px">${sp.ids.map(id => U.dd.spells[id] ? `<img class="icon xs" style="width:22px;height:22px" src="${U.spellImg(U.dd.spells[id].image)}">` : '').join('')} ${sp.usage}% · ${sp.winrate}% V</span>`).join('<span class="muted">·</span>')}</div></div>
    </div></div>`;
  $('#proUse').onclick = () => { st.build.data = r; st.build.opt = 'pro'; $$('[data-bopt]').forEach(x => x.classList.toggle('on', x.dataset.bopt === 'pro')); buildCard(r, $('#bOut')); refreshHero('builds'); U.toast('Mostrando la build de los mejores. Puedes importarla abajo.'); $('#bOut').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
function itemStep(it, n) { return `<div class="item-step" title="${esc(it.name)} — ${esc(it.plaintext || '')} (${it.gold} de oro)">${n ? `<span class="n">${n}</span>` : ''}<img src="${U.itemImg(it.image)}" alt=""><small>${esc(it.name)}</small></div>`; }
function runeLine(r, key) { return `<div class="rune-line"><img class="icon rune ${key ? 'key' : ''}" src="${U.runeImg(r.icon)}" alt=""><div><b>${esc(r.name)}</b><small>${esc(stripTags(r.shortDesc || ''))}</small></div></div>`; }
function stripTags(s) { return s.replace(/<[^>]+>/g, ''); }
function recordTag(champId) {
  const c = champByIdUI(champId); const s = st.stats; if (!c || !s) return '';
  const r = s.champs.find(x => x.key === c.key); if (!r) return '';
  return `<span class="tag ${r.wr >= 0.55 ? 'green' : r.wr < 0.45 ? 'red' : ''}">Tu récord: ${r.wins}V ${r.games - r.wins}D · ${Math.round(r.wr * 100)}%</span>`;
}
const FIT = { alto: ['green', 'Encaje alto'], medio: ['', 'Encaje medio'], bajo: ['red', 'Encaje bajo'] };

// Botones para mandar la build al cliente de LoL
function importBar(b, id) {
  const inCs = st.lcu.connected && st.lcu.phase === 'ChampSelect';
  return `<div class="row" id="${id}">
    <button class="btn gold" data-imp="runes" ${st.lcu.connected ? '' : 'disabled title="Abre el cliente de LoL"'}>${U.svg('send', 'width="15"')} Importar runas</button>
    <button class="btn" data-imp="spells" ${inCs ? '' : 'disabled title="Disponible durante la selección de campeones"'}>${U.svg('send', 'width="15"')} Hechizos</button>
    <button class="btn" data-imp="items" ${st.lcu.connected ? '' : 'disabled title="Abre el cliente de LoL"'}>${U.svg('send', 'width="15"')} Ítems a la tienda</button>
    <button class="btn" data-imp="overlay">${U.svg('eye', 'width="15"')} Al overlay</button>
    ${st.lcu.connected ? '' : '<span class="muted small">Abre el cliente de LoL para importar.</span>'}
  </div>`;
}
function bindImport(root, b) {
  $$('[data-imp]', root).forEach(btn => btn.onclick = async () => {
    const kind = btn.dataset.imp; btn.disabled = true;
    try {
      if (kind === 'overlay') { await call('overlay:setCustom', b); U.toast('Build de <b>' + esc(b.champion.name) + '</b> enviada al overlay.'); }
      else U.toast(esc(await call('import:' + kind, b)));
    } catch (e) {
      if (e.status === 'NO_SPACE' && confirm(e.message)) { try { U.toast(esc(await call('import:runes', b, { replace: true }))); } catch (e2) { U.toast(esc(e2.message), 'err'); } }
      else if (e.status !== 'NO_SPACE') U.toast(esc(e.message), 'err');
    }
    btn.disabled = false;
  });
}

// Runas y hechizos opcionales de la build "Contra {rival}": se activan con un botón, no solos
function altHtml(b) {
  const c = b.counter; const a = c && c.alt; if (!a || (!a.runes && !a.spells)) return '';
  const on = b._alt || {};
  const row = (k, label, why) => `<div class="row" style="justify-content:space-between;gap:12px;margin-top:8px"><div><b>${label}</b><div class="muted small">${esc(why)}</div></div><button class="btn sm ${on[k] ? 'primary' : ''}" data-alt="${k}">${on[k] ? '✓ Usando' : 'Usar'}</button></div>`;
  return `<div class="card fade-in" style="margin-top:16px"><div class="eyebrow">Opcional · contra ${esc(c.opponent.name)}</div>
    ${a.runes ? row('runes', 'Runas: ' + a.runes.runes.secondary.map(r => esc(r.name)).join(' + '), a.runes.why) : ''}
    ${a.spells ? row('spells', 'Hechizos: ' + a.spells.spells.map(x => esc(x.name)).join(' + '), a.spells.why) : ''}
    <div class="muted small" style="margin-top:8px">Si los activas, se importan y se mandan al overlay con el resto de la build.</div></div>`;
}
function withAlt(b, k) {
  const base = b._orig || b; const on = { ...(b._alt || {}) }; on[k] = !on[k];
  const a = base.counter.alt; const nb = { ...base, _orig: base, _alt: on };
  if (on.runes && a.runes) nb.runes = a.runes.runes;
  if (on.spells && a.spells) nb.spells = a.spells.spells;
  return nb;
}
// Tus resultados reales con ese campeón: qué objetos y qué parejas de objetos te dan más victorias
async function paintBuildResults(out, b) {
  const el = out.querySelector('.bRes'); if (!el) return;
  let r; try { r = await call('stats:builds', { champ: b.champion.id, role: b.role }); } catch { return; }
  if (!el.isConnected || !r || !r.games) return;
  const head = (t) => `<div class="eyebrow">Tus partidas con ${esc(b.champion.name)}</div><h3>Con qué ganas más</h3>${t}`;
  if (!r.items.length) { el.innerHTML = `<div class="card fade-in" style="margin-top:16px">${head(`<div class="muted small">Llevas ${r.games} partida${r.games === 1 ? '' : 's'} guardada${r.games === 1 ? '' : 's'}. Con ${r.need || 4} o más te digo qué objetos te dan más victorias.</div>`)}</div>`; return; }
  const img = (it) => `<img class="icon sm" title="${esc(it.name)}" src="${U.itemImg(it.image)}">`;
  const row = (icons, name, x) => `<div class="wr-row"><span class="row" style="gap:4px;flex-wrap:nowrap">${icons}</span><span class="ellipsis"><b>${esc(name)}</b></span>${wrBar(x.wr)}<span class="small" style="text-align:right"><b>${Math.round(x.wr * 100)}%</b><br><span class="muted">${x.wins}-${x.games - x.wins}</span></span></div>`;
  el.innerHTML = `<div class="card fade-in" style="margin-top:16px">${head(`<div class="muted small" style="margin-bottom:8px">Tu promedio: ${Math.round(r.wr * 100)}% en ${r.games} partidas.${r.games < 15 ? ' Son pocas: tómalo como una pista, no como regla.' : ''} En partidas largas se alcanzan más objetos, así que los últimos pueden verse mejor de lo que son.</div>`)}
    <div class="grid g2" style="align-items:start"><div><div class="small muted">Por objeto</div>${r.items.map(x => row(img(x.item), x.item.name, x)).join('')}</div>
    <div><div class="small muted">Por pareja de objetos</div>${r.pairs.length ? r.pairs.map(x => row(x.items.map(img).join(''), x.items.map(i => i.name).join(' + '), x)).join('') : '<div class="muted small" style="margin-top:8px">Aún no repites pareja de objetos.</div>'}</div></div></div>`;
}
function buildCard(b, out, opts = {}) {
  if (!out) return;
  const v = b.verification;
  const fit = b.fit ? FIT[b.fit.level] : null;
  out.innerHTML = `
  <div class="card build-hero fade-in">
    <div class="splash" style="background-image:url('${U.splash(b.champion.id)}')"></div><div class="shade"></div>
    <div class="content">${champIcon({ name: b.champion.name, image: b.champion.image }, 'lg')}
      <div style="min-width:0"><div class="eyebrow">${esc(b.roleName)} · ${esc(b.archetypeName)}</div><h2>${esc(b.champion.name)}</h2><div class="muted">${esc(b.champion.title)}</div>
      <div class="row" style="margin-top:10px"><span class="verify">${U.svg('check', 'width="14"')} Verificado en Data Dragon · parche ${esc(v.patch)}</span>${v.replacedItems ? `<span class="tag">${v.replacedItems} ítem(s) reemplazados por cambios del parche</span>` : ''}${fit ? `<span class="tag ${fit[0]}">${fit[1]} con ${esc(b.champion.name)}</span>` : ''}${b.random ? '<span class="tag red">100 % aleatorio</span>' : ''}${recordTag(b.champion.id)}</div></div>
      <span class="spacer"></span><button class="btn star ${isFav(b.champion.id, b.role) ? 'on' : ''}" id="bStar" title="Mis campeones (${U.ROLE_NAMES[b.role]})">★ ${isFav(b.champion.id, b.role) ? 'En Mis campeones' : 'Agregar a Mis campeones'}</button>
    </div>
  </div>
  <div class="card fade-in" style="margin-top:16px">${importBar(b, 'impBar')}</div>
  ${altHtml(b)}
  <div id="guideBox" style="margin-top:16px"><div class="skeleton" style="height:120px"></div></div>
  ${b.fit && b.fit.level !== 'alto' ? `<div class="banner" style="margin-top:16px">${U.svg('warn')}<div>${b.fit.notes.map(esc).join('<br>')}</div></div>` : ''}
  <div class="grid g2" style="margin-top:16px">
    <div class="card fade-in"><h3>Runas</h3>
      <div class="runes">
        <div><div class="row small muted" style="margin-bottom:6px"><img class="icon sm rune" src="${U.runeImg(b.runes.primaryTree.icon)}">${esc(b.runes.primaryTree.name)}</div>${runeLine(b.runes.keystone, true)}${b.runes.primary.map(r => runeLine(r)).join('')}</div>
        <div><div class="row small muted" style="margin-bottom:6px"><img class="icon sm rune" src="${U.runeImg(b.runes.secondaryTree.icon)}">${esc(b.runes.secondaryTree.name)}</div>${b.runes.secondary.map(r => runeLine(r)).join('')}
          <div class="small muted" style="margin-top:10px">Fragmentos: ${b.shards.map(x => esc(x.name || x)).join(' · ')}</div></div>
      </div>
      ${b.runes.notes.length ? `<div class="banner" style="margin-top:10px">${U.svg('info')}<div>${b.runes.notes.map(esc).join('<br>')}</div></div>` : ''}
    </div>
    <div class="card fade-in"><h3>Hechizos de invocador</h3>
      <div class="row">${b.spells.map(s => `<div class="row"><img class="icon" src="${U.spellImg(s.image)}"><div><b>${esc(s.name)}</b><div class="muted small">${s.cooldown}s de enfriamiento</div></div></div>`).join('')}</div>
      <hr class="sep"><h3>Consejos</h3><ul class="clean muted" style="line-height:1.6">${b.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>
  </div>
  <div class="card fade-in" style="margin-top:16px"><h3>Orden de compra</h3>
    <div class="row small muted" style="margin-bottom:8px">Inicio</div>
    <div class="items-flow">${b.start.map(it => itemStep(it)).join('')}</div>
    <div class="row small muted" style="margin:14px 0 8px">Núcleo (en orden)</div>
    <div class="items-flow">${b.core.map((it, i) => itemStep(it, i + 1) + (i < b.core.length - 1 ? '<span class="arrow">➜</span>' : '')).join('')}</div>
  </div>
  ${b.random ? '' : '<div class="bRes"></div>'}
  ${b.situational.length || !b.random ? `<div class="card fade-in" style="margin-top:16px"><h3>${b.style ? 'Más opciones del estilo' : 'Alternativas según el matchup'}</h3>
    ${b.situational.map(s => `<div style="margin-bottom:12px"><div class="small" style="color:var(--gold-hi);margin-bottom:6px">${esc(s.why)}</div><div class="items-flow">${s.items.map(it => itemStep(it)).join('')}</div></div>`).join('') || '<div class="muted">Sin alternativas</div>'}
    ${!b.style && !b.random ? '<div class="muted small">Agrega rivales en el Draft para alternativas más precisas.</div>' : ''}
  </div>` : ''}`;
  bindImport(out, b); paintBuildResults(out, b);
  out.querySelectorAll('[data-alt]').forEach(el => el.onclick = () => {
    const nb = withAlt(b, el.dataset.alt); st.build.data = nb; buildCard(nb, out, opts);
    const g = gameCtx(); if (g && g.champ === nb.champion.id) call('overlay:setCustom', nb).then(() => U.toast('Overlay actualizado.')).catch(() => {});
  });
  const sb = out.querySelector('#bStar'); if (sb) sb.onclick = async () => { await toggleFav(b.champion.id, b.role); buildCard(b, out, opts); if (out.id === 'bOut') renderBuilds(); };
  const enemies = (!b.random && !b.style && st.build.useEnemies) ? st.draft.enemies.filter(Boolean) : [];
  call('guide:champ', { champ: b.champion.id, role: b.role, enemies }).then(g => { const box = out.querySelector('#guideBox'); if (box) box.innerHTML = guideCard(g); bindGuide(box); }).catch(() => { const box = out.querySelector('#guideBox'); if (box) box.innerHTML = ''; });
}

// ------------------- Habilidades y combos -------------------
function keycaps(txt) {
  return esc(txt).replace(/\b(AA|Q1|Q2|Q3|E1|E2|R1|R2|R3|Q|W|E|R|F|P)\b/g, (m) => `<kbd class="cap cap-${m[0]}">${m === 'F' ? 'F (Destello)' : m}</kbd>`).replace(/→/g, '<span class="arrow2">›</span>');
}
function guideCard(g) {
  if (!g || g.missing) return `<div class="card"><h3>Habilidades y combos</h3><div class="muted small">Aún no hay guía para este campeón.</div></div>`;
  const icon = (k) => { const sp = (g.spells || []).find(x => x.key === k); return sp ? `<img class="icon sm" src="${U.spellImg(sp.image)}" title="${esc(sp.name)}">` : ''; };
  const rows = ['Q', 'W', 'E', 'R'].map(k => `<div class="sk-row"><span class="sk-key">${icon(k)}<kbd class="cap cap-${k}">${k}</kbd></span>${g.plan.sequence.map((x, i) => `<span class="sk-cell ${x === k ? 'on cap-' + k : ''}">${x === k ? i + 1 : ''}</span>`).join('')}</div>`).join('');
  return `<div class="card fade-in"><div class="row between"><h3 style="margin:0">Habilidades y combos</h3>${g.generated ? '<span class="tag">Guía generada con sus habilidades oficiales</span>' : ''}</div>
    <div class="row" style="margin:12px 0">${g.passive ? `<div class="sk-ab" title="${esc(g.passive.desc)}"><img class="icon" src="${U.passiveImg(g.passive.image)}"><small>P · ${esc(g.passive.name)}</small></div>` : ''}${(g.spells || []).map(sp => `<div class="sk-ab" title="${esc(sp.desc)}"><img class="icon" src="${U.spellImg(sp.image)}"><small>${sp.key} · ${esc(sp.name)}</small></div>`).join('')}</div>
    <div class="grid g2">
      <div><div class="eyebrow">Orden de habilidades para esta partida</div>
        <div class="row" style="margin:6px 0 10px">${g.plan.max.map((k, i) => `${i ? '<span class="arrow2">›</span>' : ''}<kbd class="cap cap-${k}">${k}</kbd>`).join('')}<span class="muted small">· R en 6, 11 y 16</span></div>
        <div class="sk-grid">${rows}</div>
        ${g.plan.notes.length ? `<ul class="clean muted small" style="margin-top:10px">${g.plan.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      </div>
      <div><div class="eyebrow">Combos</div>
        <div class="chips" style="margin:6px 0 10px" data-combotabs>${[['facil', 'Fácil'], ['medio', 'Medio'], ['dificil', 'Difícil']].map(([k, n], i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-ctab="${k}">${n}</button>`).join('')}</div>
        ${['facil', 'medio', 'dificil'].map((k, i) => `<div class="combo ${i === 0 ? '' : 'hide'}" data-combo="${k}">${keycaps(g.combos[k] || '—')}</div>`).join('')}
        <div class="muted small" style="margin-top:10px">AA = ataque básico · F = Destello · Practica los combos en la Herramienta de práctica antes de usarlos en partida.</div>
      </div>
    </div></div>`;
}
function bindGuide(root) {
  $$('[data-ctab]', root).forEach(b => b.onclick = () => {
    $$('[data-ctab]', root).forEach(x => x.classList.toggle('on', x === b));
    $$('[data-combo]', root).forEach(c => c.classList.toggle('hide', c.dataset.combo !== b.dataset.ctab));
  });
}

// ------------------- Guías -------------------
const GU = { sub: 'juego', cat: '', q: '', open: null, champ: null, role: null };
function renderGuias() {
  const el = $('#v-guias'); if (!el) return;
  const cats = [...new Set((window.GUIDES || []).map(g => g.cat))];
  el.innerHTML = `
  <div class="row between" style="margin-bottom:4px"><div class="muted small">Elige qué quieres ver:</div>
    <div class="chips"><button class="chip ${GU.sub === 'juego' ? 'on' : ''}" data-gsub="juego">${U.svg('book')} Guías de juego</button><button class="chip ${GU.sub === 'combos' ? 'on' : ''}" data-gsub="combos">${U.svg('sword')} Combos por campeón</button></div></div>
  <div id="guOut" style="margin-top:16px"></div>`;
  $$('[data-gsub]', el).forEach(b => b.onclick = () => { GU.sub = b.dataset.gsub; renderGuias(); });
  const out = $('#guOut');
  if (GU.sub === 'combos') {
    const c = champByIdUI(GU.champ);
    out.innerHTML = `<div class="card"><div class="row"><button class="btn gold" id="guPick">${U.svg('search', 'width="16"')} ${c ? 'Cambiar campeón' : 'Elegir campeón'}</button>${c ? `${champIcon(c, 'sm')}<b>${esc(c.name)}</b>` : ''}<div class="chips">${ROLES.map(r => `<button class="chip ${GU.role === r ? 'on' : ''}" data-grole="${r}">${U.ROLE_ICON[r]} ${U.ROLE_NAMES[r]}</button>`).join('')}</div></div>
      <div class="muted small" style="margin-top:8px">El orden de habilidades se ajusta con los rivales del Draft y, durante la partida, el overlay te dice cuál subir en cada nivel.</div></div><div id="guChamp" style="margin-top:16px">${c ? '<div class="skeleton" style="height:200px"></div>' : ''}</div>`;
    $('#guPick').onclick = () => openPicker('Campeón', (id) => { if (!id) return; GU.champ = id; const ch = champByIdUI(id); if (!GU.role || !ch.roles.includes(GU.role)) GU.role = ch.roles[0] || 'MIDDLE'; renderGuias(); }, GU.role, false);
    $$('[data-grole]', out).forEach(b => b.onclick = () => { GU.role = b.dataset.grole; renderGuias(); });
    if (c) call('guide:champ', { champ: c.id, role: GU.role, enemies: st.draft.enemies.filter(Boolean) }).then(g => { const box = $('#guChamp'); box.innerHTML = guideCard(g); bindGuide(box); }).catch(e => { $('#guChamp').innerHTML = `<div class="banner err">${esc(e.message)}</div>`; });
    return;
  }
  const q = GU.q.toLowerCase();
  const list = (window.GUIDES || []).filter(g => (!GU.cat || g.cat === GU.cat) && (!q || (g.title + ' ' + g.intro + ' ' + g.sections.map(x => x.h + ' ' + x.p.join(' ')).join(' ')).toLowerCase().includes(q)));
  out.innerHTML = `<div class="row" style="margin-bottom:14px"><input class="input" id="guQ" placeholder="Buscar (ej. congelar, dragón, visión)…" value="${esc(GU.q)}" style="flex:1;min-width:220px"><div class="chips"><button class="chip ${!GU.cat ? 'on' : ''}" data-gcat="">Todas</button>${cats.map(c => `<button class="chip ${GU.cat === c ? 'on' : ''}" data-gcat="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    <div class="grid g3 stagger">${list.map(g => `<div class="card lift guide-card ${GU.open === g.id ? 'open' : ''}" data-guide="${g.id}"><div class="row between"><span class="tag">${esc(g.cat)}</span><span class="tag ${g.level === 'Avanzado' ? 'red' : g.level === 'Medio' ? '' : 'green'}">${esc(g.level)}</span></div>
      <h3 style="margin:10px 0 6px">${esc(g.title)}</h3><div class="muted small" style="line-height:1.5">${esc(g.intro)}</div><div class="small" style="margin-top:10px;color:var(--gold-2)">Leer guía ›</div></div>`).join('') || '<div class="muted">Sin resultados.</div>'}</div>
    <div id="guRead"></div>`;
  const qi = $('#guQ'); qi.oninput = () => { GU.q = qi.value; clearTimeout(GU._t); GU._t = setTimeout(() => { renderGuias(); const n = $('#guQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  $$('[data-gcat]', out).forEach(b => b.onclick = () => { GU.cat = b.dataset.gcat; renderGuias(); });
  $$('[data-guide]', out).forEach(c => c.onclick = () => { GU.open = c.dataset.guide; showGuide(GU.open); });
  if (GU.open) showGuide(GU.open, true);
}
function showGuide(id, noScroll) {
  const g = (window.GUIDES || []).find(x => x.id === id); const box = $('#guRead'); if (!g || !box) return;
  box.innerHTML = `<div class="card fade-in guide-read" style="margin-top:16px"><div class="row between"><div><div class="eyebrow">${esc(g.cat)} · ${esc(g.level)}</div><h2 style="margin:0">${esc(g.title)}</h2></div><button class="btn sm ghost" id="guClose">Cerrar</button></div>
    <p class="muted" style="line-height:1.6">${esc(g.intro)}</p>
    <div class="grid g2">${g.sections.map(sec => `<div class="guide-sec"><h3>${esc(sec.h)}</h3><ul class="clean" style="line-height:1.65">${sec.p.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div></div>`;
  $('#guClose').onclick = () => { GU.open = null; box.innerHTML = ''; };
  if (!noScroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ------------------- Randomizer -------------------
const RND = { champ: null, role: null, playable: true, data: null, spinning: false };
function renderRandom() {
  const el = $('#v-random'); if (!el) return;
  const c = champByIdUI(RND.champ);
  el.innerHTML = `
  <div class="card fade-in rnd-hero">
    <div class="row between">
      <div><div class="eyebrow">Modo caos</div><div class="muted" style="margin-top:2px">Campeón, posición, runas, fragmentos, hechizos e ítems al azar (todo existe en el parche actual).</div></div>
      <button class="btn gold rnd-go" id="rGo">${U.svg('refresh', 'width="18"')} ¡Girar!</button>
    </div>
    <hr class="sep">
    <div class="row">
      <span class="muted small">Campeón:</span>
      <button class="btn sm" id="rChamp">${c ? champIcon(c, 'xs') + ' ' + esc(c.name) : 'Aleatorio'}</button>
      ${c ? '<button class="btn sm ghost" id="rChampX">Quitar</button>' : ''}
      <span class="muted small" style="margin-left:10px">Posición:</span>
      <div class="chips"><button class="chip ${!RND.role ? 'on' : ''}" data-rrole="">Aleatoria</button>${ROLES.map(r => `<button class="chip ${RND.role === r ? 'on' : ''}" data-rrole="${r}">${U.ROLE_ICON[r]} ${U.ROLE_NAMES[r]}</button>`).join('')}</div>
    </div>
    <label class="row small muted" style="margin-top:12px" title="Si está activo: en jungla siempre sale Castigo y el objeto de mascota; en support, el objeto de support. Lo demás sigue siendo al azar."><span class="switch"><input type="checkbox" id="rPlay" ${RND.playable ? 'checked' : ''}><span></span></span> Reglas mínimas para poder jugar (Castigo en jungla, objeto de support)</label>
  </div>
  <div class="rnd-slot card" id="rSlot" style="margin-top:16px;${RND.data ? 'display:none' : ''}">
    <div class="rnd-reel" id="rReel">${U.svg('refresh', 'width="40" height="40"')}</div>
    <div class="muted">Pulsa <b>¡Girar!</b> para sortear tu partida.</div>
  </div>
  <div id="rOut" style="margin-top:16px"></div>`;
  $('#rGo').onclick = spinRandom;
  $('#rChamp').onclick = () => openPicker('Fijar campeón', (id) => { RND.champ = id; renderRandom(); }, null, true);
  const x = $('#rChampX'); if (x) x.onclick = () => { RND.champ = null; renderRandom(); };
  $$('[data-rrole]', el).forEach(b => b.onclick = () => { RND.role = b.dataset.rrole || null; renderRandom(); });
  $('#rPlay').onchange = (e) => { RND.playable = e.target.checked; };
  if (RND.data) buildCard(RND.data, $('#rOut'));
}
async function spinRandom() {
  if (RND.spinning || !U.dd || !U.dd.champs.length) return;
  RND.spinning = true;
  const slot = $('#rSlot'); const reel = $('#rReel'); const out = $('#rOut');
  slot.style.display = ''; out.innerHTML = ''; slot.classList.add('spinning');
  const result = call('random:roll', { champ: RND.champ, role: RND.role, playable: RND.playable });
  const pool = U.dd.champs; const t0 = performance.now(); let delay = 40;
  await new Promise((res) => {
    const step = () => {
      const c = pool[Math.floor(Math.random() * pool.length)];
      reel.innerHTML = `<img src="${U.champImg(c.image)}" alt=""><b>${esc(c.name)}</b>`;
      if (st.settings.sound) U.beep('tick', (st.settings.volume || 0.5) * 0.5);
      const el = performance.now() - t0;
      if (el > 1700) return res();
      delay = 40 + (el / 1700) * 160;
      setTimeout(step, delay);
    };
    step();
  });
  try {
    RND.data = await result;
    const c = RND.data.champion;
    refreshHero('random');
    reel.innerHTML = `<img src="${U.champImg(c.image)}" alt=""><b>${esc(c.name)}</b><span class="tag">${esc(RND.data.roleName)}</span>`;
    slot.classList.remove('spinning'); slot.classList.add('landed');
    if (st.settings.sound) U.beep('done', st.settings.volume);
    setTimeout(() => { slot.classList.remove('landed'); slot.style.display = 'none'; buildCard(RND.data, out); out.classList.add('stagger'); }, 900);
  } catch (e) { out.innerHTML = `<div class="banner err">${esc(e.message)}</div>`; slot.classList.remove('spinning'); }
  RND.spinning = false;
}

