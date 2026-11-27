// Runs the web app typecheck detached and always leaves a completion marker,
// because terminal output cannot be captured reliably in this environment.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const started = new Date().toISOString();
const result = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit', '-p', 'apps/web/tsconfig.json'],
  { cwd: root, encoding: 'utf8', shell: false }
);

fs.writeFileSync(path.join(__dirname, 'tsc-full-out2.txt'), `${result.stdout || ''}${result.stderr || ''}`, 'utf8');
fs.writeFileSync(
  path.join(__dirname, 'tsc-done2.txt'),
  `exit=${result.status} started=${started} finished=${new Date().toISOString()}\n`,
  'utf8'
);
