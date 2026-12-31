// ¿Qué ventana está al frente? Se usa para que las tarjetas de la pantalla de carga solo se vean sobre LoL
// y no tapen el Bloc de notas, Discord o lo que tengas abierto. Solo pregunta a Windows el título de la ventana activa.
let api; let failed = false;
function load() {
  if (api || failed) return api;
  if (process.platform !== 'win32') { failed = true; return null; }
  try {
    const koffi = require('koffi'); const u = koffi.load('user32.dll');
    api = { fg: u.func('void* __stdcall GetForegroundWindow()'), title: u.func('int __stdcall GetWindowTextW(void* hWnd, void* buf, int max)') };
  } catch (e) { failed = true; require('./log').log('Ventana activa: no disponible (' + e.message + ')'); }
  return api;
}
// Devuelve el título de la ventana activa, o null si no se puede saber
function foregroundTitle() {
  const a = load(); if (!a) return null;
  try { const h = a.fg(); if (!h) return ''; const b = Buffer.alloc(1024); const n = a.title(h, b, 511); return b.toString('utf16le', 0, Math.max(0, n) * 2); }
  catch (e) { failed = true; api = null; require('./log').log('Ventana activa: falló (' + e.message + ')'); return null; }
}
const GAME = /^League of Legends \(TM\) Client$/i;
// true/false si se sabe; null si no se puede saber (entonces la app se comporta como antes)
function gameInFront() { const t = foregroundTitle(); if (t == null) return null; return GAME.test(t.trim()) || /^Soporte LoL/.test(t); }
module.exports = { foregroundTitle, gameInFront };
