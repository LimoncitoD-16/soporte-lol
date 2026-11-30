// Pone icono y datos de versión a un .exe (usado por el lanzador portable)
import fs from 'fs';
import * as ResEdit from 'resedit';
import * as PE from 'pe-library';
const [exe, ver] = process.argv.slice(2);
const file = PE.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
const res = PE.NtExecutableResource.from(file);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(new URL('../assets/icon.ico', import.meta.url)));
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, ico.icons.map(i => i.data));
const vi = ResEdit.Resource.VersionInfo.createEmpty();
vi.lang = 1033;
const v = ver.split('.').map(Number);
vi.setFileVersion(v[0], v[1], v[2], 0, 1033);
vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
vi.setStringValues({ lang: 1033, codepage: 1200 }, { FileDescription: 'Soporte LoL (portable)', ProductName: 'Soporte LoL', CompanyName: 'César Sánchez', OriginalFilename: 'SoporteLoL-portable.exe', LegalCopyright: '© 2026 César Sánchez' });
vi.outputToResourceEntries(res.entries);
res.outputResource(file);
fs.writeFileSync(exe, Buffer.from(file.generate()));
console.log('icono aplicado a', exe);
