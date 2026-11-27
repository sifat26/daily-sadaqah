// Runs the web app's type check synchronously and prints a short verdict.
const { spawnSync } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
const result = spawnSync(
  process.execPath,
  ['node_modules/typescript/bin/tsc', '--noEmit', '-p', 'apps/web/tsconfig.json'],
  { cwd: root, encoding: 'utf8' }
);
const output = `${result.stdout || ''}${result.stderr || ''}`.trim();
console.log(output || '(no output)');
console.log('exit:', result.status);
