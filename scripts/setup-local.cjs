'use strict';
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dashboard = path.join(root, 'dashboard');
function run(cmd, args, cwd = root) {
  const result = spawnSync(cmd, args, {
    cwd, stdio: 'inherit', windowsHide: true,
    shell: process.platform === 'win32' && cmd === 'npm',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Не удалось выполнить ' + cmd + ' ' + args.join(' '));
}
try {
  run('npm', ['ci']);
  run('npm', ['ci'], dashboard);
  run(process.execPath, [path.join(root, 'node_modules', 'playwright', 'cli.js'), 'install', 'chromium']);
  run('npm', ['run', 'build:local'], dashboard);
  console.log('Готово. Запустите npm run workspace');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
