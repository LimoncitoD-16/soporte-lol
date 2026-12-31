// Soporte LoL — proceso principal (ventanas, overlay, bandeja, atajos globales, IPC)
const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, shell, Notification } = require('electron');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const dd = require('./ddragon');
const lcu = require('./lcu');
const riot = require('./riotapi');
const svc = require('./services');
const keys = require('./shortcuts');
const updater = require('./updater');

const ROOT = path.join(__dirname, '..', '..');
const ICON = path.join(ROOT, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

let lastUpdate = null;
const startHidden = process.argv.includes('--oculto');
let perfActive = false; let S_overlayAuto = false; let inGame = false; let shownForLol = false;
let mainWin = null; let overlayWin = null; let tray = null; let quitting = false;

// Carpeta de datos propia (evita choques con otras apps que se llamen igual)
app.setPath('userData', process.env.SOPORTE_LOL_USERDATA || path.join(app.getPath('appData'), 'SoporteLoL-Hextech'));
const L = require('./log');
L.init(app);
L.log('Inicio Soporte LoL', app.getVersion(), process.platform, process.versions.electron, process.execPath, process.env.PORTABLE_EXECUTABLE_FILE || '');
process.on('uncaughtException', (e) => L.log('ERROR no controlado:', e));
process.on('unhandledRejection', (e) => L.log('Promesa rechazada:', e));
// Que Windows no "congele" el dibujo cuando otra ventana (como el juego) cubre la app: el overlay debe seguir vivo
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
const gotLock = app.requestSingleInstanceLock({ execPath: process.execPath, launcher: process.env.PORTABLE_EXECUTABLE_FILE || '', version: app.getVersion() });
if (!gotLock) { L.log('Ya hay otra instancia abierta; se cierra esta.'); app.quit(); }
app.on('second-instance', (_e, argv, _cwd, data) => {
  // Si abriste una versión nueva (otro .exe), esta se cierra y abre la nueva en su lugar
  if (data && data.execPath && data.execPath !== process.execPath) {
    L.log('Se abrió otra versión; cambiando a', data.execPath);
    quitting = true; app.relaunch({ execPath: data.launcher || data.execPath, args: [] }); store.flush(); app.exit(0); return;
  }
  showMain();
});
app.setAppUserModelId('com.cesar.soportelol');

// La partida en vivo se manda por partes: solo lo que cambió desde el último envío a cada ventana
// (la ventana reconstruye el objeto completo; ver preload.js). Menos trabajo mientras juegas.
const liveSent = new Map();          // id de ventana -> { key: json }
function liveDiff(wc, lg) {
  if (!wc.__lvHook) { wc.__lvHook = true; wc.on('did-start-loading', () => liveSent.delete(wc.id)); wc.once('destroyed', () => liveSent.delete(wc.id)); }
  const prev = liveSent.get(wc.id);
  const cur = {}; for (const k of Object.keys(lg)) cur[k] = JSON.stringify(lg[k]);
  liveSent.set(wc.id, cur);
  if (!prev) return null;
  const set = {}; const del = []; let n = 0;
  for (const k of Object.keys(cur)) if (cur[k] !== prev[k]) { set[k] = lg[k]; n++; }
  for (const k of Object.keys(prev)) if (!(k in cur)) { del.push(k); n++; }
  return { set, del, n };
}
function broadcast(name, payload) {
  for (const w of [mainWin, overlayWin, loadWin]) {
    if (!w || w.isDestroyed()) continue;
    const wc = w.webContents;
    if (name === 'liveGame') {
      if (!payload) { liveSent.delete(wc.id); wc.send('evt', 'liveGame', null); continue; }
      const d = liveDiff(wc, payload);
      if (!d) wc.send('evt', 'liveGame', payload);
      else if (d.n) wc.send('evt', 'liveGame:patch', { set: d.set, del: d.del });
      continue;
    }
    wc.send('evt', name, payload);
  }
}
svc.onEmit((name, payload) => {
  broadcast(name, payload);
  const st = store.get().settings;
  if (name === 'lcu' && payload && payload.connected && !shownForLol) {
    shownForLol = true;
    if (st.openWithLol === 'ventana' && mainWin && !mainWin.isVisible()) { L.log('LoL abierto: mostrando la app'); showMain(); }
  }
  if (name === 'scout') onScoutForLoading(payload);
  if (name === 'gameClock' && payload) hideLoading('el reloj de la partida empezó');
  if (name === 'liveGame') {
    if (payload && st.openWithLol === 'overlay' && !overlayVisible() && !S_overlayAuto) { S_overlayAuto = true; toggleOverlay(true); }
    if (!payload) S_overlayAuto = false;
    updatePerf(!!payload);
  }
  if (name === 'postGame' && payload && payload.game && Notification.isSupported()) {
    const g = payload.game;
    const n = new Notification({ title: (g.win ? 'Victoria' : 'Derrota') + ' con ' + (g.champion ? g.champion.name : 'tu campeón') + ' · nota ' + g.fb.grade, body: `${g.kills}/${g.deaths}/${g.assists} · ${g.fb.csMin.toFixed(1)} CS/min · Toca para ver el resumen`, icon: ICON });
    n.on('click', () => showMain()); n.show();
  }
});

// ---------------- Ventana principal ----------------
function createMain() {
  mainWin = new BrowserWindow({
    width: 1320, height: 860, minWidth: 980, minHeight: 640, frame: false, show: false,
    backgroundColor: '#060b18', icon: ICON, title: 'Soporte LoL',
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false }
  });
  mainWin.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
  mainWin.once('ready-to-show', () => { if (startHidden) { L.log('Inicio oculto (con Windows): esperando a que abras LoL'); return; } if (!mainWin.isVisible()) mainWin.show(); L.log('Ventana principal visible'); });
  if (!startHidden) setTimeout(() => { if (mainWin && !mainWin.isDestroyed() && !mainWin.isVisible()) { mainWin.show(); L.log('Ventana mostrada por respaldo'); } }, 4000);
  mainWin.webContents.on('render-process-gone', (_e, d) => L.log('Interfaz cerrada inesperadamente:', d));
  mainWin.webContents.on('console-message', (_e, level, message, line, source) => { if (level >= 3) L.log('[interfaz]', message, source + ':' + line); });
  mainWin.webContents.on('did-fail-load', (_e, code, desc) => L.log('No cargó la interfaz:', code, desc));
  if (process.env.SOPORTE_LOL_DEBUG) require('./debug').attach(mainWin, 'main');
  mainWin.on('close', (e) => {
    // Por defecto cerrar = salir por completo (overlay incluido). Solo se queda en la bandeja si lo activas en Ajustes.
    if (!quitting && store.get().settings.closeToTray === true) { e.preventDefault(); mainWin.hide(); notifyTray(); return; }
    if (!quitting) { quitting = true; L.log('Ventana cerrada: saliendo de la app'); setImmediate(() => app.quit()); }
  });
  mainWin.on('maximize', () => broadcast('win', { maximized: true }));
  mainWin.on('unmaximize', () => broadcast('win', { maximized: false }));
  mainWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}
let trayNotified = false;
function notifyTray() {
  if (trayNotified || !Notification.isSupported()) return;
  trayNotified = true;
  new Notification({ title: 'Soporte LoL sigue activo', body: 'Está en la bandeja del sistema. Ctrl+Shift+L muestra el overlay.', icon: ICON }).show();
}
function showMain() { if (!mainWin) createMain(); mainWin.show(); if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); }

// ---------------- Pantalla de carga (estilo Itero) ----------------
// Una capa transparente que aparece SOLO mientras ves la pantalla de carga, con el rango, winrate,
// fortalezas y debilidades de los 10 jugadores. Se quita sola cuando empieza la partida.
let loadCapturedFor = null; let loadWin = null; let loadShownFor = null; let loadDoneFor = null; let loadTimer = null; let loadHidOverlay = false;
function createLoadWin() {
  const d = screen.getPrimaryDisplay().bounds;
  loadWin = new BrowserWindow({
    x: d.x, y: d.y, width: d.width, height: d.height, frame: false, transparent: true, resizable: false, movable: false,
    minimizable: false, maximizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false,
    backgroundColor: '#00000000', title: 'Soporte LoL — Pantalla de carga', icon: ICON,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false }
  });
  loadWin.setIgnoreMouseEvents(true);               // nunca estorba al mouse
  loadWin.setAlwaysOnTop(true, 'screen-saver', 2);
  loadWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  loadWin.loadFile(path.join(ROOT, 'src', 'renderer', 'loading.html'));
  loadWin.on('closed', () => { loadWin = null; });
  if (process.env.SOPORTE_LOL_DEBUG) require('./debug').attach(loadWin, 'carga');
}
// Captura de pantalla de la pantalla de carga (para revisar que los recuadros caigan sobre las tarjetas).
// Se guardan en la carpeta de datos de la app → capturas (solo las últimas 3 partidas).
// Brillo medio de una imagen (0-255) para descartar capturas negras o de transición
function brightness(img) {
  try { const bmp = img.toBitmap(); let sum = 0; let n = 0; for (let i = 0; i < bmp.length; i += 4 * 97) { sum += (bmp[i] + bmp[i + 1] + bmp[i + 2]) / 3; n++; } return n ? sum / n : 0; } catch { return 0; }
}
function saveCapture(img, tag) {
  const dir = path.join(app.getPath('userData'), 'capturas'); fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const file = path.join(dir, `carga-${stamp}-${tag}.jpg`);
  fs.writeFileSync(file, img.toJPEG(88));
  const all = fs.readdirSync(dir).filter(f => f.startsWith('carga-')).sort();
  for (const f of all.slice(0, Math.max(0, all.length - 6))) { try { fs.unlinkSync(path.join(dir, f)); } catch { /* nada */ } }
  L.log('Captura de la pantalla de carga: ' + file);
  return file;
}
async function grab(types, small) {
  const { desktopCapturer } = require('electron');
  const d = screen.getPrimaryDisplay();
  const size = small ? { width: 320, height: 180 } : { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
  const srcs = await desktopCapturer.getSources({ types, thumbnailSize: size });
  if (types[0] === 'window') return srcs.find(x => /League of Legends \(TM\) Client/i.test(x.name)) || null;
  return srcs.find(x => String(x.display_id) === String(d.id)) || srcs[0] || null;
}
async function captureScreen(tag) {
  try {
    const src = await grab(['screen']);
    if (!src || src.thumbnail.isEmpty()) return null;
    return saveCapture(src.thumbnail, tag);
  } catch (e) { L.log('Captura falló: ' + e.message); return null; }
}
// Espera a que la ventana del juego exista y tenga imagen (no la negra de transición). Revisa con miniaturas
// pequeñas para no gastar; devuelve true si la encontró.
async function waitGameWindow(gameId, maxMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    if (svc.clockRunning() || loadDoneFor === gameId) return false;
    try { const w = await grab(['window'], true); if (w && !w.thumbnail.isEmpty() && brightness(w.thumbnail) > 14) return true; } catch { return false; }
    await new Promise(r => setTimeout(r, 800));
  }
  return false;
}
// Captura "limpia": SOLO la ventana del juego, así los recuadros de la app no salen encima
async function captureGameClean() {
  try {
    const w = await grab(['window']);
    if (w && !w.thumbnail.isEmpty() && brightness(w.thumbnail) > 14) return saveCapture(w.thumbnail, 'limpia');
    L.log('Captura limpia: la ventana del juego salió negra (¿pantalla completa exclusiva?)');
  } catch (e) { L.log('Captura del juego falló: ' + e.message); }
  return null;
}
function lastCleanCapture() {
  try { const dir = path.join(app.getPath('userData'), 'capturas'); const f = fs.readdirSync(dir).filter(x => /-limpia\.jpg$/.test(x)).sort().pop(); return f ? path.join(dir, f) : null; } catch { return null; }
}
// Estado: loadFor = partida cuyas tarjetas están activas. Que la ventana esté visible depende además de que LoL esté al frente.
const front = require('./ventana');
let loadFor = null; let loadPreparing = null; let loadData = null;
function onScoutForLoading(sc) {
  if (!sc) { hideLoading('sin partida'); loadDoneFor = null; return; }
  loadData = sc;
  if (store.get().settings.loadingScreen === false) return;
  if (loadDoneFor === sc.gameId || svc.clockRunning()) return;    // ya empezó esa partida (el reloj ya corre)
  if (loadFor === sc.gameId || loadPreparing === sc.gameId) return; // ya se está mostrando o preparando
  loadPreparing = sc.gameId; loadShownFor = sc.gameId;
  if (!loadWin) createLoadWin();
  const go = async () => {
    // Se espera a que el juego ya esté en pantalla (hasta 20 s) para no tapar el cliente o el escritorio
    const found = await waitGameWindow(sc.gameId, 20000);
    loadPreparing = null;
    if (!loadWin || svc.clockRunning() || loadDoneFor === sc.gameId) return;
    if (!found) L.log('Pantalla de carga: no vi la ventana del juego, se muestra igual');
    loadFor = sc.gameId;
    loadWin.webContents.send('evt', 'scout', loadData);
    placeLoading(); L.log('Pantalla de carga: mostrando jugadores');
    if (found && store.get().settings.loadingCapture !== false && loadCapturedFor !== sc.gameId) {
      loadCapturedFor = sc.gameId;
      setTimeout(async () => { if (loadFor !== sc.gameId || front.gameInFront() === false) return; const ok = await captureGameClean(); if (ok && loadWin && loadWin.isVisible()) captureScreen('con-recuadros'); }, 1500);
    }
  };
  if (loadWin.webContents.isLoading()) loadWin.webContents.once('did-finish-load', go); else go();
  clearTimeout(loadTimer); loadTimer = setTimeout(() => hideLoading('tiempo máximo'), 6 * 60 * 1000);
}
// Muestra u oculta las tarjetas según la ventana que tengas al frente
let loadHiddenByAlt = false;
function placeLoading() {
  if (!loadFor || !loadWin || loadWin.isDestroyed()) return;
  const f = front.gameInFront();
  if (f === false) {
    if (loadWin.isVisible()) { loadWin.hide(); if (!loadHiddenByAlt) { loadHiddenByAlt = true; L.log('Pantalla de carga: escondida mientras usas otra ventana'); } }
    return;
  }
  if (!loadWin.isVisible()) {
    // El overlay normal se aparta mientras ves la pantalla de carga (vuelve solo al empezar la partida)
    if (overlayVisible()) { overlayWin.hide(); loadHidOverlay = true; }
    loadWin.showInactive(); loadWin.setAlwaysOnTop(true, 'screen-saver', 2); loadWin.moveTop();
  }
}
setInterval(() => { try { if (loadFor) placeLoading(); } catch { /* nada */ } }, 350);
function hideLoading(why) {
  clearTimeout(loadTimer);
  if (loadShownFor) loadDoneFor = loadShownFor;
  const was = loadFor; loadFor = null; loadPreparing = null; loadHiddenByAlt = false;
  if (loadWin && loadWin.isVisible()) loadWin.hide();
  if (was) L.log('Pantalla de carga: oculta (' + why + ')');
  if (loadHidOverlay) { loadHidOverlay = false; if (overlayWin && store.get().settings.overlay.visible !== false) { overlayWin.showInactive(); overlayWin.setAlwaysOnTop(true, 'screen-saver', 1); } }
}
setInterval(() => { try { if (loadFor && loadWin && loadWin.isVisible()) { loadWin.setAlwaysOnTop(true, 'screen-saver', 2); loadWin.moveTop(); } } catch { /* nada */ } }, 2500);

// ---------------- Overlay ----------------
function createOverlay() {
  const o = store.get().settings.overlay;
  const area = screen.getPrimaryDisplay().workArea;
  overlayWin = new BrowserWindow({
    width: o.width || 340, height: o.height || 560,
    x: o.x ?? (area.x + area.width - (o.width || 340) - 24), y: o.y ?? (area.y + 90),
    frame: false, transparent: true, resizable: true, movable: true, minimizable: false, maximizable: false,
    skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, focusable: true, backgroundColor: '#00000000',
    minWidth: 240, minHeight: 50, title: 'Soporte LoL — Overlay', icon: ICON,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false }
  });
  overlayWin.setAlwaysOnTop(true, 'screen-saver', 1); // nivel más alto
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWin.setOpacity(o.opacity || 0.94);
  overlayWin.loadFile(path.join(ROOT, 'src', 'renderer', store.get().settings.overlayStyle === 'clasico' ? 'overlay-clasico.html' : 'overlay.html'));
  const saveBounds = () => { if (!overlayWin) return; const b = overlayWin.getBounds(); const mini = (store.get().settings.overlayLayout || {}).mini; store.setSettings({ overlay: mini ? { x: b.x, y: b.y } : { x: b.x, y: b.y, width: b.width, height: b.height } }); };
  overlayWin.on('moved', saveBounds); overlayWin.on('resized', saveBounds);
  overlayWin.on('closed', () => { overlayWin = null; });
  if (process.env.SOPORTE_LOL_DEBUG) require('./debug').attach(overlayWin, 'overlay');
  overlayWin.webContents.once('did-finish-load', () => { applyClickThrough(store.get().settings.overlay.clickThrough, false); applyOverlayLayout(false); });
}
// LoL a veces se pone encima al cambiar de ventana: mientras hay partida se reafirma que el overlay va arriba
setInterval(() => { try { if (overlayWin && overlayWin.isVisible() && (inGame || svc.S.champSelect)) { overlayWin.setAlwaysOnTop(true, 'screen-saver', 1); overlayWin.moveTop(); } } catch { /* nada */ } }, 4000);
function overlayVisible() { return !!(overlayWin && overlayWin.isVisible()); }
function toggleOverlay(force) {
  if (!overlayWin) createOverlay();
  const show = force ?? !overlayVisible();
  if (show) {
    overlayWin.showInactive(); // no le roba el foco a LoL
    overlayWin.setAlwaysOnTop(true, 'screen-saver', 1);
    overlayWin.moveTop();
    overlayWin.webContents.send('evt', 'overlayShown', true);
  } else overlayWin.hide();
  store.setSettings({ overlay: { visible: show } });
  broadcast('overlayState', overlayStatus());
  rebuildTray();
}
function applyClickThrough(on, notify = true) {
  store.setSettings({ overlay: { clickThrough: on } });
  if (overlayWin) {
    overlayWin.setIgnoreMouseEvents(on, { forward: true });
    overlayWin.setFocusable(!on);
  }
  if (notify) broadcast('overlayState', overlayStatus());
  else broadcast('overlayState', overlayStatus());
  rebuildTray();
}
function toggleClickThrough() { applyClickThrough(!store.get().settings.overlay.clickThrough); }
function overlayStatus() { const s = store.get().settings.overlay; return { visible: overlayVisible(), clickThrough: s.clickThrough, opacity: s.opacity }; }

// ---------------- Bandeja ----------------
function updatePerf(game) {
  if (game !== undefined) inGame = game;
  const mode = store.get().settings.perfMode || 'auto';
  const on = mode === 'siempre' || (mode === 'auto' && inGame);
  if (on !== perfActive) { perfActive = on; L.log('Modo rendimiento:', on ? 'activado' : 'desactivado'); }
  broadcast('perf', perfActive);
}
const OV_SIZES = { compacto: { w: 280, h: 440, z: 0.85 }, normal: { w: 340, h: 560, z: 1 }, grande: { w: 420, h: 700, z: 1.18 } };
let miniH = 74;                     // alto del modo mini: lo dice el propio overlay según lo que muestre
function setMiniHeight(h) {
  const n = Math.max(60, Math.min(420, Math.round(h))); if (n === miniH) return; miniH = n;
  const lay = store.get().settings.overlayLayout || {}; if (!lay.mini || store.get().settings.overlayStyle === 'clasico' || !overlayWin || overlayWin.isDestroyed()) return;
  const z = (OV_SIZES[lay.size] || OV_SIZES.normal).z; const b = overlayWin.getBounds(); overlayWin.setBounds({ ...b, height: Math.round(miniH * z) });
}
function applyOverlayLayout(resize) {
  const lay = store.get().settings.overlayLayout || {};
  const sz = OV_SIZES[lay.size] || OV_SIZES.normal;
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.setZoomFactor(sz.z);
    const mini = !!lay.mini && store.get().settings.overlayStyle !== 'clasico';
    const b = overlayWin.getBounds(); const right = b.x + b.width;
    if (mini) overlayWin.setBounds({ x: right - sz.w, y: b.y, width: sz.w, height: Math.round(miniH * sz.z) });
    else if (resize || b.height < 150) overlayWin.setBounds({ x: right - sz.w, y: b.y, width: sz.w, height: sz.h });
  }
  broadcast('overlayLayout', lay);
}
// El .exe portable real (tras un cambio de versión la variable puede apuntar al .exe viejo)
function currentLauncher() {
  const p = process.env.PORTABLE_EXECUTABLE_FILE;
  if (!p) return process.execPath;
  const dir = path.dirname(p);
  try {
    const list = fs.readdirSync(dir).map(f => /^SoporteLoL-(\d+)\.(\d+)\.(\d+)-portable\.exe$/i.exec(f)).filter(Boolean)
      .sort((a, b) => (b[1] - a[1]) || (b[2] - a[2]) || (b[3] - a[3]));
    const mine = list.find(m => `${m[1]}.${m[2]}.${m[3]}` === app.getVersion());
    if (mine) return path.join(dir, mine[0]);
    if (fs.existsSync(p)) return p;
    if (list[0]) return path.join(dir, list[0][0]);
  } catch { /* usa lo que hay */ }
  return fs.existsSync(p) ? p : process.execPath;
}
function applyLoginItem() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const s = store.get().settings;
  const exe = currentLauncher();
  try { app.setLoginItemSettings({ openAtLogin: !!s.autoStart, path: exe, args: ['--oculto'], name: 'Soporte LoL' }); L.log('Inicio con Windows:', s.autoStart ? 'activado → ' + exe : 'desactivado'); } catch (e) { L.log('Inicio con Windows falló:', e.message); }
}

function rebuildTray() {
  if (!tray) return;
  const s = store.get().settings;
  const sc = (a) => a.replace('Control', 'Ctrl');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Soporte LoL', click: showMain },
    { type: 'separator' },
    { label: (overlayVisible() ? 'Ocultar overlay' : 'Mostrar overlay') + '    ' + sc(s.shortcuts.toggleOverlay), click: () => toggleOverlay() },
    { label: 'Clics a través    ' + sc(s.shortcuts.toggleClickThrough), type: 'checkbox', checked: !!s.overlay.clickThrough, click: () => toggleClickThrough() },
    { type: 'separator' },
    { label: 'Salir', click: () => { quitting = true; app.quit(); } }
  ]));
}
function createTray() {
  const img = nativeImage.createFromPath(path.join(ROOT, 'assets', process.platform === 'win32' ? 'icon.ico' : 'tray.png'));
  tray = new Tray(img.isEmpty() ? nativeImage.createFromPath(path.join(ROOT, 'assets', 'icon.png')).resize({ width: 16 }) : img);
  tray.setToolTip('Soporte LoL');
  tray.on('click', showMain);
  rebuildTray();
}

// ---------------- Atajos ----------------
// Dos detectores a la vez: el atajo normal de Windows (RegisterHotKey) y un respaldo de bajo nivel
// (hook) que funciona aunque LoL tenga el foco u otra app use la misma combinación.
const hook = require('./hook');
const SHORTCUT_DEFAULTS = { toggleOverlay: 'Control+Shift+L', toggleClickThrough: 'Control+Shift+X' };
const SHORTCUT_FALLBACKS = {
  toggleOverlay: ['Control+Shift+L', 'Alt+Shift+L', 'Control+Shift+F10'],
  toggleClickThrough: ['Control+Shift+X', 'Alt+Shift+X', 'Control+Shift+F11']
};
const lastFire = {};
function fireShortcut(name, via) {
  const now = Date.now();
  if (now - (lastFire[name] || 0) < 450) return; // el mismo toque llega por los dos detectores
  lastFire[name] = now;
  L.log('Atajo presionado:', name, '(' + via + ')');
  if (name === 'toggleOverlay') toggleOverlay();
  else if (name === 'toggleClickThrough') toggleClickThrough();
  broadcast('shortcutPressed', { name, via });
}
function registerShortcuts() {
  const handlers = { toggleOverlay: () => fireShortcut('toggleOverlay', 'windows'), toggleClickThrough: () => fireShortcut('toggleClickThrough', 'windows') };
  const changed = [];
  // 1) Atajos guardados que son de Windows (Ctrl+C, Ctrl+V…) romperían copiar/pegar: se reemplazan
  const cur = store.get().settings.shortcuts;
  for (const name of Object.keys(SHORTCUT_DEFAULTS)) {
    const old = cur[name]; const sys = keys.systemConflict(old);
    if (sys) { store.setSettings({ shortcuts: { [name]: SHORTCUT_DEFAULTS[name] } }); changed.push({ name, accelerator: SHORTCUT_DEFAULTS[name], reason: (old || '').replace('Control', 'Ctrl') + ' es ' + sys + ' en Windows' }); }
  }
  if (changed.length) store.setSettings({ shortcutsCustom: false });
  let st = keys.registerAll(store.get().settings.shortcuts, handlers);
  // 2) Si otra app ya usa la combinación y no la elegiste tú, se usa una alternativa libre
  if (!store.get().settings.shortcutsCustom) {
    for (const name of Object.keys(SHORTCUT_FALLBACKS)) {
      if (st[name] && st[name].ok) continue;
      const taken = Object.values(store.get().settings.shortcuts);
      for (const alt of SHORTCUT_FALLBACKS[name]) {
        if (taken.includes(alt) && store.get().settings.shortcuts[name] !== alt) continue;
        store.setSettings({ shortcuts: { [name]: alt } });
        st = keys.registerAll(store.get().settings.shortcuts, handlers);
        if (st[name].ok) { const c = changed.find(x => x.name === name); if (c) c.accelerator = alt; else changed.push({ name, accelerator: alt }); break; }
      }
    }
  }
  // 3) Respaldo: aunque Windows no deje registrar la combinación, el hook la detecta igual
  const hookOn = hook.start(fireShortcut);
  hook.setCombos(store.get().settings.shortcuts);
  if (hookOn) for (const v of Object.values(st)) if (!v.ok) { v.ok = true; v.viaHook = true; v.error = null; }
  for (const v of Object.values(st)) v.hook = hookOn;
  if (changed.length) { L.log('Atajos cambiados:', changed); setTimeout(() => broadcast('shortcutFallback', changed), 2500); }
  broadcast('shortcuts', st);
  return st;
}
function suspendShortcuts() { require('electron').globalShortcut.unregisterAll(); hook.pause(true); }

// ---------------- IPC ----------------
function safe(fn) {
  return async (_e, ...args) => {
    try { return { ok: true, data: await fn(...args) }; }
    catch (e) { return { ok: false, error: e.message || String(e), status: e.status, noKey: e.noKey }; }
  };
}
function applySettingsSideEffects(s) {
  riot.configure({ apiKey: s.apiKey, platform: s.platform, region: s.region });
  lcu.setLeaguePath(s.leaguePath);
  svc.setAutoImport(s.autoImport);
  if (overlayWin) overlayWin.setOpacity(s.overlay.opacity || 0.94);
}

function setupIpc() {
  ipcMain.handle('app:init', safe(async () => {
    const d = store.get();
    return {
      version: app.getVersion(), settings: d.settings, notes: d.notes, quickNote: d.quickNote, manualMatches: d.manualMatches,
      dd: dd.clientData(), lcu: svc.S.lcu, timers: svc.S.timers, champSelect: svc.S.champSelect, liveGame: svc.S.liveGame,
      overlayBuild: svc.S.overlayBuild, scout: svc.S.scout || null, activeNotes: svc.S.activeNotes || [], update: lastUpdate, perf: perfActive, overlay: overlayStatus(), shortcuts: keys.status(), userData: app.getPath('userData')
    };
  }));
  ipcMain.handle('dd:refresh', safe(async () => { await dd.refresh(store.get().settings.lang); const c = dd.clientData(); broadcast('dd', c); return c.version; }));
  ipcMain.handle('settings:set', safe(async (patch) => {
    const s = store.setSettings(patch); applySettingsSideEffects(s); rebuildTray(); broadcast('settings', s);
    if (patch.overlayLayout) applyOverlayLayout(!!patch.overlayLayout.size || 'mini' in patch.overlayLayout);
    if ('overlayStyle' in patch && overlayWin && !overlayWin.isDestroyed()) { const vis = overlayVisible(); overlayWin.destroy(); overlayWin = null; createOverlay(); if (vis) setTimeout(() => toggleOverlay(true), 400); }
    if ('perfMode' in patch) updatePerf();
    if ('autoStart' in patch) applyLoginItem();
    return s;
  }));
  ipcMain.handle('cs:hover', safe(async (o) => svc.champSelectHover(o)));
  ipcMain.handle('spells:set', safe(async (o) => svc.setSpells(o)));
  ipcMain.handle('meta:build', safe(async ({ champ, role }) => svc.proBuildFor(champ, role)));
  ipcMain.handle('meta:status', safe(async () => svc.metaStatus()));
  ipcMain.handle('meta:refresh', safe(async () => svc.metaRefresh()));
  ipcMain.handle('lp:get', safe(async () => { await svc.snapshotLP().catch(() => {}); return svc.lpSummary(); }));
  ipcMain.handle('timeline:get', safe(async (gameId) => svc.timelineFor(gameId)));
  // Acomodar los recuadros: la capa de carga se vuelve interactiva sobre tu última captura limpia
  ipcMain.handle('loading:calibrate', safe(async () => {
    if (!loadWin) createLoadWin();
    const bg = lastCleanCapture();
    const send = () => { loadWin.setIgnoreMouseEvents(false); loadWin.setFocusable(true); loadWin.webContents.send('evt', 'calibrate', { bg: bg ? require('url').pathToFileURL(bg).href : null, layout: store.get().settings.loadingLayout }); loadWin.show(); loadWin.focus(); };
    if (loadWin.webContents.isLoading()) loadWin.webContents.once('did-finish-load', send); else send();
    return { bg: !!bg };
  }));
  ipcMain.handle('loading:calibrateEnd', safe(async (layout) => {
    if (layout) store.setSettings({ loadingLayout: layout });
    if (loadWin) { loadWin.setIgnoreMouseEvents(true); loadWin.setFocusable(false); loadWin.hide(); }
    broadcast('settings', store.get().settings);
    return store.get().settings.loadingLayout;
  }));
  ipcMain.handle('loading:openCaptures', safe(async () => { const dir = path.join(app.getPath('userData'), 'capturas'); fs.mkdirSync(dir, { recursive: true }); shell.openPath(dir); return dir; }));
  ipcMain.handle('loading:test', safe(async () => {
    // Ejemplo con datos inventados para ver cómo se acomoda sobre tu pantalla
    const ids = ['Garen', 'LeeSin', 'Ahri', 'Jinx', 'Thresh', 'Darius', 'Viego', 'Zed', 'Caitlyn', 'Nautilus'];
    const tiers = ['GOLD', 'SILVER', 'PLATINUM', 'SILVER', 'GOLD', 'EMERALD', 'GOLD', 'PLATINUM', 'SILVER', 'BRONZE'];
    const pos = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
    const mk = (i) => { const c = svc.champById ? svc.champById(ids[i]) : null; const w = 20 + i * 3; return { riotId: 'Jugador ' + (i + 1) + '#LAN', champion: c ? { id: c.id, key: c.key, name: c.name, image: c.image.full } : { id: ids[i], name: ids[i] }, position: pos[i % 5], isMe: i === 2, rank: { tier: tiers[i], division: ['I', 'II', 'III', 'IV'][i % 4], lp: 10 + i * 7, wins: w, losses: 18 + (i % 4) * 4 }, games: 12, winrate: [0.58, 0.42, 0.5, 0.67, 0.33][i % 5], kda: 2 + (i % 4) * 0.7, champGames: i % 3 === 0 ? 0 : 3 + i, champWr: 0.4 + (i % 5) * 0.06, tags: i % 4 === 0 ? [{ t: 'Racha de 3 derrotas', k: 'bad' }] : i % 4 === 1 ? [{ t: 'Main de ' + ids[i], k: 'good' }] : [], strengths: ['Farmea muy bien'], weaknesses: ['Muere mucho a inicio de partida'], exploit: [] }; };
    const sc = { gameId: 'ejemplo', status: 'listo', alliesTop: true, myPos: 'MIDDLE', allies: [0, 1, 2, 3, 4].map(mk), enemies: [5, 6, 7, 8, 9].map(mk) };
    if (!loadWin) createLoadWin();
    const show = () => { loadWin.webContents.send('evt', 'scout', sc); loadWin.showInactive(); loadWin.setAlwaysOnTop(true, 'screen-saver', 2); loadWin.moveTop(); setTimeout(() => { if (!loadWin) return; if (!svc.S.scout || svc.clockRunning() || loadDoneFor === svc.S.scout.gameId) loadWin.hide(); else loadWin.webContents.send('evt', 'scout', svc.S.scout); }, 8000); };
    if (loadWin.webContents.isLoading()) loadWin.webContents.once('did-finish-load', show); else show();
    return true;
  }));
  ipcMain.handle('coach:goals', safe(async () => svc.goalsInfo()));
  ipcMain.handle('coach:newGoal', safe(async () => svc.newGoal()));
  ipcMain.handle('coach:pool', safe(async () => svc.idealPool()));
  ipcMain.handle('coach:lane', safe(async (q) => q ? svc.laneFor(q) : svc.getLane()));
  ipcMain.handle('tilt:mute', safe(async () => svc.muteTiltToday()));
  ipcMain.handle('stats:get', safe(async () => svc.champStats()));
  ipcMain.handle('rivals:get', safe(async () => svc.rivalHistory()));
  ipcMain.handle('shortcut:check', safe(async (acc) => keys.checkConflict(acc)));
  ipcMain.handle('shortcut:suspend', safe(async () => { suspendShortcuts(); return true; }));
  ipcMain.handle('shortcut:resume', safe(async () => { hook.pause(false); return registerShortcuts(); }));
  ipcMain.handle('shortcut:reset', safe(async () => { store.setSettings({ shortcuts: { ...SHORTCUT_DEFAULTS }, shortcutsCustom: false }); hook.pause(false); registerShortcuts(); rebuildTray(); broadcast('settings', store.get().settings); return keys.status(); }));
  ipcMain.handle('shortcut:set', safe(async ({ name, accelerator }) => {
    const prev = store.get().settings.shortcuts[name];
    const others = Object.entries(store.get().settings.shortcuts).filter(([k]) => k !== name).map(([, v]) => keys.normalize(v));
    hook.pause(false);
    if (others.includes(keys.normalize(accelerator))) { registerShortcuts(); throw new Error('Esa combinación ya la usa el otro atajo.'); }
    const chk = keys.checkConflict(accelerator);
    if (!chk.ok) { registerShortcuts(); throw new Error(chk.warnings.join(' ')); }
    store.setSettings({ shortcuts: { [name]: accelerator }, shortcutsCustom: true });
    const st = registerShortcuts();
    if (!st[name].ok) { store.setSettings({ shortcuts: { [name]: prev } }); registerShortcuts(); throw new Error(st[name].error); }
    L.log('Atajo cambiado:', name, '→', accelerator, st[name].viaHook ? '(solo con el detector de respaldo: otra app también usa esta combinación)' : '');
    rebuildTray(); broadcast('settings', store.get().settings);
    return keys.status();
  }));
  ipcMain.handle('overlay:toggle', safe(async (force) => { toggleOverlay(force); return overlayStatus(); }));
  ipcMain.handle('overlay:clickthrough', safe(async (on) => { applyClickThrough(on ?? !store.get().settings.overlay.clickThrough); return overlayStatus(); }));
  ipcMain.handle('overlay:interactive', safe(async (on) => { // permite interactuar mientras el mouse esté encima aunque haya click-through
    if (overlayWin && store.get().settings.overlay.clickThrough) overlayWin.setIgnoreMouseEvents(!on, { forward: true }); return true;
  }));
  ipcMain.handle('build:get', safe(async ({ champ, role, enemies }) => svc.buildFor(champ, role, enemies || [])));
  ipcMain.handle('build:options', safe(async ({ champ, role, enemies, vs }) => svc.buildOptions(champ, role, enemies || [], vs || null)));
  ipcMain.handle('overlay:setBuild', safe(async ({ champ, role, enemies }) => { svc.setOverlayBuild(champ, role, enemies || []); return svc.S.overlayBuild; }));
  if (process.env.SOPORTE_LOL_DEBUG) ipcMain.handle('debug:fight', safe(async (players) => require('./knowledge/teamfight').analyze(dd.state, players, (p) => p.champion && dd.state.champions[p.champion.id])));
  if (process.env.SOPORTE_LOL_DEBUG) ipcMain.handle('debug:emit', safe(async (name, payload) => broadcast(name, payload)));
  ipcMain.handle('progress:get', safe(async () => svc.progress()));
  ipcMain.handle('mnotes:get', safe(async () => svc.matchupNotes()));
  ipcMain.handle('mnotes:save', safe(async (list) => svc.saveMatchupNotes(list)));
  ipcMain.handle('mnotes:active', safe(async () => svc.S.activeNotes || []));
  ipcMain.handle('update:check', safe(async () => { const r = await updater.check(store.get().settings.updateRepo); lastUpdate = r; broadcast('update', r); return r; }));
  ipcMain.handle('update:apply', safe(async () => { if (!lastUpdate || !lastUpdate.available) throw new Error('No hay actualización pendiente.'); quitting = true; return updater.apply(lastUpdate.available, (pct) => broadcast('updateProgress', pct)); }));
  ipcMain.handle('update:folder', safe(async () => updater.openFolder()));
  ipcMain.handle('guide:champ', safe(async ({ champ, role, enemies }) => svc.champGuide(champ, { role, enemies })));
  ipcMain.handle('style:list', safe(async () => svc.STYLE_LIST));
  ipcMain.handle('style:build', safe(async ({ champ, role, style }) => svc.styleBuild(champ, role, style)));
  ipcMain.handle('random:roll', safe(async (opts) => svc.randomRoll(opts)));
  ipcMain.handle('import:runes', safe(async (b, opts) => svc.importRunes(b, opts)));
  ipcMain.handle('import:spells', safe(async (b) => svc.importSpells(b)));
  ipcMain.handle('import:items', safe(async (b) => svc.importItems(b)));
  ipcMain.handle('overlay:setCustom', safe(async (b) => svc.pinOverlayBuild(b)));
  ipcMain.handle('draft:suggest', safe(async (args) => svc.draftSuggest(args)));
  ipcMain.handle('profile:get', safe(async () => svc.myProfile(store.get().settings)));
  ipcMain.handle('player:lookup', safe(async ({ riotId, puuid }) => svc.lookupPlayer(riotId, puuid)));
  ipcMain.handle('live:teams', safe(async () => svc.liveTeams(store.get().settings)));
  ipcMain.handle('timer:add', safe(async (t) => svc.addTimer(t)));
  ipcMain.handle('timer:remove', safe(async (id) => svc.removeTimer(id)));
  ipcMain.handle('timer:clear', safe(async () => svc.clearTimers()));
  ipcMain.handle('notes:save', safe(async (notes) => { store.get().notes = notes; store.save(); broadcast('notes', notes); return true; }));
  ipcMain.handle('quicknote:set', safe(async (txt) => { store.get().quickNote = txt; store.save(); broadcast('quickNote', txt); return true; }));
  ipcMain.handle('manual:add', safe(async (list) => {
    const arr = Array.isArray(list) ? list : [list];
    for (const m of arr) store.get().manualMatches.push({ ...m, id: 'm' + Date.now() + Math.random().toString(36).slice(2, 6), date: m.date || Date.now() });
    store.save(); return store.get().manualMatches;
  }));
  ipcMain.handle('manual:remove', safe(async (id) => { const d = store.get(); d.manualMatches = d.manualMatches.filter(m => m.id !== id); store.save(); return d.manualMatches; }));
  ipcMain.handle('manual:parse', safe(async (text) => svc.analysis.parsePasted(text)));
  ipcMain.handle('riot:test', safe(async () => {
    const s = store.get().settings;
    if (!riot.hasKey()) throw new Error('No hay API key.');
    if (!s.riotId || !s.riotId.includes('#')) { await riot.api.accountByRiotId('Riot', 'NA1').catch(e => { if (e.status !== 404) throw e; }); return 'La key funciona.'; }
    const [n, t] = [s.riotId.slice(0, s.riotId.lastIndexOf('#')), s.riotId.slice(s.riotId.lastIndexOf('#') + 1)];
    const acc = await riot.api.accountByRiotId(n, t);
    return 'La key funciona. Cuenta encontrada: ' + acc.gameName + '#' + acc.tagLine;
  }));
  ipcMain.handle('meta:open', safe(async () => { svc.loadMeta(); await shell.openPath(svc.metaPath()); return svc.metaPath(); }));
  ipcMain.handle('meta:reload', safe(async () => { svc.loadMeta(); return Object.keys(svc.S.meta.tiers || {}).length; }));
  ipcMain.handle('lcu:retry', safe(async () => { await svc.pollLcu(); return svc.S.lcu; }));
  ipcMain.handle('open:external', safe(async (url) => { if (/^https:\/\/(developer\.riotgames\.com|support-leagueoflegends\.riotgames\.com|www\.leagueoflegends\.com)/.test(url)) await shell.openExternal(url); return true; }));
  ipcMain.handle('win:minimize', safe(async () => mainWin && mainWin.minimize()));
  ipcMain.handle('win:maximize', safe(async () => { if (!mainWin) return; mainWin.isMaximized() ? mainWin.unmaximize() : mainWin.maximize(); }));
  ipcMain.handle('win:close', safe(async () => mainWin && mainWin.close()));
  ipcMain.handle('win:quit', safe(async () => { quitting = true; app.quit(); }));
  ipcMain.handle('overlay:miniHeight', safe(async (h) => setMiniHeight(Number(h) || 74)));
  ipcMain.handle('stats:builds', safe(async ({ champ, role }) => svc.buildResults(champ, role)));
  ipcMain.handle('stats:weekly', safe(async () => svc.weekly()));
  ipcMain.handle('stats:duos', safe(async () => svc.duos()));
  ipcMain.handle('diag:copy', safe(async () => { const t = svc.diagnostic(); require('electron').clipboard.writeText(t); return t.length; }));
  ipcMain.handle('backup:info', safe(async () => ({ list: store.backups(), restored: store.restoredFrom() })));
  ipcMain.handle('backup:open', safe(async () => { store.backupDaily(); fs.mkdirSync(store.backupDir(), { recursive: true }); shell.openPath(store.backupDir()); return true; }));
  ipcMain.handle('overlay:hide', safe(async () => toggleOverlay(false)));
}

// ---------------- Arranque ----------------
app.whenReady().then(async () => {
  if (!gotLock) return;
  L.log('App lista; datos en', app.getPath('userData'));
  try { updater.healOnStart(); } catch (e) { L.log('healOnStart: ' + e.message); }
  store.load();
  if (store.restoredFrom()) setTimeout(() => broadcast('notice', { text: 'Tus datos estaban dañados y se recuperaron del respaldo del ' + store.restoredFrom().slice(6, 16) + '.' }), 6000);
  try { svc.recoverFromLog(fs.readFileSync(path.join(app.getPath('userData'), 'soporte-lol.log'), 'utf8')); } catch { /* primera vez */ }
  const s = store.get().settings;
  applySettingsSideEffects(s);
  svc.loadMeta();
  applyLoginItem();
  // Data Dragon: parche más reciente en cada arranque y revisión diaria
  dd.refresh(s.lang).then((r) => { L.log('Data Dragon:', r); broadcast('dd', dd.clientData()); }).catch(e => L.log('Data Dragon falló:', e));
  if (process.env.SOPORTE_LOL_DEBUG) require('./debug').fakeImages();
  setupIpc();
  createMain(); L.log('Ventana creada');
  setTimeout(() => {
    try { createTray(); L.log('Bandeja lista'); } catch (e) { L.log('Bandeja falló:', e); }
    try { const r = registerShortcuts(); L.log('Atajos:', r); } catch (e) { L.log('Atajos fallaron:', e); }
  }, 50);
  if (s.overlay.visible) setTimeout(() => toggleOverlay(true), 1500);
  // Buscar actualizaciones al iniciar y cada 6 horas
  const autoUpdate = async () => { if (store.get().settings.autoCheckUpdates === false) return; try { lastUpdate = await updater.check(store.get().settings.updateRepo); if (lastUpdate.available) { L.log('Actualización disponible:', lastUpdate.available.version); broadcast('update', lastUpdate); } } catch (e) { L.log('Buscar actualización falló:', e.message); } };
  setTimeout(autoUpdate, 15000); setInterval(autoUpdate, 6 * 3600 * 1000);
  setTimeout(() => L.log('Funcionando OK (10 s)', 'cliente:', svc.S.lcu.connected ? 'conectado' : (svc.S.lcu.error || 'no')), 10000);
  setInterval(async () => { const before = dd.state.version; await dd.refresh(store.get().settings.lang); if (dd.state.version !== before || Date.now() - dd.state.loadedAt < 5000) broadcast('dd', dd.clientData()); }, 6 * 3600 * 1000);

  // Bucles de detección (cliente y partida)
  // En partida: cada 1 s el primer minuto (para quitar la pantalla de carga justo al empezar), luego cada 2 s.
  // El cliente (LCU) casi no cambia durante la partida: se revisa cada 5 s.
  const lcuLoop = async () => { await svc.pollLcu(); const ph = svc.S.lcu.phase; setTimeout(lcuLoop, ph === 'ChampSelect' ? 1000 : ph === 'InProgress' ? 5000 : 3000); };
  const liveLoop = async () => { await svc.pollLive(store.get().settings).catch(() => {}); const lg = svc.S.liveGame; setTimeout(liveLoop, !lg ? 4000 : lg.gameTime < 60 ? 1000 : 2000); };
  setTimeout(lcuLoop, 800); setTimeout(liveLoop, 1500);
  // Completa en segundo plano el rival de línea de tus partidas guardadas (nunca durante una partida)
  setTimeout(() => svc.backfillRivals().catch(() => {}), 30000); setInterval(() => svc.backfillRivals().catch(() => {}), 60000);
  // Partidas terminadas que falta guardar (ver svc/pendientes.js)
  setInterval(() => svc.processPending().catch(() => {}), 5000);
  setInterval(() => store.backupDaily(), 3600000);
});

app.on('before-quit', () => { quitting = true; L.log('Cerrando la app'); });
app.on('child-process-gone', (_e, d) => L.log('Proceso interno terminó:', d));
process.on('exit', (c) => L.log('Salida del proceso, código', c));
app.on('will-quit', () => { store.flush(); require('electron').globalShortcut.unregisterAll(); hook.stop(); });
app.on('window-all-closed', () => { /* sigue en la bandeja */ });
