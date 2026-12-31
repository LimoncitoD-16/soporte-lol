// Actualizaciones de la app.
// Fuentes: (1) la carpeta donde está tu .exe (si aparece un SoporteLoL-x.y.z-portable.exe más nuevo)
//          (2) opcional: un repositorio de GitHub con "Releases" (usuario/repositorio en Ajustes).
// Al actualizar se abre la versión nueva y esta se cierra sola (traspaso automático).
const fs = require('fs');
const path = require('path');
const { app, net, shell } = require('electron');
const { spawn } = require('child_process');

const NAME_RE = /^SoporteLoL-(\d+)\.(\d+)\.(\d+)-portable\.exe$/i;
const cmp = (a, b) => { for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); } return 0; };
const parseV = (v) => String(v || '').replace(/^v/i, '').split('.').map(Number);

function exeDir() {
  const p = process.env.PORTABLE_EXECUTABLE_FILE;
  if (p) return path.dirname(p);
  return path.dirname(path.dirname(process.execPath)); // versión en carpeta: .../instalador/Soporte LoL/Soporte LoL.exe → .../instalador
}

function localCandidates() {
  const out = [];
  for (const dir of [...new Set([exeDir(), path.join(app.getPath('downloads'))])]) {
    try {
      for (const f of fs.readdirSync(dir)) {
        const m = NAME_RE.exec(f);
        if (m) out.push({ source: 'carpeta', version: `${m[1]}.${m[2]}.${m[3]}`, file: path.join(dir, f) });
      }
    } catch { /* carpeta no accesible */ }
  }
  return out;
}

async function githubCandidate(repo) {
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return null;
  const res = await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error('GitHub respondió ' + res.status + (res.status === 404 ? ' (revisa el nombre del repositorio o que tenga un Release publicado)' : ''));
  const rel = await res.json();
  const asset = (rel.assets || []).find(a => NAME_RE.test(a.name));
  if (!asset) return null;
  return { source: 'github', version: String(rel.tag_name || '').replace(/^v/i, ''), url: asset.browser_download_url, name: asset.name, notes: rel.body || '', size: asset.size, digest: asset.digest || null };
}

async function check(repo) {
  const current = parseV(app.getVersion());
  const list = localCandidates();
  let ghError = null;
  try { const g = await githubCandidate(repo); if (g) list.push(g); } catch (e) { ghError = e.message; }
  const newer = list.filter(c => cmp(parseV(c.version), current) > 0).sort((a, b) => cmp(parseV(b.version), parseV(a.version)));
  return { current: app.getVersion(), available: newer[0] || null, ghError, checkedAt: Date.now() };
}

function verify(f, c) {
  const st = fs.statSync(f);
  if (c.size && st.size !== c.size) throw new Error('La descarga quedó incompleta. Intenta de nuevo.');
  const head = Buffer.alloc(2); const fd = fs.openSync(f, 'r'); fs.readSync(fd, head, 0, 2, 0);
  if (head.toString('latin1') !== 'MZ') { fs.closeSync(fd); throw new Error('El archivo descargado no es un programa válido.'); }
  const m = /^sha256:([0-9a-f]{64})$/i.exec(c.digest || '');
  if (m) {
    const h = require('crypto').createHash('sha256'); const buf = Buffer.alloc(4 << 20); let n; let pos = 0;
    while ((n = fs.readSync(fd, buf, 0, buf.length, pos)) > 0) { h.update(buf.subarray(0, n)); pos += n; }
    if (h.digest('hex') !== m[1].toLowerCase()) { fs.closeSync(fd); throw new Error('El archivo descargado no coincide con el publicado en GitHub. No se instaló nada.'); }
  }
  fs.closeSync(fd);
}
async function download(c, onProgress) {
  const dest = path.join(exeDir(), c.name);
  const res = await net.fetch(c.url);
  if (!res.ok) throw new Error('No se pudo descargar (' + res.status + ')');
  const total = Number(res.headers.get('content-length')) || c.size || 0;
  const reader = res.body.getReader();
  const tmp = dest + '.descargando';
  const fd = fs.openSync(tmp, 'w');
  let got = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      fs.writeSync(fd, Buffer.from(value)); got += value.length;
      if (onProgress && total) onProgress(Math.round(got / total * 100));
    }
  } finally { fs.closeSync(fd); }
  // Antes de instalar se comprueba que el archivo llegó completo y es el mismo que publicó GitHub
  try { verify(tmp, c); } catch (e) { try { fs.unlinkSync(tmp); } catch { /* nada */ } throw e; }
  fs.renameSync(tmp, dest);
  return dest;
}

// El .exe "oficial" (al que apuntan los accesos directos): SoporteLoL.exe en la carpeta de instalación
function mainExe() {
  const cur = process.env.PORTABLE_EXECUTABLE_FILE; if (!cur || !path.isAbsolute(cur)) return null;
  return NAME_RE.test(path.basename(cur)) ? path.join(path.dirname(cur), 'SoporteLoL.exe') : cur;
}
// Pone el archivo nuevo EN LUGAR del SoporteLoL.exe que usan los accesos directos.
// (Antes solo se abría la versión descargada y, al cerrar y volver a abrir, regresaba la anterior.)
function installOver(newFile) {
  const main = mainExe();
  if (!main || path.resolve(main) === path.resolve(newFile) || !fs.existsSync(path.dirname(main))) return null;
  const old = main.replace(/\.exe$/i, '.anterior.exe');
  try {
    try { fs.unlinkSync(old); } catch { /* no había */ }
    if (fs.existsSync(main)) fs.renameSync(main, old);   // Windows deja renombrar aunque esté en uso
    fs.copyFileSync(newFile, main);
    return main;
  } catch (e) {
    try { if (!fs.existsSync(main) && fs.existsSync(old)) fs.renameSync(old, main); } catch { /* nada */ }
    return null;
  }
}
async function apply(c, onProgress) {
  const file = c.source === 'github' ? await download(c, onProgress) : c.file;
  if (!fs.existsSync(file)) throw new Error('No encuentro el archivo de la nueva versión.');
  const installed = installOver(file);
  if (installed && c.source === 'github') { try { fs.unlinkSync(file); } catch { /* se borra en el siguiente inicio */ } }
  const target = installed || file;
  const child = spawn(target, [], { detached: true, stdio: 'ignore', cwd: path.dirname(target) });
  child.unref();
  try { require('./store').flush(); } catch { /* nada */ }
  setTimeout(() => app.exit(0), 1500); // la nueva versión toma el control
  return target;
}
// Al iniciar: si esta versión se abrió desde un SoporteLoL-x.y.z-portable.exe (actualización vieja),
// se copia sobre SoporteLoL.exe para que los accesos directos abran esta versión; y se limpia lo que sobra.
function healOnStart() {
  const cur = process.env.PORTABLE_EXECUTABLE_FILE; if (!cur || !path.isAbsolute(cur)) return;
  const dir = path.dirname(cur); const L = require('./log');
  try {
    if (NAME_RE.test(path.basename(cur)) && dir.toLowerCase().includes(path.join('programs', 'soporte lol').toLowerCase())) {
      const r = installOver(cur); if (r) L.log('Actualización: SoporteLoL.exe ahora es la versión ' + app.getVersion());
    }
  } catch (e) { L.log('Actualización: no se pudo reemplazar SoporteLoL.exe: ' + e.message); }
  setTimeout(() => {
    try { const old = path.join(dir, 'SoporteLoL.anterior.exe'); if (fs.existsSync(old)) fs.unlinkSync(old); } catch { /* sigue en uso */ }
    try { for (const f of fs.readdirSync(dir)) { const m = NAME_RE.exec(f); if (!m || path.join(dir, f) === cur) continue; if (cmp([+m[1], +m[2], +m[3]], parseV(app.getVersion())) <= 0) fs.unlinkSync(path.join(dir, f)); } } catch { /* nada */ }
    // Versiones viejas ya descomprimidas (%LOCALAPPDATA%\SoporteLoL\app-xxxx)
    try {
      const appDir = path.dirname(path.dirname(process.execPath));
      if (/soporteLoL$/i.test(appDir)) for (const d of fs.readdirSync(appDir)) { const full = path.join(appDir, d); if (/^app-/.test(d) && full !== path.dirname(process.execPath)) { try { fs.rmSync(full, { recursive: true, force: true }); } catch { /* en uso */ } } }
    } catch { /* nada */ }
  }, 20000);
}

function openFolder() { shell.openPath(exeDir()); }

module.exports = { verify, healOnStart, check, apply, openFolder, exeDir };
