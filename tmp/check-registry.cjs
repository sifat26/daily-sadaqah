// Static sanity checks for the content registry: duplicate keys and presence of
// the keys the redesigned pages depend on.
const fs = require('fs');
const path = require('path');

const file = path.resolve('packages/shared/src/content/registry.ts');
const source = fs.readFileSync(file, 'utf8');
const keys = [...source.matchAll(/key:\s*'([^']+)'/g)].map((m) => m[1]);

const seen = new Map();
const duplicates = [];
for (const key of keys) {
  seen.set(key, (seen.get(key) || 0) + 1);
  if (seen.get(key) === 2) duplicates.push(key);
}

console.log(`registry keys: ${keys.length}`);
console.log(`duplicates: ${duplicates.length ? duplicates.join(', ') : 'none'}`);

const required = [
  'transparencyPage.allocationEmpty',
  'transparencyPage.expenseEmpty',
  'projectsPage.emptyMessage',
  'home.ctaDonate',
];
for (const key of required) {
  console.log(`${seen.has(key) ? 'OK   ' : 'MISS '} ${key}`);
}
