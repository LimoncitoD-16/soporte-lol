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
  return { source: 'github', version: String(rel.tag_name || '').replace(/^v/i, ''), url: asset.browser_download_url, name: asset.name, notes: rel.body || '', size: asset.size };
}

async function check(repo) {
  const current = parseV(app.getVersion());
  const list = localCandidates();
  let ghError = null;
  try { const g = await githubCandidate(repo); if (g) list.push(g); } catch (e) { ghError = e.message; }
  const newer = list.filter(c => cmp(parseV(c.version), current) > 0).sort((a, b) => cmp(parseV(b.version), parseV(a.version)));
  return { current: app.getVersion(), available: newer[0] || null, ghError, checkedAt: Date.now() };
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
  fs.renameSync(tmp, dest);
  return dest;
}

async function apply(c, onProgress) {
  const file = c.source === 'github' ? await download(c, onProgress) : c.file;
  if (!fs.existsSync(file)) throw new Error('No encuentro el archivo de la nueva versión.');
  const child = spawn(file, [], { detached: true, stdio: 'ignore', cwd: path.dirname(file) });
  child.unref();
  setTimeout(() => app.exit(0), 1500); // la nueva versión toma el control
  return file;
}

function openFolder() { shell.openPath(exeDir()); }

module.exports = { check, apply, openFolder, exeDir };
