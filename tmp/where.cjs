const fs = require('fs');
const s = fs.readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8');
const keys = ['BLOOD_GROUPS', 'HelpCategoryValue', 'HELP_CATEGORIES', 'SESSION_COOKIE', 'crossSite', 'parseBdtAmount(body.amountBdt', 'function GET', 'function POST', 'authoritative'];
for (const k of keys) {
  const lines = s.split(/\r?\n/).map((l, i) => (l.includes(k) ? `${i + 1}: ${l.trim().slice(0, 110)}` : null)).filter(Boolean);
  console.log('=== ' + k + ' (' + lines.length + ')');
  console.log(lines.join('\n'));
}
console.log('TOTAL LINES', s.split(/\r?\n/).length);
