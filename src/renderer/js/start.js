/* Arranque: va al final, cuando ya existen todas las funciones */
// Cada vez que una página se vuelve a dibujar, su portada se actualiza (sin parpadeo si no cambió)
for (const [fn, v] of [['renderDraft', 'draft'], ['paintDraft', 'draft'], ['renderBuilds', 'builds'], ['buildCard', 'builds'], ['renderRandom', 'random'], ['renderNotas', 'notas'], ['renderEnVivo', 'jugadores'], ['renderFight', 'jugadores'], ['renderGuias', 'guias'], ['renderPerfil', 'perfil'], ['renderJugadores', 'jugadores'], ['renderAjustes', 'ajustes']]) {
  const orig = window[fn]; if (typeof orig !== 'function') continue;
  window[fn] = function (...a) { const r = orig.apply(this, a); try { refreshHero(v); } catch { /* nada */ } return r; };
}
init().catch(e => { document.body.insertAdjacentHTML('beforeend', `<div class="banner err" style="position:fixed;left:20px;bottom:20px;z-index:100">Error al iniciar: ${esc(e.message)}</div>`); console.error(e); });
