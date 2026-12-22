// Icône et informations du fichier Coach Examen.exe (sans Wine)
const fs = require('fs'); const path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit'); const PE = await import('pe-library');
  const R = ResEdit.default || ResEdit; const P = PE.default || PE;
  const exe = path.join(ctx.appOutDir, 'Coach Examen.exe');
  const data = fs.readFileSync(exe);
  const ex = P.NtExecutable.from(data, { ignoreCert: true });
  const res = P.NtExecutableResource.from(ex);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
  const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0] || R.Resource.VersionInfo.createEmpty();
  const v = ctx.packager.appInfo.version.split('.').map(Number);
  vi.setFileVersion(v[0], v[1], v[2], 0); vi.setProductVersion(v[0], v[1], v[2], 0);
  const strings = { FileDescription: 'Coach Examen - Gestion pédagogique et scolaire', ProductName: 'Coach Examen', CompanyName: 'Coach Examen CI - Service Informatique', LegalCopyright: '© 2026 Coach Examen CI – Service Informatique (TCHEA MARES, 07 48 88 46 37)', InternalName: 'Coach Examen', OriginalFilename: 'Coach Examen.exe', Comments: 'Conçu par TCHEA MARES - 07 48 88 46 37', FileVersion: ctx.packager.appInfo.version, ProductVersion: ctx.packager.appInfo.version };
  const langs = vi.getAllLanguagesForStringValues(); const l = langs.length ? langs[0] : { lang: 1036, codepage: 1200 };
  vi.setStringValues(l, strings);
  vi.outputToResourceEntries(res.entries);
  res.outputResource(ex);
  fs.writeFileSync(exe, Buffer.from(ex.generate()));
  console.log('  • Coach Examen.exe : icône et informations appliquées');
};
