// Builds the probe on macOS: node build.mjs <sandbox|normal> <arm64|x64>
// sandbox = Mac App Store build of Electron (platform "mas") with App Sandbox entitlements
// normal  = regular macOS build (like the GitHub zip / a later notarized download), no sandbox
// Both are signed ad hoc ("-"): no Apple account needed, but Gatekeeper blocks them until the
// quarantine flag is removed (see README.md).
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [variant = 'sandbox', arch = process.arch] = process.argv.slice(2);
if (!['sandbox', 'normal'].includes(variant)) throw new Error(`unknown variant ${variant}`);
const here = path.dirname(fileURLToPath(import.meta.url));
const TEAM_ID = 'MHPROBE000'; // must match entitlements/parent.plist (application-groups)

// Separate names and bundle IDs, so macOS keeps separate permissions for both variants
const NAME = variant === 'sandbox' ? 'MH Probe Sandbox' : 'MH Probe Normal';
const BUNDLE_ID = variant === 'sandbox' ? 'app.missinghours.probe' : 'app.missinghours.probe.normal';

const [outDir] = await packager({
  dir: here,
  name: NAME,
  executableName: NAME,
  appBundleId: BUNDLE_ID,
  platform: variant === 'sandbox' ? 'mas' : 'darwin',
  arch,
  out: path.join(here, 'out', variant),
  overwrite: true,
  prune: true,
  asar: { unpack: '**/node_modules/active-win/main' },
  ignore: [/^\/out($|\/)/, /^\/entitlements($|\/)/, /^\/build\.mjs$/, /^\/README\.md$/],
  extendInfo: variant === 'sandbox' ? { ElectronTeamID: TEAM_ID } : {},
});
const appPath = path.join(outDir, `${NAME}.app`);
console.log('packaged', appPath);

const MACHO = new Set(['feedface', 'feedfacf', 'cefaedfe', 'cffaedfe', 'cafebabe', 'bebafeca']);
function isMachO(file) {
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(4);
  const n = fs.readSync(fd, buf, 0, 4, 0);
  fs.closeSync(fd);
  return n === 4 && MACHO.has(buf.toString('hex'));
}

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

function sign(target, entitlements) {
  const args = ['--force', '--sign', '-', '--timestamp=none'];
  if (entitlements) args.push('--entitlements', path.join(here, 'entitlements', entitlements));
  args.push(target);
  execFileSync('codesign', args, { stdio: 'inherit' });
}

const child = variant === 'sandbox' ? 'child.plist' : null;
const { files, bundles } = walk(path.join(appPath, 'Contents'));
const mainExe = path.join(appPath, 'Contents', 'MacOS', NAME);
// inside out: loose binaries, then nested bundles (deepest first), then the app itself
for (const f of files) if (f !== mainExe) sign(f, child);
bundles.sort((a, b) => b.split(path.sep).length - a.split(path.sep).length);
for (const b of bundles) sign(b, child);
sign(appPath, variant === 'sandbox' ? 'parent.plist' : null);

execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', appPath], { stdio: 'inherit' });
execFileSync('codesign', ['-d', '--entitlements', '-', appPath], { stdio: 'inherit' });

const zip = path.join(here, 'out', `MH-Probe-${variant}-${arch}.zip`);
execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', appPath, zip], { stdio: 'inherit' });
console.log('zip', zip);
console.log('app', appPath);
fs.writeFileSync(path.join(here, 'out', `${variant}-${arch}.exe`), mainExe);
