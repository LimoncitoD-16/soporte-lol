// Pone el icono y los datos de versión en el .exe (sin necesitar Wine al compilar desde Linux).
import fs from 'fs';
import path from 'path';
import * as ResEdit from 'resedit';
import * as PELibrary from 'pe-library';

export default async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const exe = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.exe');
  const ico = path.join(context.packager.projectDir, 'assets', 'icon.ico');
  const data = fs.readFileSync(exe);
  const exeFile = PELibrary.NtExecutable.from(data, { ignoreCert: true });
  const res = PELibrary.NtExecutableResource.from(exeFile);
  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(ico));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, iconFile.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  const v = context.packager.appInfo.version.split('.').map(Number);
  vi.setFileVersion(v[0], v[1], v[2], 0, 1033);
  vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'Soporte LoL', ProductName: 'Soporte LoL', CompanyName: 'César Sánchez',
    OriginalFilename: 'Soporte LoL.exe', InternalName: 'Soporte LoL', LegalCopyright: '© 2026 César Sánchez'
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exeFile);
  fs.writeFileSync(exe, Buffer.from(exeFile.generate()));
  console.log('  • icono y versión aplicados a', path.basename(exe));
}
