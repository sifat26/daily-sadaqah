const fs = require('fs');
const src = fs.readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8');
const lines = src.split(/\r\n|\n|\r/);
const out = [];
lines.forEach((l, i) => {
  const t = l.trim();
  if (t.startsWith('if (path') && t.includes('admin')) out.push(`${i + 1}: ${t}`);
});
fs.writeFileSync('tmp/audit-debug3.txt', `total: ${out.length}\n` + out.join('\n'));
