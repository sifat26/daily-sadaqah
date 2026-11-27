// Shared dev port helpers + a standalone preflight guard.
//
// Why this exists: several projects on this machine share the common dev ports
// (3000/3001 for Next, 4000 for Express). If a leftover server from another
// project still holds :3000 or :4000, the browser silently shows that other
// project and this app's API calls hit the wrong backend.
//
// Run directly to check:  node scripts/dev-ports.mjs [--web] [--api] [--force]

import fs from 'fs';
import net from 'net';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DEFAULT_WEB_PORT = 3000;
const DEFAULT_API_PORT = 4000;

export function loadEnvFile(filePath = path.join(ROOT, '.env')) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    const quoted =
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"));
    if (quoted) value = value.slice(1, -1);
    result[key] = value;
  }
  return result;
}

export function resolvePorts() {
  const fileEnv = loadEnvFile();
  const pick = (name, fallback) => {
    const raw = process.env[name] ?? fileEnv[name];
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 ? value : fallback;
  };
  return {
    web: pick('WEB_PORT', DEFAULT_WEB_PORT),
    api: pick('API_PORT', DEFAULT_API_PORT),
  };
}

function isPortInUse(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', () => resolve(true));
    probe.listen(port, () => probe.close(() => resolve(false)));
  });
}

async function waitForFreePort(port, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortInUse(port))) return true;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return !(await isPortInUse(port));
}

function findListeners(port) {
  if (process.platform !== 'win32') return [];
  const script =
    `$ErrorActionPreference='SilentlyContinue'; ` +
    `Get-NetTCPConnection -LocalPort ${port} -State Listen | ForEach-Object { ` +
    `"$($_.OwningProcess)|$((Get-Process -Id $_.OwningProcess).ProcessName)" }`;
  try {
    const out = execFileSync(
      'powershell',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { encoding: 'utf8', windowsHide: true, timeout: 20000 }
    );
    const seen = new Set();
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [pid, name] = line.split('|');
        return { pid: Number(pid), name: (name || 'unknown').trim() };
      })
      .filter((entry) => entry.pid > 0 && !seen.has(entry.pid) && seen.add(entry.pid));
  } catch {
    return [];
  }
}

/**
 * Fails (returns false) when any requested port is already taken, printing the
 * owning process and the exact command to free it.
 */
export async function assertFreePorts(targets, { force = false, kill = false } = {}) {
  const conflicts = [];
  for (const target of targets) {
    if (await isPortInUse(target.port)) {
      conflicts.push({ ...target, listeners: findListeners(target.port) });
    }
  }
  if (conflicts.length === 0) return true;

  for (const conflict of conflicts) {
    const who = conflict.listeners.length
      ? conflict.listeners.map((l) => `${l.name} (PID ${l.pid})`).join(', ')
      : 'a process that could not be identified';
    console.log(`[ports] ${conflict.label} port ${conflict.port} is in use by ${who}`);
  }

  const pids = [...new Set(conflicts.flatMap((c) => c.listeners.map((l) => l.pid)))];

  if (kill) {
    if (pids.length === 0) {
      console.log('[ports] Could not identify the owning process; stop it manually.');
      return false;
    }
    for (const pid of pids) {
      try {
        process.kill(pid);
        console.log(`[ports] Stopped PID ${pid}.`);
      } catch (error) {
        console.log(`[ports] Could not stop PID ${pid}: ${error.message}`);
      }
    }
    for (const target of conflicts) {
      if (await waitForFreePort(target.port)) {
        console.log(`[ports] ${target.label} port ${target.port} freed.`);
      } else {
        console.log(`[ports] ${target.label} port ${target.port} is still busy.`);
        return false;
      }
    }
    console.log('[ports] Ports freed.');
    return true;
  }

  if (force || process.env.DS_ALLOW_PORT_CONFLICT === '1') {
    console.log('[ports] Continuing despite a port conflict (forced).');
    return true;
  }

  console.log("\n[ports] Cannot start Daily Sadaqah - it needs these ports:\n");
  for (const conflict of conflicts) {
    console.log(`  x ${conflict.label} port ${conflict.port}`);
  }

  console.log('\nA stale dev server - often from ANOTHER project on this machine - owns');
  console.log('that port. That is why a different app can show up in the browser.\n');
  if (pids.length > 0) {
    console.log('Free the port(s), then run again:\n');
    console.log(`  pnpm free:ports`);
    for (const pid of pids) console.log(`  Stop-Process -Id ${pid} -Force`);
    console.log('');
  }
  console.log('To move this app instead, set WEB_PORT / API_PORT in .env.\n');
  return false;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const onlyWeb = process.argv.includes('--web');
  const onlyApi = process.argv.includes('--api');
  const ports = resolvePorts();
  const targets = [];
  if (!onlyApi) targets.push({ label: 'web', port: ports.web });
  if (!onlyWeb) targets.push({ label: 'api', port: ports.api });
  const ok = await assertFreePorts(targets, {
    force: process.argv.includes('--force'),
    kill: process.argv.includes('--kill'),
  });
  if (ok) {
    console.log(`[ports] OK - web ${ports.web}, api ${ports.api} are free.`);
  }
  process.exit(ok ? 0 : 1);
}
