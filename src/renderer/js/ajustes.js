/* Ajustes */
// ------------------- Ajustes -------------------
const PLATFORMS = [['la1', 'LAN (Latinoamérica Norte)', 'americas'], ['la2', 'LAS (Latinoamérica Sur)', 'americas'], ['na1', 'NA (Norteamérica)', 'americas'], ['br1', 'BR (Brasil)', 'americas'], ['euw1', 'EUW', 'europe'], ['eun1', 'EUNE', 'europe'], ['tr1', 'TR', 'europe'], ['ru', 'RU', 'europe'], ['kr', 'KR (Corea)', 'asia'], ['jp1', 'JP', 'asia'], ['oc1', 'OCE', 'sea'], ['sg2', 'SEA', 'sea'], ['tw2', 'TW', 'sea'], ['vn2', 'VN', 'sea'], ['me1', 'ME', 'europe']];
function renderAjustes() {
  const el = $('#v-ajustes'); if (!el || !st.settings) return;
  const s = st.settings; const ss = st.shortcutStatus || {};
  el.innerHTML = `
  <div class="chips aj-filter">${[['todo', 'Todo'], ['atajos', 'Atajos y overlay'], ['partida', 'Partida'], ['coach', 'Coach'], ['cuenta', 'Cuenta'], ['sistema', 'Sistema']].map(([k, n]) => `<button class="chip ${(st.ajSec || 'todo') === k ? 'on' : ''}" data-ajsec="${k}">${n}</button>`).join('')}</div>
  <section class="aj-sec" data-sec="atajos" ${(st.ajSec || 'todo') !== 'todo' && st.ajSec !== 'atajos' ? 'hidden' : ''}><div class="sect-title"><h2>Atajos y overlay</h2><span>Lo que ves encima del juego</span></div>
  <div class="grid g2">
    <div class="card fade-in"><div class="eyebrow">Atajos globales</div><h2>Funcionan aunque LoL tenga el foco</h2>
      ${shortcutRow('toggleOverlay', 'Mostrar / ocultar overlay', s.shortcuts.toggleOverlay, ss.toggleOverlay)}
      ${shortcutRow('toggleClickThrough', 'Clics a través (el overlay no estorba el mouse)', s.shortcuts.toggleClickThrough, ss.toggleClickThrough)}
      <div id="scWarn"></div>
      <div class="banner info" style="margin-top:10px">${U.svg('info')}<div><b>Pruébalos aquí:</b> presiona tu atajo y la fila se ilumina en verde. Si se ilumina, también funcionará dentro de LoL (en modo de ventana <b>Sin bordes</b>).</div></div>
      <div class="row between" style="margin-top:10px"><div class="muted small" style="line-height:1.5">Toca "Cambiar" y presiona la combinación. Recomendado: <b>Alt+Shift+letra</b>. No se permiten combinaciones de Windows como Ctrl+C o Ctrl+V.</div><button class="btn sm ghost" id="scReset">Restablecer</button></div>
    </div>
    <div class="card fade-in"><div class="eyebrow">Overlay</div><h2>Apariencia y sonido</h2>
      <label class="field"><span>Opacidad del overlay: <b id="opV">${Math.round(s.overlay.opacity * 100)}%</b></span><input type="range" id="sOp" min="40" max="100" value="${Math.round(s.overlay.opacity * 100)}"></label>
      <div class="row" style="margin-top:12px"><label class="row"><span class="switch"><input type="checkbox" id="sSound" ${s.sound ? 'checked' : ''}><span></span></span> Sonido en timers</label><button class="btn sm" id="sTest">Probar sonido</button></div>
      <label class="field" style="margin-top:10px">Volumen<input type="range" id="sVol" min="0" max="100" value="${Math.round(s.volume * 100)}"></label>
      <div class="row" style="margin-top:12px"><label class="row"><span class="switch"><input type="checkbox" id="sAuto" ${s.autoImport ? 'checked' : ''}><span></span></span> Importar runas y hechizos solos al fijar campeón</label></div>
      <div class="row" style="margin-top:12px"><label class="row"><span class="switch"><input type="checkbox" id="sTray" ${s.closeToTray === true ? 'checked' : ''}><span></span></span> Al cerrar, seguir en segundo plano (bandeja del sistema)</label></div>
      <div class="banner" style="margin-top:12px">${U.svg('warn')}<div>LoL debe estar en modo <b>Sin bordes</b> o <b>Ventana</b>. En pantalla completa exclusiva el juego tapa cualquier overlay.</div></div>
    </div>
    <div class="card fade-in"><div class="eyebrow">Overlay</div><h2>Estilo, tamaño y secciones</h2>
      <div class="row" style="margin-bottom:10px"><span class="muted small">Estilo:</span><div class="chips">${[['nuevo', 'Nuevo (cambia según el momento)'], ['clasico', 'Clásico']].map(([k, n]) => `<button class="chip ${(s.overlayStyle || 'nuevo') === k ? 'on' : ''}" data-ovstyle="${k}">${n}</button>`).join('')}</div></div>
      <label class="row small" style="margin-bottom:10px"><span class="switch"><input type="checkbox" id="sOvMini" ${(s.overlayLayout || {}).mini ? 'checked' : ''}><span></span></span> Modo mini (siguiente objeto, tu objetivo, tu rival y el siguiente timer)</label>
      <div class="chips">${[['compacto', 'Compacto'], ['normal', 'Normal'], ['grande', 'Grande']].map(([k, n]) => `<button class="chip ${((s.overlayLayout || {}).size || 'normal') === k ? 'on' : ''}" data-ovsize="${k}">${n}</button>`).join('')}</div>
      <div class="grid g2" style="margin-top:10px;gap:4px">${[['goal', 'Objetivo de la partida'], ['rival', 'Tu rival de línea'], ['scout', 'Jugadores al cargar la partida'], ['fight', 'Peleas: prioridad e ítems'], ['draft', 'Draft (bans y picks)'], ['champ', 'Campeón y hechizos'], ['runes', 'Runas'], ['build', 'Build'], ['buy', 'Aviso «Comprar ahora»'], ['skill', 'Habilidades'], ['notes', 'Notas de matchup'], ['timers', 'Timers'], ['quick', 'Nota rápida']].map(([k, n]) => `<label class="row small"><input type="checkbox" data-ovsec="${k}" ${((s.overlayLayout || {}).sections || {})[k] !== false ? 'checked' : ''} style="accent-color:var(--gold)"> ${n}</label>`).join('')}</div></div>
  </div></section>
  <section class="aj-sec" data-sec="partida" ${(st.ajSec || 'todo') !== 'todo' && st.ajSec !== 'partida' ? 'hidden' : ''}><div class="sect-title"><h2>Partida</h2><span>Cola, rival de línea, recordatorios y voz</span></div>
  <div class="grid g2">
    <div class="card fade-in"><div class="eyebrow">Cola</div><h2>Aceptar partida automáticamente</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sAcc" ${s.autoAccept ? 'checked' : ''}><span></span></span> Aceptar la partida cuando salga (si no la aceptas o rechazas tú antes)</label>
      <label class="row small" style="margin-top:10px">Esperar <select class="input" id="sAccDelay" style="width:90px">${[0, 1, 2, 3, 5, 8].map(n => `<option value="${n}" ${Number(s.autoAcceptDelay ?? 2) === n ? 'selected' : ''}>${n} s</option>`).join('')}</select> antes de aceptar</label></div>
    <div class="card fade-in"><div class="eyebrow">Al cargar la partida</div><h2>Pantalla de carga</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sLoad" ${s.loadingScreen !== false ? 'checked' : ''}><span></span></span> Mostrar a los 10 jugadores sobre la pantalla de carga</label>
      <div class="muted small" style="margin-top:8px;line-height:1.5">Rango, % de victorias, cómo le va con su campeón y una fortaleza (aliados) o debilidad (rivales) de cada uno, encima de su tarjeta. Aparece sola en la pantalla de carga, se esconde si cambias a otra ventana y se quita sola al empezar la partida; no estorba al mouse. Si la apagas, los jugadores vuelven a salir en el overlay.</div>
      <div class="row" style="margin-top:10px;gap:8px"><button class="btn sm gold" id="sLoadCal">${U.svg('edit', 'width="14"')} Acomodar recuadros</button><button class="btn sm" id="sLoadTest">${U.svg('eye', 'width="14"')} Ver ejemplo 8 s</button><button class="btn sm ghost" id="sLoadCaps">Ver capturas</button></div>
      <label class="row small" style="margin-top:10px"><span class="switch"><input type="checkbox" id="sLoadCap" ${s.loadingCapture !== false ? 'checked' : ''}><span></span></span> Tomar captura de cada pantalla de carga (para acomodar los recuadros)</label></div>
    <div class="card fade-in"><div class="eyebrow">Tu rival de línea</div><h2>Consejos contra tu rival</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sLane" ${s.laneTips !== false ? 'checked' : ''}><span></span></span> Mostrar consejos contra tu rival de línea</label>
      <div class="muted small" style="margin-top:8px;line-height:1.5">Al fijar tu campeón (Draft), al cargar la partida (Jugadores) y los primeros minutos en el overlay: quién suele ganar la línea, cuánto tarda su definitiva y qué evitar contra él, con los consejos oficiales de Riot en español.</div></div>
    <div class="card fade-in"><div class="eyebrow">En partida</div><h2>Recordatorios en el overlay</h2>
      ${[['wards', 'Poner guardias (cada 3 min)'], ['objectives', 'Objetivo en 1 minuto (con tus timers)'], ['gold', 'Tienes oro para tu siguiente ítem'], ['sound', 'Sonido suave con cada recordatorio']].map(([k, n]) => `<label class="row" style="margin-top:8px"><span class="switch"><input type="checkbox" data-rem="${k}" ${(s.reminders || {})[k] !== false ? 'checked' : ''}><span></span></span> ${n}</label>`).join('')}
      <div class="muted small" style="margin-top:10px">Solo usan información que tú ves en tu propio juego (tu oro, tu nivel, tus timers).</div>
      <hr class="sep"><label class="row"><span class="switch"><input type="checkbox" id="sPost" ${s.postGame !== false ? 'checked' : ''}><span></span></span> Mostrar resumen al terminar cada partida</label>
    </div>
    <div class="card fade-in"><div class="eyebrow">Durante la partida</div><h2>Avisos por voz</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sVoice" ${(s.voice || {}).on ? 'checked' : ''}><span></span></span> <b>Activar avisos por voz</b></label>
      <div class="col" style="margin-top:10px;gap:6px">${[['objectives', 'Objetivos (Dragón, Barón… en 1 min y 30 s)'], ['fed', 'Rival fed y qué comprar'], ['death', 'Al morir: qué comprar al revivir'], ['reminders', 'Recordatorios (guardias, oro…)']].map(([k, n]) => `<label class="row small"><input type="checkbox" data-voice="${k}" ${(s.voice || {})[k] !== false ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      <div class="row" style="margin-top:10px"><label class="field" style="flex:1">Voz<select class="input" id="sVoiceName"><option value="">Automática (español)</option></select></label>
        <label class="field" style="width:140px">Velocidad<input type="range" id="sVoiceRate" min="0.7" max="1.5" step="0.1" value="${(s.voice || {}).rate || 1}"></label>
        <button class="btn" id="sVoiceTest" style="align-self:flex-end">${U.svg('play', 'width="14"')} Probar</button></div>
      <div class="muted small" id="sVoiceInfo" style="margin-top:6px"></div></div>
  </div></section>
  <section class="aj-sec" data-sec="coach" ${(st.ajSec || 'todo') !== 'todo' && st.ajSec !== 'coach' ? 'hidden' : ''}><div class="sect-title"><h2>Coach</h2><span>Objetivo, pool, mentalidad y datos de los mejores</span></div>
  <div class="grid g2">
    <div class="card fade-in"><div class="eyebrow">Opcional</div><h2>Objetivo por partida</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sGoal" ${(s.goals || {}).on ? 'checked' : ''}><span></span></span> Ponerme un objetivo en cada partida</label>
      <div class="muted small" style="margin-top:8px;line-height:1.5">Una sola meta sacada de tu punto más flojo (muertes, farmeo, visión o participación). La ves en el Draft y en el overlay con tu avance en vivo; al terminar te digo si la cumpliste y llevas la racha en Progreso.</div></div>
    <div class="card fade-in"><div class="eyebrow">Opcional</div><h2>Tu pool ideal</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sPool" ${(s.pool || {}).on ? 'checked' : ''}><span></span></span> Armar mi pool y avisarme si elijo un campeón que me va mal</label>
      <div class="small muted" style="margin:10px 0 6px">Roles del pool (si no eliges, uso los 2 que más juegas):</div>
      <div class="chips">${ROLES.map(r => `<button class="chip ${((s.pool || {}).roles || []).includes(r) ? 'on' : ''}" data-poolrole="${r}">${U.ROLE_NAMES[r]}</button>`).join('')}</div></div>
    <div class="card fade-in"><div class="eyebrow">Mentalidad</div><h2>Aviso de racha mala</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sTilt" ${(s.tilt || {}).on !== false ? 'checked' : ''}><span></span></span> Sugerirme un descanso cuando pierda varias seguidas</label>
      <label class="row small" style="margin-top:10px">Avisar después de <select class="input" id="sTiltN" style="width:80px">${[2, 3, 4, 5].map(n => `<option ${Number((s.tilt || {}).losses || 3) === n ? 'selected' : ''}>${n}</option>`).join('')}</select> derrotas seguidas</label></div>
    <div class="card fade-in"><div class="eyebrow">Estadísticas</div><h2>Lo que usan los mejores</h2>
      <label class="row small"><span class="switch"><input type="checkbox" id="sPro" ${s.proStats !== false ? 'checked' : ''}><span></span></span> Juntar partidas de Retador, Gran Maestro y Maestro de tu región</label>
      <div class="muted small" id="sProInfo" style="margin-top:8px;line-height:1.5">Revisando…</div>
      <div class="muted small" style="margin-top:6px;line-height:1.5">Usa el propio cliente de LoL: no necesita API key ni vence. Se junta poco a poco en segundo plano y nunca durante la selección o una partida.</div>
      <button class="btn sm" id="sProRefresh" style="margin-top:8px">${U.svg('refresh', 'width="14"')} Actualizar ahora</button></div>
  </div></section>
  <section class="aj-sec" data-sec="cuenta" ${(st.ajSec || 'todo') !== 'todo' && st.ajSec !== 'cuenta' ? 'hidden' : ''}><div class="sect-title"><h2>Cuenta</h2><span>Riot ID y conexión con el cliente</span></div>
  <div class="grid g2">
  <div class="card fade-in span2"><div class="eyebrow">Mi perfil</div><h2>Cuenta de Riot</h2>
    <div class="banner info" style="margin-bottom:14px">${U.svg('info')}<div><b>No necesitas API key.</b> Con el cliente de LoL abierto, la app lee tu perfil, historial, selección de campeones y partida en vivo directamente de tu PC (igual que Porofessor o Blitz). La API key solo sirve para buscar jugadores con el cliente cerrado.</div></div>
    <div class="grid g3">
      <label class="field">Riot ID (nombre#tag)<input class="input" id="sRiot" value="${esc(s.riotId)}" placeholder="${st.lcu.connected ? esc(st.lcu.me.gameName + '#' + st.lcu.me.tagLine) : 'TuNombre#LAN'}"></label>
      <label class="field">Servidor<select class="input" id="sPlat">${PLATFORMS.map(([v, n]) => `<option value="${v}" ${s.platform === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="field">API key de Riot (opcional)<input class="input" id="sKey" type="password" value="${esc(s.apiKey)}" placeholder="RGAPI-…"></label>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn gold" id="sSaveRiot">Guardar</button><button class="btn" id="sTestKey">Probar key</button><a class="link small" id="sDev">Conseguir key en developer.riotgames.com</a><span class="muted small" id="sKeyOut"></span></div>
    <div class="muted small" style="margin-top:10px;line-height:1.5">Las keys de desarrollo caducan cada 24 h. Si ves "key inválida o caducada", genera otra y pégala aquí. La key se guarda solo en tu PC.</div>
  </div>
    <div class="card fade-in"><div class="eyebrow">Cliente de LoL</div><h2>Conexión local</h2>
      <div class="row" id="ajLcu">${lcuLine()}</div>
      <label class="field" style="margin-top:12px">Carpeta de LoL (solo si no se detecta sola)<input class="input" id="sPath" value="${esc(s.leaguePath)}" placeholder="C:\\Riot Games\\League of Legends"></label>
      <div class="row" style="margin-top:10px"><button class="btn" id="sSavePath">Guardar y reconectar</button></div>
      <div class="muted small" style="margin-top:10px">Datos de la app: ${esc(st.userData || '')}</div>
    </div>
  </div></section>
  <section class="aj-sec" data-sec="sistema" ${(st.ajSec || 'todo') !== 'todo' && st.ajSec !== 'sistema' ? 'hidden' : ''}><div class="sect-title"><h2>Sistema</h2><span>Inicio, rendimiento, parche y actualizaciones</span></div>
  <div class="grid g2">
    <div class="card fade-in"><div class="eyebrow">Inicio</div><h2>Abrir junto con LoL</h2>
      <label class="row"><span class="switch"><input type="checkbox" id="sStart" ${s.autoStart !== false ? 'checked' : ''}><span></span></span> Iniciar con Windows (oculta en la bandeja)</label>
      <div class="small muted" style="margin:10px 0 6px">Cuando abras el cliente de LoL:</div>
      <div class="chips">${[['ventana', 'Mostrar la app'], ['overlay', 'Solo overlay en partida'], ['nada', 'No hacer nada']].map(([k, n]) => `<button class="chip ${(s.openWithLol || 'ventana') === k ? 'on' : ''}" data-owl="${k}">${n}</button>`).join('')}</div>
      <div class="muted small" style="margin-top:10px">Usa casi nada de memoria mientras espera en la bandeja.</div></div>
    <div class="card fade-in"><div class="eyebrow">Rendimiento</div><h2>Modo rendimiento</h2>
      <div class="chips">${[['auto', 'Automático (en partida)'], ['siempre', 'Siempre'], ['nunca', 'Nunca']].map(([k, n]) => `<button class="chip ${(s.perfMode || 'auto') === k ? 'on' : ''}" data-perf="${k}">${n}</button>`).join('')}</div>
      <div class="muted small" style="margin-top:10px;line-height:1.5">Apaga la aurora, las partículas y los efectos de cristal para no quitarle FPS a LoL. En automático se activa solo mientras juegas.</div></div>
    <div class="card fade-in"><div class="eyebrow">Datos del juego</div><h2>Parche y actualización</h2>
      <div class="row"><span class="tag green">Parche ${esc((U.dd && U.dd.version) || '—')}</span><span class="muted small">${U.dd && U.dd.loadedAt ? 'actualizado hace ' + U.ago(U.dd.loadedAt) : ''} · ${esc((U.dd && U.dd.source) || '')}</span></div>
      ${U.dd && U.dd.error ? `<div class="banner err" style="margin-top:10px">${esc(U.dd.error)}</div>` : ''}
      <div class="muted small" style="margin:10px 0;line-height:1.5">La app consulta Data Dragon (CDN oficial de Riot) en cada arranque y cada 6 horas. Los campeones e ítems nuevos aparecen solos.</div>
      <div class="row"><button class="btn" id="sRefresh">${U.svg('refresh', 'width="15"')} Actualizar ahora</button><button class="btn" id="sMeta">Editar tabla de meta</button><button class="btn sm ghost" id="sMetaR">Recargar meta</button></div>
    </div>
    <div class="card fade-in"><div class="eyebrow">Actualizaciones</div><h2>Versión ${esc(st.version || '')}</h2>
      <div id="updState" class="muted small">${st.update ? (st.update.available ? 'Hay una versión nueva: ' + esc(st.update.available.version) : 'Estás al día.' + (st.update.ghError ? ' (GitHub: ' + esc(st.update.ghError) + ')' : '')) : 'Aún no se ha revisado.'}</div>
      <label class="row" style="margin-top:10px"><span class="switch"><input type="checkbox" id="sAutoUpd" ${s.autoCheckUpdates !== false ? 'checked' : ''}><span></span></span> Buscar actualizaciones al abrir y cada 6 horas</label>
      <label class="field" style="margin-top:10px">Repositorio de GitHub para actualizar por internet (opcional)<input class="input" id="sRepo" value="${esc(s.updateRepo || '')}" placeholder="usuario/soporte-lol"></label>
      <div class="row" style="margin-top:10px"><button class="btn" id="sUpdCheck">${U.svg('refresh', 'width="15"')} Buscar ahora</button><button class="btn" id="sUpdFolder">Abrir carpeta de la app</button>${st.update && st.update.available ? '<button class="btn gold" id="sUpdApply">Actualizar</button>' : ''}</div>
      <div class="muted small" style="margin-top:10px;line-height:1.5">Sin repositorio, la app detecta sola una versión más nueva cuando dejas el nuevo <b>SoporteLoL-x.y.z-portable.exe</b> en la misma carpeta (o en Descargas). Con repositorio, la descarga de sus "Releases".</div>
    </div>
    <div class="card fade-in"><div class="eyebrow">Ayuda</div><h2>¿Algo falla?</h2>
      <div class="muted small" style="line-height:1.5;margin-bottom:10px">Copia un diagnóstico para mandarlo por chat: versión, ajustes y los últimos errores. No incluye tu nombre, tu Riot ID ni claves.</div>
      <button class="btn gold" id="sDiag">${U.svg('copy', 'width="14"')} Copiar diagnóstico</button></div>
    <div class="card fade-in"><div class="eyebrow">Tus datos</div><h2>Respaldo automático</h2>
      <div class="muted small" id="sBkInfo" style="line-height:1.5;margin-bottom:10px">La app guarda una copia diaria de tu historial, notas y ajustes (las últimas 7). Si el archivo se daña, se recupera sola.</div>
      <button class="btn" id="sBkOpen">Abrir carpeta de respaldos</button></div>
    <div class="card fade-in"><div class="eyebrow">Primeros pasos</div><h2>Bienvenida</h2>
      <div class="muted small" style="line-height:1.5;margin-bottom:10px">La guía corta del primer día: tu rol, el modo Sin bordes, probar los atajos y elegir qué funciones quieres.</div>
      <button class="btn" id="sWelcome">${U.svg('play', 'width="14"')} Ver la bienvenida otra vez</button></div>
  </div></section>
  <div class="card fade-in" style="margin-top:16px"><div class="muted small" style="line-height:1.6">Soporte LoL v${esc(st.version || '')} · Soporte LoL no está respaldado por Riot Games y no refleja las opiniones de Riot Games ni de nadie involucrado oficialmente en producir o administrar las propiedades de Riot Games. Riot Games y todas las propiedades asociadas son marcas comerciales o registradas de Riot Games, Inc.</div><div class="row" style="margin-top:10px"><button class="btn sm ghost danger" id="sQuit">Salir de la app</button></div></div>`;
  $$('[data-rec]', el).forEach(b => b.onclick = () => recordShortcut(b.dataset.rec, b));
  $('#scReset').onclick = async () => { try { st.shortcutStatus = await call('shortcut:reset'); const d = await call('app:init'); st.settings = d.settings; renderAjustes(); renderHome(); U.toast('Atajos restablecidos: ' + esc(sc2(st.settings.shortcuts.toggleOverlay)) + ' y ' + esc(sc2(st.settings.shortcuts.toggleClickThrough))); } catch (e) { U.toast(esc(e.message), 'err'); } };
  $('#sOp').oninput = (e) => { $('#opV').textContent = e.target.value + '%'; };
  $('#sOp').onchange = (e) => call('settings:set', { overlay: { opacity: e.target.value / 100 } });
  $('#sSound').onchange = (e) => call('settings:set', { sound: e.target.checked });
  $('#sVol').onchange = (e) => call('settings:set', { volume: e.target.value / 100 });
  $('#sTest').onclick = () => U.beep('done', $('#sVol').value / 100);
  $('#sAuto').onchange = (e) => call('settings:set', { autoImport: e.target.checked });
  $('#sTray').onchange = (e) => call('settings:set', { closeToTray: e.target.checked });
  $('#sSaveRiot').onclick = async () => {
    const plat = PLATFORMS.find(p => p[0] === $('#sPlat').value);
    st.settings = await call('settings:set', { riotId: $('#sRiot').value.trim(), platform: plat[0], region: plat[2], apiKey: $('#sKey').value.trim() });
    U.toast('Cuenta guardada.'); st.profile = null; renderHome();
  };
  $('#sTestKey').onclick = async () => {
    const out = $('#sKeyOut'); out.innerHTML = '<span class="loader" style="width:14px;height:14px"></span>';
    try { const plat = PLATFORMS.find(p => p[0] === $('#sPlat').value); await call('settings:set', { riotId: $('#sRiot').value.trim(), platform: plat[0], region: plat[2], apiKey: $('#sKey').value.trim() }); out.innerHTML = '<span style="color:var(--win)">' + esc(await call('riot:test')) + '</span>'; }
    catch (e) { out.innerHTML = '<span style="color:var(--loss)">' + esc(e.message) + '</span>'; }
  };
  $('#sDev').onclick = () => call('open:external', 'https://developer.riotgames.com/');
  $('#sRefresh').onclick = async () => { $('#sRefresh').disabled = true; try { const v = await call('dd:refresh'); U.toast('Parche ' + esc(v) + ' al día.'); } catch (e) { U.toast(esc(e.message), 'err'); } renderAjustes(); };
  $('#sMeta').onclick = async () => { const p = await call('meta:open'); U.toast('Se abrió meta.json. Guarda y pulsa "Recargar meta".<br><small>' + esc(p) + '</small>'); };
  $('#sMetaR').onclick = async () => { const n = await call('meta:reload'); U.toast(n + ' campeones con tier en tu tabla de meta.'); runDraft(); };
  $('#sSavePath').onclick = async () => { await call('settings:set', { leaguePath: $('#sPath').value.trim() }); await call('lcu:retry').catch(() => {}); renderAjustes(); };
  $('#sQuit').onclick = () => call('win:quit');
  $$('[data-perf]', el).forEach(b => b.onclick = async () => { st.settings = await call('settings:set', { perfMode: b.dataset.perf }); renderAjustes(); });
  $$('[data-ovsize]', el).forEach(b => b.onclick = async () => { st.settings = await call('settings:set', { overlayLayout: { size: b.dataset.ovsize } }); renderAjustes(); });
  const setS = async (patch) => { st.settings = await call('settings:set', patch); };
  $$('[data-ajsec]', el).forEach(b => b.onclick = () => { st.ajSec = b.dataset.ajsec; renderAjustes(); const v = el.closest('.view'); if (v) v.scrollTop = 0; });
  $('#sLane').onchange = (e) => setS({ laneTips: e.target.checked });
  $('#sLoad').onchange = (e) => setS({ loadingScreen: e.target.checked });
  $('#sLoadCap').onchange = (e) => setS({ loadingCapture: e.target.checked });
  $('#sLoadCal').onclick = () => call('loading:calibrate').then(r => U.toast(r.bg ? 'Se abrió encima de todo con tu última pantalla de carga de fondo. Guarda o cancela ahí mismo (Esc para salir).' : 'Aún no hay captura real; se abrió con un fondo vacío. Esc para salir.')).catch(e => U.toast(e.message, 'err'));
  $('#sLoadCaps').onclick = () => call('loading:openCaptures').catch(e => U.toast(e.message, 'err'));
  $('#sLoadTest').onclick = () => call('loading:test').then(() => U.toast('Mostrando el ejemplo encima de todo por 8 segundos.')).catch(e => U.toast(e.message, 'err'));
  $('#sGoal').onchange = async (e) => { await setS({ goals: { on: e.target.checked } }); st.goals = await call('coach:goals').catch(() => st.goals); };
  $('#sPool').onchange = (e) => setS({ pool: { on: e.target.checked } });
  $$('[data-poolrole]', el).forEach(b => b.onclick = async () => { const cur = ((st.settings.pool || {}).roles || []).slice(); const r = b.dataset.poolrole; const i = cur.indexOf(r); if (i >= 0) cur.splice(i, 1); else cur.push(r); await setS({ pool: { roles: cur.slice(-3) } }); st.pool = null; renderAjustes(); });
  $('#sDiag').onclick = async (e) => { const b = e.currentTarget; try { await call('diag:copy'); b.textContent = '✓ Copiado: pégalo en el chat'; } catch (er) { U.toast(esc(er.message), 'err'); } setTimeout(() => { if (b.isConnected) renderAjustes(); }, 3500); };
  $('#sBkOpen').onclick = () => call('backup:open').catch(() => {});
  call('backup:info').then(b => { const n = $('#sBkInfo'); if (n && b.list.length) n.insertAdjacentHTML('beforeend', `<br><b>${b.list.length}</b> copia${b.list.length === 1 ? '' : 's'} guardada${b.list.length === 1 ? '' : 's'}; la última es del ${esc(b.list[0].slice(6, 16).split('-').reverse().join('/'))}.`); }).catch(() => {});
  $('#sWelcome').onclick = () => showWelcome();
  $('#sAcc').onchange = (e) => setS({ autoAccept: e.target.checked });
  $('#sAccDelay').onchange = (e) => setS({ autoAcceptDelay: Number(e.target.value) });
  $('#sVoice').onchange = (e) => { setS({ voice: { on: e.target.checked } }); if (e.target.checked) sayIt({ text: 'Avisos por voz activados', voice: $('#sVoiceName').value, rate: Number($('#sVoiceRate').value) }); };
  $$('[data-voice]', el).forEach(c => c.onchange = () => setS({ voice: { [c.dataset.voice]: c.checked } }));
  $('#sVoiceRate').onchange = (e) => setS({ voice: { rate: Number(e.target.value) } });
  $('#sVoiceTest').onclick = () => sayIt({ text: 'Dragón en treinta segundos', voice: $('#sVoiceName').value, rate: Number($('#sVoiceRate').value) });
  const fillVoices = () => {
    const sel = $('#sVoiceName'); if (!sel || !window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices(); const es = vs.filter(v => /^es/i.test(v.lang)); const cur = (st.settings.voice || {}).voiceName || '';
    sel.innerHTML = '<option value="">Automática (español)</option>' + (es.length ? es : vs).map(v => `<option value="${esc(v.name)}" ${v.name === cur ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('');
    $('#sVoiceInfo').innerHTML = es.length ? es.length + ' voz(ces) en español disponibles en tu Windows.' : 'No encontré voces en español en tu Windows. Puedes instalar una en <b>Configuración → Hora e idioma → Voz → Agregar voces</b>.';
  };
  fillVoices(); if (window.speechSynthesis) speechSynthesis.onvoiceschanged = fillVoices;
  $('#sVoiceName').onchange = (e) => setS({ voice: { voiceName: e.target.value } });
  $('#sTilt').onchange = (e) => setS({ tilt: { on: e.target.checked } });
  $('#sTiltN').onchange = (e) => setS({ tilt: { losses: Number(e.target.value) } });
  $('#sPro').onchange = (e) => setS({ proStats: e.target.checked });
  const proInfo = async () => { const i = $('#sProInfo'); if (!i) return; try { const m = await call('meta:status'); const p = m.progress; i.innerHTML = m.games ? `<b>${m.games} partidas</b> de ${m.players} jugadores (${esc((m.tiers || []).join(', ').replace('CHALLENGER', 'Retador').replace('GRANDMASTER', 'Gran Maestro').replace('MASTER', 'Maestro'))}) · ${m.champs} campeones/posiciones · parche ${esc(m.patch || '')}${m.prevGames ? ' (+' + m.prevGames + ' del ' + esc(m.prevPatch) + ', cuentan la mitad)' : ''}${m.updatedAt ? ' · actualizado ' + new Date(m.updatedAt).toLocaleString('es-MX') : ''}${m.running && p ? ' · revisando ' + p.done + '/' + p.total : ''}` : (m.running && p ? 'Revisando jugadores: ' + p.done + '/' + p.total : (p && p.error ? esc(p.error) : 'Aún no hay datos: se empiezan a juntar en cuanto abras el cliente de LoL.')); } catch { i.textContent = ''; } };
  proInfo();
  $('#sProRefresh').onclick = async () => { await call('meta:refresh').catch(() => {}); U.toast('Juntando partidas de los mejores en segundo plano.'); setTimeout(proInfo, 2000); };
  $$('[data-ovstyle]', el).forEach(b => b.onclick = async () => { st.settings = await call('settings:set', { overlayStyle: b.dataset.ovstyle }); renderAjustes(); U.toast('Overlay cambiado a estilo ' + (b.dataset.ovstyle === 'clasico' ? 'clásico' : 'nuevo') + '.'); });
  const om = $('#sOvMini'); if (om) om.onchange = async (e) => { st.settings = await call('settings:set', { overlayLayout: { mini: e.target.checked } }); };
  $$('[data-ovsec]', el).forEach(c => c.onchange = () => call('settings:set', { overlayLayout: { sections: { [c.dataset.ovsec]: c.checked } } }));
  $('#sStart').onchange = (e) => call('settings:set', { autoStart: e.target.checked });
  $$('[data-owl]', el).forEach(b => b.onclick = async () => { st.settings = await call('settings:set', { openWithLol: b.dataset.owl }); renderAjustes(); });
  $$('[data-rem]', el).forEach(c => c.onchange = () => call('settings:set', { reminders: { [c.dataset.rem]: c.checked } }));
  $('#sPost').onchange = (e) => call('settings:set', { postGame: e.target.checked });
  $('#sAutoUpd').onchange = (e) => call('settings:set', { autoCheckUpdates: e.target.checked });
  $('#sRepo').onchange = (e) => call('settings:set', { updateRepo: e.target.value.trim() });
  $('#sUpdFolder').onclick = () => call('update:folder');
  $('#sUpdCheck').onclick = async () => { const o = $('#updState'); o.textContent = 'Buscando…'; try { await call('settings:set', { updateRepo: $('#sRepo').value.trim() }); const r = await call('update:check'); st.update = r; renderAjustes(); renderHome(); } catch (e) { o.textContent = e.message; } };
  const ua = $('#sUpdApply'); if (ua) ua.onclick = async () => { ua.disabled = true; ua.textContent = 'Preparando…'; try { await call('update:apply'); } catch (e) { U.toast(esc(e.message), 'err'); ua.disabled = false; ua.textContent = 'Actualizar'; } };
}
function lcuLine() { return `<span class="dot ${st.lcu.connected ? 'on' : ''}"></span><span>${st.lcu.connected ? 'Conectado como ' + esc(st.lcu.me.gameName + '#' + st.lcu.me.tagLine) : esc(st.lcu.error || 'No detectado')}</span>`; }
function shortcutRow(name, label, acc, status) {
  const bad = status && !status.ok;
  const txt = bad ? esc(status.error) : status && status.viaHook ? 'Activo (otra app también usa esta combinación; la app la detecta igual)' : 'Activo';
  return `<div class="row between sc-row" data-scrow="${name}" style="padding:10px 0;border-bottom:1px solid rgba(200,170,110,.12)"><div style="min-width:0"><b>${label}</b><div class="small ${bad ? '' : 'muted'}" style="${bad ? 'color:var(--loss)' : ''}">${txt}</div><div class="small sc-hit" style="color:var(--win);display:none">✓ Detectado</div></div><div class="row"><span class="kbd" id="kb-${name}">${sc(acc)}</span><button class="btn sm" data-rec="${name}">Cambiar</button></div></div>`;
}
let recording = null;
async function recordShortcut(name, btn) {
  if (recording) return;
  recording = name;
  await call('shortcut:suspend');
  btn.textContent = 'Presiona…'; btn.classList.add('recording');
  const warn = $('#scWarn'); warn.innerHTML = '<div class="banner info" style="margin-top:10px">' + U.svg('info') + '<div>Presiona la nueva combinación. <b>Esc</b> para cancelar.</div></div>';
  const onKey = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return finish(false);
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; // espera la tecla principal
    const parts = [];
    if (e.ctrlKey) parts.push('Control'); if (e.altKey) parts.push('Alt'); if (e.shiftKey) parts.push('Shift'); if (e.metaKey) parts.push('Super');
    const k = keyName(e); if (!k) return;
    parts.push(k);
    const acc = parts.join('+');
    const chk = await call('shortcut:check', acc);
    if (!chk.ok) { warn.innerHTML = `<div class="banner err" style="margin-top:10px">${chk.warnings.map(esc).join('<br>')}</div>`; return; }
    try {
      st.shortcutStatus = await call('shortcut:set', { name, accelerator: acc });
      st.settings.shortcuts[name] = acc;
      warn.innerHTML = chk.warnings.length ? `<div class="banner" style="margin-top:10px">${U.svg('warn')}<div><b>Guardado, pero ojo:</b><br>${chk.warnings.map(esc).join('<br>')}</div></div>` : `<div class="banner info" style="margin-top:10px">${U.svg('check')}<div>Atajo guardado: <b>${esc(acc.replace('Control', 'Ctrl'))}</b>. No choca con teclas de LoL.</div></div>`;
      finish(true);
    } catch (err) { warn.innerHTML = `<div class="banner err" style="margin-top:10px">${esc(err.message)}</div>`; finish(false, true); }
  };
  async function finish(ok, keepMsg) {
    removeEventListener('keydown', onKey, true); recording = null;
    if (!ok) { await call('shortcut:resume'); if (!keepMsg) warn.innerHTML = ''; }
    const keepWarn = warn.innerHTML; renderAjustes(); $('#scWarn').innerHTML = keepWarn; renderHome();
  }
  addEventListener('keydown', onKey, true);
}
function keyName(e) {
  const c = e.code;
  if (/^Key[A-Z]$/.test(c)) return c.slice(3);
  if (/^Digit\d$/.test(c)) return c.slice(5);
  if (/^F\d{1,2}$/.test(c)) return c;
  if (/^Numpad\d$/.test(c)) return 'num' + c.slice(6);
  const map = { Space: 'Space', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv' };
  return map[c] || null;
}

