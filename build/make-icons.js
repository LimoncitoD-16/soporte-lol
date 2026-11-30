// Regenera los PNG/ICO del icono desde assets/icon.svg (requiere rsvg-convert o similar).
const { execSync } = require('child_process');
const fs = require('fs');
const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
for (const s of sizes) execSync(`rsvg-convert -w ${s} -h ${s} assets/icon.svg -o build/icon-${s}.png`);
fs.copyFileSync('build/icon-512.png', 'assets/icon.png');
fs.copyFileSync('build/icon-32.png', 'assets/tray.png');
const toIco = require('png-to-ico');
(toIco.default || toIco)(sizes.filter(s => s <= 256).map(s => `build/icon-${s}.png`)).then(b => { fs.writeFileSync('assets/icon.ico', b); console.log('Iconos listos'); });
