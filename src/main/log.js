// Registro simple en %APPDATA%\SoporteLoL-Hextech\soporte-lol.log (ayuda a diagnosticar problemas)
const fs = require('fs');
const path = require('path');
let file = null;
function init(app) {
  try {
    file = path.join(app.getPath('userData'), 'soporte-lol.log');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try { if (fs.statSync(file).size > 2_000_000) fs.renameSync(file, file + '.old'); } catch { /* nuevo */ }
  } catch { file = null; }
}
function log(...args) {
  const line = new Date().toISOString() + ' ' + args.map(a => a instanceof Error ? (a.stack || a.message) : typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') + '\n';
  if (file) { try { fs.appendFileSync(file, line); } catch { /* ignore */ } }
  if (process.env.SOPORTE_LOL_DEBUG) { try { process.stdout.write(line); } catch { /* sin consola */ } }
}
module.exports = { init, log };
