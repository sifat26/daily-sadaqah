// Dev launcher for a single app in the monorepo.
//
// Why this exists: the web and api dev servers must always bind to the ports
// this project owns (see scripts/dev-ports.mjs). Running them through this
// launcher loads the monorepo .env, refuses to start when the port is already
// taken by another process (typically a leftover server from a different
// project), and only then spawns the real dev server.
//
// Usage: node scripts/dev-run.mjs <web|api> [--prod]

import path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { ROOT, loadEnvFile, resolvePorts, assertFreePorts } from './dev-ports.mjs';

const role = process.argv[2];
const isProd = process.argv.includes('--prod');

if (role !== 'web' && role !== 'api') {
  console.error('Usage: node scripts/dev-run.mjs <web|api> [--prod]');
  process.exit(2);
}

const appDir = path.join(ROOT, 'apps', role);
const appRequire = createRequire(path.join(appDir, 'package.json'));

// Make the monorepo .env visible to every dev server (never override the
// values the caller already exported).
for (const [key, value] of Object.entries(loadEnvFile())) {
  if (process.env[key] === undefined) process.env[key] = value;
}

const ports = resolvePorts();
// In production the platform (Vercel, Railway, ...) assigns PORT; never
// override it with the local dev default.
const platformPort = isProd ? Number(process.env.PORT) : NaN;
const port =
  Number.isInteger(platformPort) && platformPort > 0
    ? platformPort
    : role === 'web'
      ? ports.web
      : ports.api;

const ok = await assertFreePorts([{ label: role, port }]);
if (!ok) process.exit(1);

let command;
let args;

if (role === 'web') {
  command = process.execPath;
  args = [appRequire.resolve('next/dist/bin/next'), isProd ? 'start' : 'dev', '--port', String(port)];
} else if (isProd) {
  command = process.execPath;
  args = [path.join(ROOT, 'dist/apps/api/src/server.js')];
  process.env.API_PORT = String(port);
} else {
  command = process.execPath;
  args = [appRequire.resolve('tsx/cli'), 'watch', 'src/server.ts'];
  process.env.API_PORT = String(port);
}

console.log(`[${role}] starting on http://localhost:${port}`);

const child = spawn(command, args, {
  cwd: appDir,
  env: process.env,
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('exit', (code, signal) => {
  process.exit(signal ? 1 : code ?? 0);
});
