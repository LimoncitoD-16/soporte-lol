// Respaldo de atajos con un "hook" de teclado de bajo nivel (uiohook).
// Windows entrega primero las teclas a este hook, así que el atajo funciona aunque LoL
// tenga el foco o aunque otra app ya haya registrado la misma combinación.
// Solo compara las teclas con tus atajos: no guarda ni envía nada de lo que escribes.
const L = require('./log');

let hook = null; let K = null;
let combos = []; // [{ name, mods:{ctrl,alt,shift,meta}, code }]
let onFire = null;
let paused = false;
const held = new Set();

function codeFor(key) {
  if (!K) return null;
  const k = key.trim();
  if (/^[A-Z]$/i.test(k)) return K[k.toUpperCase()];
  if (/^\d$/.test(k)) return K[k];
  if (/^F\d{1,2}$/i.test(k)) return K[k.toUpperCase()];
  if (/^num\d$/i.test(k)) return K['Numpad' + k.slice(3)];
  const map = { Space: 'Space', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', '-': 'Minus', '=': 'Equal', ',': 'Comma', '.': 'Period', '/': 'Slash', '\\': 'Backslash', '[': 'BracketLeft', ']': 'BracketRight', ';': 'Semicolon', "'": 'Quote', '`': 'Backquote', numadd: 'NumpadAdd', numsub: 'NumpadSubtract', nummult: 'NumpadMultiply', numdiv: 'NumpadDivide' };
  return map[k] != null ? K[map[k]] : null;
}

function parse(name, acc) {
  const parts = (acc || '').split('+').map(p => p.trim());
  const mods = { ctrl: false, alt: false, shift: false, meta: false };
  let key = null;
  for (const p of parts) {
    if (['Control', 'Ctrl', 'CommandOrControl', 'CmdOrCtrl'].includes(p)) mods.ctrl = true;
    else if (p === 'Alt') mods.alt = true;
    else if (p === 'Shift') mods.shift = true;
    else if (p === 'Super' || p === 'Meta') mods.meta = true;
    else key = p;
  }
  const code = key ? codeFor(key) : null;
  return code != null ? { name, mods, code } : null;
}

function start(fire) {
  onFire = fire;
  if (hook) return true;
  if (process.platform !== 'win32' && !process.env.SOPORTE_LOL_HOOK) return false;
  try {
    const m = require('uiohook-napi');
    hook = m.uIOhook; K = m.UiohookKey;
    hook.on('keydown', (e) => {
      if (paused || held.has(e.keycode)) return;
      held.add(e.keycode);
      for (const c of combos) {
        if (c.code === e.keycode && c.mods.ctrl === !!e.ctrlKey && c.mods.alt === !!e.altKey && c.mods.shift === !!e.shiftKey && c.mods.meta === !!e.metaKey) {
          try { onFire && onFire(c.name, 'hook'); } catch (err) { L.log('Atajo (hook) falló:', err.message); }
        }
      }
    });
    hook.on('keyup', (e) => held.delete(e.keycode));
    hook.start();
    L.log('Detector de atajos de respaldo: activo');
    return true;
  } catch (e) {
    hook = null;
    L.log('Detector de atajos de respaldo no disponible:', e.message);
    return false;
  }
}

function setCombos(map) { combos = Object.entries(map || {}).map(([n, a]) => parse(n, a)).filter(Boolean); held.clear(); }
function pause(v) { paused = !!v; held.clear(); }
function stop() { try { hook && hook.stop(); } catch { /* nada */ } hook = null; }
function active() { return !!hook; }

module.exports = { start, setCombos, pause, stop, active };
