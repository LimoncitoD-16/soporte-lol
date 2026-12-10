// Solo para pruebas automáticas (variable SOPORTE_LOL_DEBUG): registra errores y toma capturas.
const fs = require('fs');
const path = require('path');
function attach(win, name) {
  const out = process.env.SOPORTE_LOL_DEBUG;
  win.webContents.on('console-message', (_e, level, message, line, source) => { if (level >= 2) fs.appendFileSync(path.join(out, 'console.log'), `[${name}] ${message} (${source}:${line})\n`); });
  win.webContents.on('render-process-gone', (_e, d) => fs.appendFileSync(path.join(out, 'console.log'), `[${name}] CRASH ${JSON.stringify(d)}\n`));
  win.webContents.on('did-finish-load', () => {
    const tabs = (process.env.SOPORTE_LOL_TABS || '').split(',').filter(Boolean);
    let i = 0;
    const shot = async () => {
      const tv = (tabs[i] || '').split('@')[0];
      if (name === 'main' && tv) await win.webContents.executeJavaScript(`(document.querySelector('[data-tab="${tv}"]') || { click: () => go('${tv}') }).click(); true`).catch(() => {});
      await new Promise(r => setTimeout(r, 1500));
      const img = await win.webContents.capturePage();
      fs.writeFileSync(path.join(out, `${name}-${tabs[i] || 'x'}.png`), img.toPNG());
      i++; if ((name === 'main' || name === 'overlay') && i < tabs.length) shot();
    };
    setTimeout(async () => {
      if (name === 'main' && process.env.SOPORTE_LOL_SCRIPT) await win.webContents.executeJavaScript(fs.readFileSync(process.env.SOPORTE_LOL_SCRIPT, 'utf8')).catch(e => fs.appendFileSync(path.join(out, 'console.log'), 'SCRIPT ' + e.message + '\n'));
      shot();
    }, 2500);
  });
}
// Imágenes de prueba sin internet (solo pruebas: SOPORTE_LOL_FAKEIMG)
function fakeImages() {
  const dir = process.env.SOPORTE_LOL_FAKEIMG; if (!dir) return;
  const { session } = require('electron');
  session.defaultSession.protocol.handle('https', (req) => {
    const u = req.url;
    const real = process.env.SOPORTE_LOL_REALIMG;   // imágenes reales guardadas para pruebas
    if (real) { const m = /\/(splash|loading)\/([^/]+)$/.exec(u) || /\/img\/(champion)\/([^/]+)$/.exec(u); if (m) { const fp = path.join(real, m[1], m[2]); if (fs.existsSync(fp)) return new Response(fs.readFileSync(fp), { headers: { 'content-type': fp.endsWith('.png') ? 'image/png' : 'image/jpeg' } }); } }
    let h = 0; for (const ch of u) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const n = h % 8;
    const f = /\/splash\//.test(u) ? `splash${n}.jpg` : /\/loading\//.test(u) ? `loading${n}.jpg` : `sq${n}.png`;
    const type = f.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return new Response(fs.readFileSync(path.join(dir, f)), { headers: { 'content-type': type } });
  });
}
module.exports = { attach, fakeImages };
