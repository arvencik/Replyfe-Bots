'use strict';

/**
 * postinstall yardimcisi: pm2 global kurulu degilse kurar.
 *
 * Eski postinstall satiri `command -v pm2` kullaniyordu; bu komut Windows
 * cmd'de bulunmadigi icin her `npm i` sonunda hata veriyordu. Burada ayni
 * kontrol platformdan bagimsiz yapilir.
 */

const { spawnSync } = require('node:child_process');

const isWindows = process.platform === 'win32';
const shell = isWindows ? 'cmd.exe' : '/bin/sh';

function pm2Kurulu() {
  const probe = spawnSync(isWindows ? 'pm2.cmd' : 'pm2', ['-v'], {
    shell,
    stdio: 'ignore',
  });
  return probe.status === 0;
}

if (pm2Kurulu()) {
  console.log('[pm2] global kurulum mevcut, atlandi.');
  process.exit(0);
}

console.log('[pm2] global kurulum yok, kuruluyor...');
const install = spawnSync(
  isWindows ? 'npm.cmd' : 'npm',
  ['install', '-g', 'pm2', '--no-audit', '--no-fund'],
  { shell, stdio: 'inherit' },
);

if (install.status !== 0) {
  // Global kurulum basarisiz olsa da npm i'yi durdurmayiz: pm2 yerel
  // node_modules/.bin icinde var, `npx pm2` ile calisir.
  console.warn('[pm2] global kurulum basarisiz. `npx pm2` kullanabilirsin.');
  process.exit(0);
}
