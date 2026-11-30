/* Bienvenida: guía corta la primera vez que se abre la app (se puede volver a ver en Ajustes → Sistema) */
const WL = { step: 0, pressed: false, ready: false };
function showWelcome() {
  WL.step = 0; WL.pressed = false;
  let m = $('#wlModal');
  if (!m) {
    document.body.insertAdjacentHTML('beforeend', '<div class="modal-back" id="wlModal"></div>');
    m = $('#wlModal');
    if (!WL.ready) { WL.ready = true; window.lol.on('shortcutPressed', ({ name }) => { if (name === 'toggleOverlay' && $('#wlModal.open')) { WL.pressed = true; paintWelcome(); } }); }
  }
  m.classList.add('open');
  paintWelcome();
}
const WL_STEPS = ['hola', 'rol', 'bordes', 'atajo', 'opciones', 'listo'];
function paintWelcome() {
  const m = $('#wlModal'); if (!m) return;
  const s = st.settings; const step = WL_STEPS[WL.step];
  const sw = (id, on, label, hint) => `<label class="wl-opt"><span class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></span><div><b>${label}</b><small>${hint}</small></div></label>`;
  const body = {
    hola: `<div class="wl-hero art-fit" style="--art:url('${U.splash('Bard')}')"></div>
      <div class="eyebrow">Bienvenido a</div><h1 class="wl-title">Soporte LoL</h1>
      <p class="muted">Tu asistente para League of Legends, todo en español y sin API key. En 1 minuto lo dejamos listo.</p>
      <div class="wl-feats">
        <div>${U.svg('draft')}<b>Draft</b><small>A quién banear y elegir en cada turno.</small></div>
        <div>${U.svg('build')}<b>Builds y runas</b><small>Se importan al cliente con un clic.</small></div>
        <div>${U.svg('users')}<b>Jugadores</b><small>Rango y debilidades de los 10 al cargar.</small></div>
        <div>${U.svg('eye')}<b>Overlay</b><small>Encima del juego: build, peleas y timers.</small></div>
      </div>`,
    rol: `<div class="eyebrow">Paso 1 de 4</div><h2>¿Qué rol juegas más?</h2><p class="muted">Lo uso para el Draft, las builds y tus consejos. Puedes cambiarlo cuando quieras.</p>
      <div class="wl-roles">${ROLES.map(r => `<button class="wl-role ${s.role === r ? 'on' : ''}" data-wlrole="${r}">${U.ROLE_ICON[r]}<span>${U.ROLE_NAMES[r]}</span></button>`).join('')}</div>`,
    bordes: `<div class="eyebrow">Paso 2 de 4</div><h2>Pon LoL en modo "Sin bordes"</h2><p class="muted">Si el juego está en pantalla completa, tapa el overlay. Solo se hace una vez:</p>
      <ol class="wl-steps"><li>Entra a una partida (o a la práctica) y presiona <span class="kbd"><kbd>Esc</kbd></span>.</li><li>Ve a <b>Video</b>.</li><li>En <b>Modo de ventana</b> elige <b>Sin bordes</b> y acepta.</li></ol>
      <div class="banner info">${U.svg('info')}<div>No cambia tus FPS: es igual de fluido que pantalla completa.</div></div>`,
    atajo: `<div class="eyebrow">Paso 3 de 4</div><h2>Prueba tu atajo</h2><p class="muted">Con este atajo muestras u ocultas el overlay, aunque estés dentro del juego.</p>
      <div class="wl-key ${WL.pressed ? 'ok' : ''}"><span class="kbd big">${sc(s.shortcuts.toggleOverlay)}</span><div>${WL.pressed ? `${U.svg('check')} <b>¡Funciona!</b> Vuelve a presionarlo para ocultar el overlay.` : 'Presiónalo ahora…'}</div></div>
      <p class="muted small">El otro atajo, <span class="kbd">${sc(s.shortcuts.toggleClickThrough)}</span>, hace que el mouse atraviese el overlay para que no estorbe. Los puedes cambiar en Ajustes.</p>`,
    opciones: `<div class="eyebrow">Paso 4 de 4</div><h2>Elige qué quieres</h2><p class="muted">Todo se puede cambiar después en Ajustes.</p>
      <div class="wl-opts">
        ${sw('wlAcc', s.autoAccept, 'Aceptar partida automáticamente', 'Por si te paras cuando sale la partida.')}
        ${sw('wlLane', s.laneTips !== false, 'Consejos contra tu rival de línea', 'Qué evitar y cuándo pelear contra él.')}
        ${sw('wlGoal', (s.goals || {}).on, 'Objetivo por partida', 'Una meta concreta para mejorar en cada partida.')}
        ${sw('wlPool', (s.pool || {}).on, 'Tu pool ideal', 'Te aviso si eliges un campeón que te va mal.')}
        ${sw('wlVoice', (s.voice || {}).on, 'Avisos por voz', 'Dragón, Barón, Flash del rival y más, en voz alta.')}
        ${sw('wlImp', s.autoImport, 'Importar runas y hechizos solos', 'Al fijar tu campeón, sin tocar nada.')}
      </div>`,
    listo: `<div class="wl-hero art-fit" style="--art:url('${U.splash('Jinx')}')"></div>
      <div class="eyebrow">Todo listo</div><h1 class="wl-title">¡A jugar!</h1>
      <p class="muted">Abre el cliente de LoL y la app se conecta sola. Así se usa:</p>
      <ul class="wl-list"><li><b>En la selección</b>, abre <b>Draft</b>: te dice a quién banear y elegir.</li><li><b>Al cargar la partida</b>, en <b>Jugadores</b> ves a los 10 y a tu rival de línea.</li><li><b>Jugando</b>, todo está en el overlay (<span class="kbd">${sc(s.shortcuts.toggleOverlay)}</span>).</li><li><b>Al terminar</b>, te sale un resumen y tu avance queda en <b>Progreso</b>.</li></ul>`
  }[step];
  const last = WL.step === WL_STEPS.length - 1;
  m.innerHTML = `<div class="card modal wl">
    <div class="wl-body">${body}</div>
    <div class="wl-foot"><div class="wl-dots">${WL_STEPS.map((_, i) => `<span class="${i === WL.step ? 'on' : i < WL.step ? 'done' : ''}"></span>`).join('')}</div>
      <div class="row">${WL.step === 0 ? '<button class="btn ghost" id="wlSkip">Saltar</button>' : '<button class="btn ghost" id="wlBack">Atrás</button>'}<button class="btn gold" id="wlNext">${last ? 'Empezar' : WL.step === 0 ? 'Comenzar' : 'Siguiente'}</button></div></div></div>`;
  const set = async (patch) => { st.settings = await call('settings:set', patch); };
  $$('[data-wlrole]', m).forEach(b => b.onclick = async () => { await set({ role: b.dataset.wlrole }); st.draft.role = b.dataset.wlrole; paintWelcome(); });
  const bind = (id, fn) => { const x = $('#' + id, m); if (x) x.onchange = (e) => fn(e.target.checked); };
  bind('wlAcc', (v) => set({ autoAccept: v })); bind('wlLane', (v) => set({ laneTips: v })); bind('wlGoal', (v) => set({ goals: { on: v } }));
  bind('wlPool', (v) => set({ pool: { on: v } })); bind('wlVoice', (v) => set({ voice: { on: v } })); bind('wlImp', (v) => set({ autoImport: v }));
  const close = async () => { $('#wlModal').classList.remove('open'); await set({ onboarded: true }); renderAll(); loadCoach().catch(() => {}); };
  const sk = $('#wlSkip', m); if (sk) sk.onclick = close;
  const bk = $('#wlBack', m); if (bk) bk.onclick = () => { WL.step--; paintWelcome(); };
  $('#wlNext', m).onclick = () => { if (last) close(); else { WL.step++; paintWelcome(); } };
}
