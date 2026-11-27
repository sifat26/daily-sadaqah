const fs = require('fs');
const path = require('path');

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

const files = walk('apps/web');
const endpoints = new Map();
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/['"`](\/[a-z][a-z0-9\-/]*)['"`]/g)) {
    const ep = m[1];
    if (!endpoints.has(ep)) endpoints.set(ep, file);
  }
}

const route = fs.readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8');
const known = new Set();
for (const m of route.matchAll(/path === '([^']+)'/g)) known.add(m[1]);
const prefixes = [...route.matchAll(/path\.startsWith\('([^']+)'\)/g)].map((m) => m[1]);
console.log('route exact paths:', [...known].sort().join(', '));
console.log('route prefixes:', prefixes.join(', '));

const candidates = [...endpoints.keys()].filter((ep) => /^(\/auth|\/donations|\/daily-sadaqah|\/blood-donors|\/help-requests|\/admin|\/site-content|\/projects|\/transparency)/.test(ep));
console.log('\nused endpoints:', candidates.sort().join('\n'));
console.log('\nMISSING from route:');
for (const ep of candidates) {
  const clean = ep.replace(/^\//, '');
  const ok = known.has(clean) || prefixes.some((p) => clean.startsWith(p));
  if (!ok) console.log(' -', ep, '(used in', endpoints.get(ep) + ')');
}
