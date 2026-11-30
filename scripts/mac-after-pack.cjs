// electron-builder afterPack hook: ad-hoc signature of the Mac download build (target "mac", not "mas") with
// scripts/mac-adhoc-sign.mjs, before electron-builder makes the ZIP and latest-mac.yml from it. Without it the
// ZIP in GitHub Releases is unsigned and Apple silicon Macs refuse to start it ("damaged"). electron-builder
// itself does not sign (mac.identity: null) until there is an Apple account (docs/MAC-APP-STORE.md).
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync(process.execPath, [path.join(__dirname, 'mac-adhoc-sign.mjs'), appPath], { stdio: 'inherit' });
};
