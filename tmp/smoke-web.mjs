// Live smoke test for the rebuilt catch-all API route.
// Starts the Next dev server on an unused port (port 3000 is often held by an
// unrelated project on this machine), waits for it, exercises read + guard paths
// and writes a report to tmp/smoke-report.txt (stdout capture is unreliable).
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { createRequire } from 'module';
import { loadEnvFile } from '../scripts/dev-ports.mjs';

const appDir = path.join(process.cwd(), 'apps', 'web');
const appRequire = createRequire(path.join(appDir, 'package.json'));

function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });
}

async function pickPort() {
  const preferred = Number(process.env.SMOKE_PORT);
  if (Number.isInteger(preferred) && preferred > 0 && (await isPortFree(preferred))) {
    return preferred;
  }
  for (let port = 3120; port < 3200; port += 1) {
    if (await isPortFree(port)) return port;
  }
  throw new Error('no free port found for the smoke server');
}

const env = { ...process.env, ...loadEnvFile(), NODE_ENV: 'development' };
const port = await pickPort();
const base = `http://127.0.0.1:${port}`;

const logFd = fs.openSync('tmp/smoke-server.log', 'w');
const child = spawn(
  process.execPath,
  [appRequire.resolve('next/dist/bin/next'), 'dev', '--port', String(port)],
  { cwd: appDir, env, stdio: ['ignore', logFd, logFd], windowsHide: true }
);

const results = [];
const reportPath = 'tmp/smoke-report.txt';
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  // Flush immediately so a killed run still leaves diagnostics behind.
  const detailText = typeof detail === 'string' ? detail : JSON.stringify(detail);
  fs.appendFileSync(reportPath, `${ok ? 'PASS' : 'FAIL'}  ${name}  ${detailText}\n`);
};

async function waitReady(timeoutMs = 240000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/api/site-content`, { redirect: 'manual' });
      // Next answers 404 for a route that does not exist; only a JSON body means
      // our catch-all route compiled and handled the request.
      const text = await res.clone().text();
      if (res.status < 500 && text.trim().startsWith('{')) return true;
      if (res.status >= 500) return false;
    } catch {
      // server not listening yet
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}


async function check(name, path, { method = 'GET', body, expectStatus, expectCode } = {}) {
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* non-JSON (html page / redirect) */
    }
    const statusOk = expectStatus === undefined || res.status === expectStatus;
    const codeOk = !expectCode || json?.error?.code === expectCode;
    record(name, statusOk && codeOk, {
      status: res.status,
      code: json?.error?.code ?? null,
      success: json?.success ?? null,
      location: res.headers.get('location'),
      snippet: text.slice(0, 120).replace(/\s+/g, ' '),
    });
  } catch (err) {
    record(name, false, { error: String(err) });
  }
}

async function checkPage(name, path) {
  try {
    const res = await fetch(`${base}${path}`, { redirect: 'manual' });
    const text = await res.text();
    const hasShell = text.includes('id="main-content"') && text.includes('<header');
    const crashed = text.includes('Application error') || text.includes('__next_error__');
    record(name, res.status === 200 && hasShell && !crashed, {
      status: res.status,
      shell: hasShell,
      crashed,
      snippet: text.slice(0, 80).replace(/\s+/g, ' '),
    });
  } catch (err) {
    record(name, false, { error: String(err) });
  }
}

async function main() {
  const ready = await waitReady();
  record('server ready', ready, { port, base });
  if (!ready) return;

  await check('GET /api/site-content', '/api/site-content', { expectStatus: 200 });
  await check('GET /api/transparency/summary', '/api/transparency/summary', { expectStatus: 200 });
  await check('GET /api/projects', '/api/projects', { expectStatus: 200 });
  await check('GET /api/auth/me (anonymous)', '/api/auth/me', { expectStatus: 200 });
  await check('GET /api/admin/donations (anonymous)', '/api/admin/donations', {
    expectStatus: 401,
    expectCode: 'UNAUTHORIZED',
  });
  await check('GET /api/admin/audit-logs (anonymous)', '/api/admin/audit-logs', {
    expectStatus: 401,
    expectCode: 'UNAUTHORIZED',
  });
  await check('GET /api/admin/blood-donors (anonymous)', '/api/admin/blood-donors', {
    expectStatus: 401,
    expectCode: 'UNAUTHORIZED',
  });
  await check('POST /api/admin/projects (anonymous)', '/api/admin/projects', {
    method: 'POST',
    body: { name: 'x' },
    expectStatus: 401,
  });
  await check('PUT /api/daily-sadaqah/me (anonymous)', '/api/daily-sadaqah/me', {
    method: 'PUT',
    body: { amountBdt: 10, reminderTime: '09:00' },
    expectStatus: 401,
  });
  await check('GET /api/does-not-exist', '/api/does-not-exist', { expectStatus: 404 });
  await check('GET /api/projects/missing-slug', '/api/projects/missing-slug', {
    expectStatus: 404,
    expectCode: 'NOT_FOUND',
  });
  await check('POST /api/donations (invalid)', '/api/donations', {
    method: 'POST',
    body: { amountBdt: 0 },
    expectStatus: 400,
  });
  await check('POST /api/help-requests (anonymous)', '/api/help-requests', {
    method: 'POST',
    body: { title: 'x' },
    expectStatus: 401,
  });
  await check('POST /api/blood-donors (anonymous)', '/api/blood-donors', {
    method: 'POST',
    body: { bloodGroup: 'A+' },
    expectStatus: 401,
  });
  await check('POST /api/auth/login-pin (wrong pin)', '/api/auth/login-pin', {
    method: 'POST',
    body: { phone: '01700000000', pin: '0000' },
    expectStatus: 401,
    expectCode: 'INVALID_CREDENTIALS',
  });
  await check('POST /api/auth/google (forged credential)', '/api/auth/google', {
    method: 'POST',
    body: { credential: 'forged-token-value' },
    expectStatus: 401,
    expectCode: 'INVALID_GOOGLE_TOKEN',
  });
  await check('GET /account redirects to login', '/account', { expectStatus: 307 });
  await check('GET /admin redirects to login', '/admin', { expectStatus: 307 });

  // Page renders: these compile the layout + Navbar + Tailwind, so a styling or
  // JSX regression shows up here instead of only in the browser.
  await checkPage('GET / (home renders)', '/');
  await checkPage('GET /projects (renders)', '/projects');
  await checkPage('GET /transparency (renders)', '/transparency');
  await checkPage('GET /login (renders)', '/login');
  await checkPage('GET /donate (renders)', '/donate');
  await checkPage('GET /blood-donors (renders)', '/blood-donors');
  await checkPage('GET /help-requests (renders)', '/help-requests');
}

main()
  .catch((err) => record('fatal', false, { error: String(err) }))
  .finally(() => {
    const failed = results.filter((r) => !r.ok).length;
    fs.appendFileSync(
      'tmp/smoke-report.txt',
      `\n${failed === 0 ? 'ALL SMOKE CHECKS PASSED' : `${failed} SMOKE CHECK(S) FAILED`}\n`
    );
    try {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
    } catch {
      /* already gone */
    }
    process.exit(failed === 0 ? 0 : 1);
  });
