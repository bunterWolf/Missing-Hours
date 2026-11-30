// Ad-hoc signature for the Mac test builds, until there is an Apple account (spec 5.3, docs/MAC-APP-STORE.md).
// Usage on macOS: node scripts/mac-adhoc-sign.mjs <app-path> [--entitlements <parent> --child-entitlements <child>]
//   without entitlements: the download variant (no sandbox)
//   with both: the Mac App Store variant (resources/entitlements.mas.plist, resources/entitlements.mas.inherit.plist)
// electron-builder does not sign these builds (identity: null). Order as in the proven probe
// (spikes/mac-sandbox-probe/build.mjs on spike/mac-sandbox): every loose Mach-O file (deepest first), then the nested
// bundles from the inside out, last the app with the parent entitlements; then codesign --verify.
// Ad hoc ("-") needs no account, but Gatekeeper blocks the app until the quarantine flag is removed
// (docs/MAC-TEST-ANLEITUNG.md).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const [appPath, ...rest] = argv;
  const options = { appPath, entitlements: null, childEntitlements: null };
  for (let i = 0; i < rest.length; i += 2) {
    const value = rest[i + 1];
    if (rest[i] === '--entitlements' && value) options.entitlements = path.resolve(value);
    else if (rest[i] === '--child-entitlements' && value) options.childEntitlements = path.resolve(value);
    else throw new Error(`unknown argument ${rest[i]}`);
  }
  if (!appPath || !appPath.endsWith('.app')) throw new Error('usage: mac-adhoc-sign.mjs <app-path> [--entitlements <parent> --child-entitlements <child>]');
  if (Boolean(options.entitlements) !== Boolean(options.childEntitlements)) {
    throw new Error('--entitlements and --child-entitlements go together');
  }
  return options;
}

const MACHO_MAGIC = new Set(['feedface', 'feedfacf', 'cefaedfe', 'cffaedfe', 'cafebabe', 'bebafeca']);
function isMachO(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(4);
    return fs.readSync(fd, buf, 0, 4, 0) === 4 && MACHO_MAGIC.has(buf.toString('hex'));
  } finally {
    fs.closeSync(fd);
  }
}

// Loose Mach-O files and nested .app/.framework bundles. Symlinks (framework Versions/Current) are skipped.
function walk(dir, files = [], bundles = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      walk(p, files, bundles);
      if (/\.(app|framework)$/.test(entry.name)) bundles.push(p);
    } else if (entry.isFile() && isMachO(p)) {
      files.push(p);
    }
  }
  return { files, bundles };
}

function codesign(args) {
  execFileSync('codesign', args, { stdio: 'inherit' });
}

function sign(target, entitlements) {
  const args = ['--force', '--sign', '-', '--timestamp=none'];
  if (entitlements) args.push('--entitlements', entitlements);
  codesign([...args, target]);
}

const { appPath, entitlements, childEntitlements } = parseArgs(process.argv.slice(2));
const executable = execFileSync('plutil', ['-extract', 'CFBundleExecutable', 'raw', '-o', '-', path.join(appPath, 'Contents', 'Info.plist')])
  .toString()
  .trim();
const mainExe = path.join(appPath, 'Contents', 'MacOS', executable);

// Deepest first, files as well as bundles: a framework's own binary (Versions/A/Electron Framework) is only
// signed once its helpers (Versions/A/Helpers/*) are, otherwise codesign stops with "code object is not
// signed at all" (x64 Electron comes unsigned, arm64 linker-signed).
const deepestFirst = (a, b) => b.split(path.sep).length - a.split(path.sep).length;
const { files, bundles } = walk(path.join(appPath, 'Contents'));
files.sort(deepestFirst);
bundles.sort(deepestFirst);
for (const file of files) if (file !== mainExe) sign(file, childEntitlements);
for (const bundle of bundles) sign(bundle, childEntitlements);
sign(appPath, entitlements); // also signs the main executable

codesign(['--verify', '--deep', '--strict', '--verbose=2', appPath]);
codesign(['-d', '--entitlements', '-', appPath]);
console.log(`signed ${files.length} files and ${bundles.length} bundles in ${appPath}`);
